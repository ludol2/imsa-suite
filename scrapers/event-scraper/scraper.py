import json
import logging
import os
import time
from datetime import datetime, timezone

import pytz
import requests
import schedule

# ─── Config ───────────────────────────────────────────────────────────────────

BASE_DIR    = os.path.dirname(__file__)
LOG_PATH    = os.environ.get('LOG_PATH', '/app/logs/event_scraper.log')
CONFIG_FILE = os.path.join(BASE_DIR, 'config.json')
SEASON_FILE = os.environ.get(
    'SEASON_FILE',
    os.path.join(BASE_DIR, 'events_current.json')  # fallback for local dev
)

with open(CONFIG_FILE) as f:
    CONFIG = json.load(f)

with open(SEASON_FILE) as f:
    SEASON = json.load(f)

TIMER_API    = CONFIG['timer_backend_url']
RUN_INTERVAL = CONFIG.get('run_interval_hours', 24)

# ─── Logging ──────────────────────────────────────────────────────────────────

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

# ─── Helpers ──────────────────────────────────────────────────────────────────

def local_to_utc(date_str: str, time_str: str, tz_name: str) -> str:
    """Convert local date + time + timezone → UTC ISO string."""
    local_tz = pytz.timezone(tz_name)
    naive_dt = datetime.strptime(f"{date_str} {time_str}", "%Y-%m-%d %H:%M")
    local_dt = local_tz.localize(naive_dt)
    utc_dt   = local_dt.astimezone(timezone.utc)
    return utc_dt.strftime("%Y-%m-%dT%H:%M:%SZ")

# ─── Timer Backend API ────────────────────────────────────────────────────────

def get_existing_events() -> list:
    try:
        res = requests.get(f"{TIMER_API}/api/events", timeout=10)
        res.raise_for_status()
        return res.json()
    except Exception as e:
        log.error(f"Could not fetch existing events: {e}")
        return []

def event_exists(existing: list, title: str, date_utc: str) -> bool:
    return any(
        ev.get('title') == title and ev.get('date') == date_utc
        for ev in existing
    )

def post_event(payload: dict) -> bool:
    try:
        res = requests.post(
            f"{TIMER_API}/api/events",
            json=payload,
            timeout=10
        )
        res.raise_for_status()
        log.info(f"  ✓ Created: {payload['title']} @ {payload['date']}")
        return True
    except Exception as e:
        log.error(f"  ✗ Failed: {payload['title']}: {e}")
        return False

def delete_past_imsa_events(existing: list):
    """Remove IMSA sessions that ended more than 24h ago."""
    now = datetime.now(timezone.utc)
    for ev in existing:
        if ev.get('source') != 'imsa':
            continue
        try:
            ev_time   = datetime.fromisoformat(ev['date'].replace('Z', '+00:00'))
            age_hours = (now - ev_time).total_seconds() / 3600
            if age_hours > 24:
                requests.delete(
                    f"{TIMER_API}/api/events/{ev['id']}",
                    timeout=10
                )
                log.info(f"  🗑 Removed past: {ev['title']}")
        except Exception as e:
            log.warning(f"  Could not remove {ev.get('id')}: {e}")

# ─── Main ─────────────────────────────────────────────────────────────────────

def run_scraper():
    log.info("=" * 60)
    log.info(f"Event scraper run — {datetime.utcnow().isoformat()}Z")
    log.info(f"Season: {SEASON['season']} | Events: {len(SEASON['events'])}")

    # Step 1 — clean up old sessions
    existing = get_existing_events()
    delete_past_imsa_events(existing)
    existing = get_existing_events()

    created = 0
    skipped = 0
    ignored = 0

    # Step 2 — process each event
    for event in SEASON['events']:

        # Skip events where GTD does not participate
        if not event.get('gtd', False):
            log.info(f"⏭  Skipping (no GTD): {event['name']}")
            ignored += 1
            continue

        log.info(f"\n📅 {event['name']} — {event['location']}")

        for sess in event.get('sessions', []):
            title    = f"{event['name']} – {sess['type']}"
            date_utc = local_to_utc(sess['date'], sess['time'], event['timezone'])

            # Skip if already in timer backend
            if event_exists(existing, title, date_utc):
                log.info(f"  → Already exists: {title}")
                skipped += 1
                continue

            payload = {
                "title":       title,
                "subtitle":    f"{event['track']} — {event['location']}",
                "date":        date_utc,
                "type":        "session",
                "source":      "imsa",
                "description": f"IMSA GTD {sess['type']} — {event['name']}"
            }

            if post_event(payload):
                created += 1

    log.info(f"\n{'=' * 60}")
    log.info(f"Done — {created} created | {skipped} skipped | {ignored} non-GTD ignored")
    log.info("=" * 60)


if __name__ == "__main__":
    log.info(f"Starting event scraper — runs every {RUN_INTERVAL}h")
    run_scraper()
    schedule.every(RUN_INTERVAL).hours.do(run_scraper)
    while True:
        schedule.run_pending()
        time.sleep(60)
