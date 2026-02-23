# -*- coding: utf-8 -*-
import logging
import os
import re
import time
from datetime import datetime, timezone, timedelta

import requests
import schedule
from bs4 import BeautifulSoup

# ---- Config ------------------------------------------------------------------

RACE_API  = os.environ.get('RACE_API',  'http://race-backend:5000')
LOG_PATH  = os.environ.get('LOG_PATH',  '/app/logs/timing_scraper.log')

ALKAMEL_BASE     = 'https://imsa.results.alkamelcloud.com'
ALKAMEL_INDEX    = f'{ALKAMEL_BASE}/index.php'

TARGET_CLASSES   = {'GTD', 'GTD Pro'}

BROWSER_HEADERS  = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
        'AppleWebKit/537.36 (KHTML, like Gecko) '
        'Chrome/122.0.0.0 Safari/537.36'
    ),
    'Accept':          'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer':         'https://imsa.results.alkamelcloud.com/',
}

MANUFACTURER_MAP = {
    'ferrari':      'Ferrari',
    'corvette':     'Chevrolet',
    'chevrolet':    'Chevrolet',
    'mclaren':      'McLaren',
    'porsche':      'Porsche',
    'bmw':          'BMW',
    'mercedes':     'Mercedes-AMG',
    'ford':         'Ford',
    'mustang':      'Ford',
    'lamborghini':  'Lamborghini',
    'aston':        'Aston Martin',
    'lexus':        'Lexus',
    'honda':        'Honda',
    'acura':        'Acura',
}

# ---- Logging -----------------------------------------------------------------

os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler(LOG_PATH),
        logging.StreamHandler()
    ]
)
log = logging.getLogger(__name__)

# ---- Helpers -----------------------------------------------------------------

def ms_to_str(ms):
    if not ms:
        return '0:00.000'
    m   = ms // 60000
    s   = (ms % 60000) / 1000
    return f'{m}:{s:06.3f}'

def time_to_ms(time_str):
    """Convert M:SS.mmm or SS.mmm to milliseconds."""
    if not time_str or time_str.strip() in ('', '-', '--'):
        return 0
    try:
        time_str = time_str.strip()
        if ':' in time_str:
            parts    = time_str.split(':')
            minutes  = int(parts[0])
            seconds  = float(parts[1])
        else:
            minutes  = 0
            seconds  = float(time_str)
        return int(minutes * 60000 + seconds * 1000)
    except (ValueError, IndexError):
        return 0

def get_manufacturer(team_name, car_model=''):
    combined = f'{team_name} {car_model}'.lower()
    for keyword, manufacturer in MANUFACTURER_MAP.items():
        if keyword in combined:
            return manufacturer
    return 'Unknown'

# ---- Race Backend API --------------------------------------------------------

def get_sessions_to_scrape():
    """
    Get sessions that ended 8-15 minutes ago and
    have not been scraped yet.
    """
    try:
        res = requests.get(f'{RACE_API}/api/sessions', timeout=10)
        res.raise_for_status()
        sessions = res.json()

        now        = datetime.now(timezone.utc)
        to_scrape  = []

        for sess in sessions:
            # Only completed sessions
            if sess.get('status') != 'completed':
                continue

            # Already scraped check via scraper_logs
            actual_end = sess.get('actual_end')
            if not actual_end:
                continue

            end_time   = datetime.fromisoformat(actual_end.replace('Z', '+00:00'))
            minutes_ago = (now - end_time).total_seconds() / 60

            # Window: 8 to 60 minutes after session end
            if 8 <= minutes_ago <= 60:
                to_scrape.append(sess)

        return to_scrape

    except Exception as e:
        log.error(f'Could not fetch sessions: {e}')
        return []

def get_pending_sessions():
    """
    Fallback: get the most recently completed session
    regardless of timing window. Used for manual trigger.
    """
    try:
        res = requests.get(f'{RACE_API}/api/sessions/current', timeout=10)
        res.raise_for_status()
        sess = res.json()
        return [sess] if sess else []
    except Exception as e:
        log.error(f'Could not fetch current session: {e}')
        return []

def post_laps(lap_records):
    """POST bulk lap data to race backend."""
    try:
        res = requests.post(
            f'{RACE_API}/api/laps',
            json=lap_records,
            timeout=30
        )
        res.raise_for_status()
        result = res.json()
        log.info(f'  Inserted {result.get("inserted", 0)} lap records')
        return result.get('inserted', 0)
    except Exception as e:
        log.error(f'  Failed to post laps: {e}')
        return 0

def log_scrape(session_id, status, message, rows=0):
    """Log scraper run to race backend."""
    try:
        requests.post(f'{RACE_API}/api/sessions/{session_id}/status',
            json={'status': 'completed'},
            timeout=5
        )
    except Exception:
        pass

# ---- Alkamel Scraping --------------------------------------------------------

def build_alkamel_url(event_name, year):
    """
    Build Alkamel URL for a specific event.
    Format: ?season=26_2026&evvent=XX_EventName
    """
    season_code = f'{str(year)[2:]}_{year}'
    event_slug  = event_name.replace(' ', '+')
    return f'{ALKAMEL_INDEX}?season={season_code}&evvent={event_slug}'

