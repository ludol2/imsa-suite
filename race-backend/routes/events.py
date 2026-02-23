from flask import Blueprint, jsonify, request
from database import get_db

events_bp = Blueprint('events', __name__)

@events_bp.route('/api/events', methods=['GET'])
def get_events():
    year = request.args.get('year', type=int)
    conn = get_db()
    cur  = conn.cursor()

    if year:
        cur.execute("""
            SELECT * FROM events
            WHERE year = ? AND gtd_participating = 1
            ORDER BY start_date
        """, (year,))
    else:
        cur.execute("""
            SELECT * FROM events
            WHERE gtd_participating = 1
            ORDER BY start_date DESC
        """)

    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)

@events_bp.route('/api/events/<int:event_id>', methods=['GET'])
def get_event(event_id):
    conn = get_db()
    cur  = conn.cursor()
    cur.execute("SELECT * FROM events WHERE event_id = ?", (event_id,))
    row  = cur.fetchone()
    conn.close()
    if not row:
        return jsonify({"error": "Not found"}), 404
    return jsonify(dict(row))

@events_bp.route('/api/events', methods=['POST'])
def create_event():
    data = request.get_json()
    conn = get_db()
    cur  = conn.cursor()
    try:
        cur.execute("""
            INSERT OR REPLACE INTO events
            (event_name, track_name, location, year, start_date, end_date, timezone, gtd_participating)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data['event_name'], data['track_name'],
            data.get('location', ''), data['year'],
            data.get('start_date'), data.get('end_date'),
            data.get('timezone', 'America/New_York'),
            data.get('gtd_participating', 1)
        ))
        conn.commit()
        event_id = cur.lastrowid
        conn.close()
        return jsonify({"event_id": event_id, "status": "created"}), 201
    except Exception as e:
        conn.close()
        return jsonify({"error": str(e)}), 400
