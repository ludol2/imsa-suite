# race-backend/seed.py
import json
import os
import sqlite3

DB_PATH     = os.environ.get('DB_PATH', '/app/database/imsa.db')
SEASON_FILE = os.environ.get(
    'SEASON_FILE',
    '/app/schedule/events_current.json'
)

with open(SEASON_FILE) as f:
    SEASON = json.load(f)

conn = sqlite3.connect(DB_PATH)
cur  = conn.cursor()

events_added   = 0
sessions_added = 0

for ev in SEASON['events']:
    if not ev.get('gtd', False):
        print(f"Skipping (no GTD): {ev['name']}")
        continue

    # Insert event
    cur.execute("""
        INSERT OR REPLACE INTO events
        (event_name, track_name, location, year,
         start_date, timezone, gtd_participating)
        VALUES (?, ?, ?, ?, ?, ?, 1)
    """, (
        ev['name'],
        ev['track'],
        ev['location'],
        SEASON['season'],
        ev['sessions'][0]['date'] if ev['sessions'] else None,
        ev['timezone']
    ))
    event_id = cur.lastrowid
    events_added += 1
    print(f"Event: {ev['name']} (id={event_id})")

    # Insert sessions
    for i, sess in enumerate(ev.get('sessions', []), start=1):
        scheduled_start = f"{sess['date']}T{sess['time']}:00"
        cur.execute("""
            INSERT OR IGNORE INTO sessions
            (event_id, session_type, session_number,
             scheduled_start, status)
            VALUES (?, ?, ?, ?, 'scheduled')
        """, (
            event_id,
            sess['type'],
            i,
            scheduled_start
        ))
        sessions_added += 1
        print(f"  Session: {sess['type']} @ {scheduled_start}")

conn.commit()
conn.close()
print(f"\nDone — {events_added} events, {sessions_added} sessions added")
