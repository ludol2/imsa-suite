from flask import Blueprint, jsonify, request
from database import get_db
from datetime import datetime, timezone

sessions_bp = Blueprint('sessions', __name__)

@sessions_bp.route('/api/sessions', methods=['GET'])
def get_sessions():
    event_id = request.args.get('event_id', type=int)
    conn = get_db()
    cur  = conn.cursor()

    if event_id:
        cur.execute("""
            SELECT s.*, e.event_name, e.track_name
            FROM sessions s
            JOIN events e ON s.event_id = e.event_id
            WHERE s.event_id = ?
            ORDER BY s.scheduled_start
        """, (event_id,))
    else:
        cur.execute("""
            SELECT s.*, e.event_name, e.track_name
            FROM sessions s
            JOIN events e ON s.event_id = e.event_id
            ORDER BY s.scheduled_start DESC
            LIMIT 50
        """)

    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)

@sessions_bp.route('/api/sessions/current', methods=['GET'])
def get_current_session():
    """Returns the most recently completed or live session."""
    now  = datetime.now(timezone.utc).isoformat()
    conn = get_db()
    cur  = conn.cursor()
    cur.execute("""
        SELECT s.*, e.event_name, e.track_name, e.location
        FROM sessions s
        JOIN events e ON s.event_id = e.event_id
        WHERE s.status IN ('live', 'completed')
        ORDER BY s.actual_start DESC
        LIMIT 1
    """)
    row = cur.fetchone()
    conn.close()
    if not row:
        return jsonify(None)
    return jsonify(dict(row))

@sessions_bp.route('/api/sessions', methods=['POST'])
def create_session():
    data = request.get_json()
    conn = get_db()
    cur  = conn.cursor()
    try:
        cur.execute("""
            INSERT OR REPLACE INTO sessions
            (event_id, session_type, session_number,
             scheduled_start, scheduled_end, status)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (
            data['event_id'], data['session_type'],
            data.get('session_number', 1),
            data.get('scheduled_start'), data.get('scheduled_end'),
            data.get('status', 'scheduled')
        ))
        conn.commit()
        session_id = cur.lastrowid
        conn.close()
        return jsonify({"session_id": session_id, "status": "created"}), 201
    except Exception as e:
        conn.close()
        return jsonify({"error": str(e)}), 400

@sessions_bp.route('/api/sessions/<int:session_id>/status', methods=['PUT'])
def update_session_status(session_id):
    data = request.get_json()
    conn = get_db()
    cur  = conn.cursor()
    cur.execute("""
        UPDATE sessions
        SET status = ?,
            actual_start = COALESCE(?, actual_start),
            actual_end   = COALESCE(?, actual_end)
        WHERE session_id = ?
    """, (
        data['status'],
        data.get('actual_start'),
        data.get('actual_end'),
        session_id
    ))
    conn.commit()
    conn.close()
    return jsonify({"status": "updated"})
