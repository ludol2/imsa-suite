import os
import sqlite3

DB_PATH = os.environ.get('DB_PATH', '/app/database/imsa.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    cur  = conn.cursor()

    cur.executescript("""

    CREATE TABLE IF NOT EXISTS events (
        event_id        INTEGER PRIMARY KEY,
        event_name      TEXT NOT NULL,
        track_name      TEXT NOT NULL,
        location        TEXT,
        year            INTEGER NOT NULL,
        start_date      TEXT,
        end_date        TEXT,
        timezone        TEXT DEFAULT 'America/New_York',
        gtd_participating INTEGER DEFAULT 1,
        created_at      TEXT DEFAULT (datetime('now')),
        updated_at      TEXT DEFAULT (datetime('now')),
        UNIQUE(event_name, year)
    );

    CREATE TABLE IF NOT EXISTS sessions (
        session_id      INTEGER PRIMARY KEY,
        event_id        INTEGER NOT NULL,
        session_type    TEXT,
        session_number  INTEGER,
        scheduled_start TEXT,
        scheduled_end   TEXT,
        actual_start    TEXT,
        actual_end      TEXT,
        status          TEXT DEFAULT 'scheduled',
        FOREIGN KEY(event_id) REFERENCES events(event_id),
        UNIQUE(event_id, session_type, session_number)
    );

    CREATE TABLE IF NOT EXISTS cars (
        car_id          INTEGER PRIMARY KEY,
        car_number      INTEGER NOT NULL,
        team_name       TEXT NOT NULL,
        manufacturer    TEXT NOT NULL,
        car_model       TEXT,
        class           TEXT,
        drivers         TEXT,
        year            INTEGER NOT NULL,
        color_hex       TEXT,
        UNIQUE(car_number, year)
    );

    CREATE TABLE IF NOT EXISTS lap_data (
        lap_id          INTEGER PRIMARY KEY,
        session_id      INTEGER NOT NULL,
        car_number      INTEGER NOT NULL,
        driver_name     TEXT,
        team_name       TEXT,
        class           TEXT,
        manufacturer    TEXT,
        lap_number      INTEGER NOT NULL,
        lap_time_ms     INTEGER,
        sector_1_ms     INTEGER,
        sector_2_ms     INTEGER,
        sector_3_ms     INTEGER,
        pit_stop        INTEGER DEFAULT 0,
        session_elapsed_ms INTEGER,
        data_collected_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY(session_id) REFERENCES sessions(session_id),
        UNIQUE(session_id, car_number, lap_number)
    );

    CREATE TABLE IF NOT EXISTS scraper_logs (
        log_id          INTEGER PRIMARY KEY,
        agent_name      TEXT,
        event_id        INTEGER,
        session_id      INTEGER,
        status          TEXT,
        message         TEXT,
        rows_affected   INTEGER DEFAULT 0,
        run_at          TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pit_stops (
        pit_id              INTEGER PRIMARY KEY,
        session_id          INTEGER NOT NULL,
        class               TEXT,
        car_number          INTEGER NOT NULL,
        driver_name         TEXT,
        team_name           TEXT,
        manufacturer        TEXT,
        in_lap_number       INTEGER NOT NULL,
        out_lap_number      INTEGER,
        in_lap_time_ms      INTEGER,
        out_lap_time_ms     INTEGER,
        pit_time_ms         INTEGER,
        median_lap_ms       INTEGER,
        in_lap_delta_ms     INTEGER,
        out_lap_delta_ms    INTEGER,
        total_time_loss_ms  INTEGER,
        FOREIGN KEY(session_id) REFERENCES sessions(session_id),
        UNIQUE(session_id, car_number, in_lap_number)
    );

    CREATE INDEX IF NOT EXISTS idx_lap_session   ON lap_data(session_id);
    CREATE INDEX IF NOT EXISTS idx_lap_car       ON lap_data(car_number);
    CREATE INDEX IF NOT EXISTS idx_lap_class     ON lap_data(class);
    CREATE INDEX IF NOT EXISTS idx_session_event ON sessions(event_id);
    CREATE INDEX IF NOT EXISTS idx_pit_session   ON pit_stops(session_id);
    CREATE INDEX IF NOT EXISTS idx_pit_car       ON pit_stops(car_number);

    """)

    conn.commit()
    conn.close()
    print("Database initialized")