def fetch_alkamel_sessions(event_name, year):
    """
    Fetch session list for an event from Alkamel.
    Returns list of (session_name, session_url) tuples.
    """
    url = build_alkamel_url(event_name, year)
    log.info(f'  Fetching Alkamel event page: {url}')

    try:
        res  = requests.get(url, headers=BROWSER_HEADERS, timeout=15)
        res.raise_for_status()
        soup = BeautifulSoup(res.content, 'html.parser')

        sessions = []
        # Alkamel lists sessions as links in a session list/table
        for a in soup.find_all('a', href=True):
            href = a['href']
            text = a.get_text(strip=True)
            if 'session' in href.lower() or 'race' in text.lower() or 'practice' in text.lower() or 'qualify' in text.lower():
                full_url = href if href.startswith('http') else f'{ALKAMEL_BASE}/{href}'
                sessions.append((text, full_url))

        log.info(f'  Found {len(sessions)} sessions on Alkamel')
        return sessions

    except Exception as e:
        log.error(f'  Failed to fetch Alkamel sessions: {e}')
        return []

def scrape_timecard(session_url, session_id):
    """
    Scrape the timing/lap data table from an Alkamel session page.
    Returns list of lap records ready for the race backend.
    """
    log.info(f'  Scraping timecard: {session_url}')

    try:
        res  = requests.get(session_url, headers=BROWSER_HEADERS, timeout=30)
        res.raise_for_status()
        soup = BeautifulSoup(res.content, 'html.parser')

        # Find the main timing table
        table = soup.find('table', {'id': re.compile(r'timing|result|lap', re.IGNORECASE)})
        if not table:
            table = soup.find('table')

        if not table:
            log.warning('  No timing table found on page')
            return []

        headers = []
        header_row = table.find('tr')
        if header_row:
            headers = [th.get_text(strip=True).lower()
                       for th in header_row.find_all(['th', 'td'])]

        log.info(f'  Table headers: {headers}')

        rows        = table.find_all('tr')[1:]
        lap_records = []

        for row in rows:
            cells = row.find_all(['td', 'th'])
            if len(cells) < 4:
                continue

            try:
                values = [c.get_text(strip=True) for c in cells]

                # Map columns dynamically based on header names
                def col(name, fallback_idx):
                    for i, h in enumerate(headers):
                        if name in h and i < len(values):
                            return values[i]
                    return values[fallback_idx] if fallback_idx < len(values) else ''

                car_num_str = col('no', 0).replace('#', '').strip()
                if not car_num_str.isdigit():
                    continue

                car_number  = int(car_num_str)
                car_class   = col('class', 2).strip()

                # Filter to GTD classes only
                if car_class not in TARGET_CLASSES:
                    continue

                driver_name = col('driver', 3)
                team_name   = col('team', 4)
                lap_num_str = col('lap', 5)
                lap_time    = col('time', 6)
                s1          = col('s1', 7)
                s2          = col('s2', 8)
                s3          = col('s3', 9)

                lap_number  = int(lap_num_str) if lap_num_str.isdigit() else 0
                manufacturer = get_manufacturer(team_name)

                lap_records.append({
                    'session_id':    session_id,
                    'car_number':    car_number,
                    'driver_name':   driver_name,
                    'team_name':     team_name,
                    'class':         car_class,
                    'manufacturer':  manufacturer,
                    'lap_number':    lap_number,
                    'lap_time_ms':   time_to_ms(lap_time),
                    'sector_1_ms':   time_to_ms(s1),
                    'sector_2_ms':   time_to_ms(s2),
                    'sector_3_ms':   time_to_ms(s3),
                    'pit_stop':      0,
                    'session_elapsed_ms': 0,
                })

            except (ValueError, IndexError) as e:
                log.warning(f'  Skipped row: {e}')
                continue

        log.info(f'  Parsed {len(lap_records)} GTD/GTD Pro lap records')
        return lap_records

    except Exception as e:
        log.error(f'  Failed to scrape timecard: {e}')
        return []

# ---- Main Scrape Logic -------------------------------------------------------

def scrape_session(session):
    session_id   = session['session_id']
    session_type = session['session_type']
    event_name   = session['event_name']
    year         = 2026

    log.info('=' * 60)
    log.info(f'Scraping: {event_name} - {session_type} (id={session_id})')

    # Step 1 - find session on Alkamel
    alkamel_sessions = fetch_alkamel_sessions(event_name, year)

    if not alkamel_sessions:
        log.warning(f'  No Alkamel sessions found for {event_name}')
        return

    # Step 2 - match session type to Alkamel link
    matched_url = None
    for name, url in alkamel_sessions:
        if session_type.lower() in name.lower():
            matched_url = url
            log.info(f'  Matched Alkamel session: {name}')
            break

    # Fallback - take first session if no match
    if not matched_url and alkamel_sessions:
        matched_url = alkamel_sessions[0][1]
        log.warning(f'  No exact match - using first session: {alkamel_sessions[0][0]}')

    if not matched_url:
        log.error('  Could not find session URL on Alkamel')
        return

    # Step 3 - scrape lap data
    lap_records = scrape_timecard(matched_url, session_id)

    if not lap_records:
        log.warning('  No lap records found')
        return

    # Step 4 - post to race backend
    inserted = post_laps(lap_records)
    log.info(f'  Done - {inserted} records inserted for session {session_id}')

def check_and_scrape():
    """Called every minute - checks for sessions that need scraping."""
    sessions = get_sessions_to_scrape()

    if not sessions:
        return

    log.info(f'Found {len(sessions)} session(s) to scrape')
    for sess in sessions:
        scrape_session(sess)

# ---- Entry Point -------------------------------------------------------------

if __name__ == '__main__':
    log.info('Timing scraper starting...')
    log.info(f'Race API: {RACE_API}')
    log.info(f'Target classes: {TARGET_CLASSES}')

    # Check every minute for sessions that need scraping
    schedule.every(1).minute.do(check_and_scrape)

    # Also run immediately on start
    check_and_scrape()

    while True:
        schedule.run_pending()
        time.sleep(30)
