# /app/routes/pit_analysis.py
from flask import Blueprint, request, jsonify, current_app
from database import get_db

pit_bp = Blueprint('pit_bp', __name__)

@pit_bp.route('/api/pit/summary')
def pit_summary():
    session_id = request.args.get('session_id', type=int)
    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    conn = get_db()
    cur = conn.cursor()

    # Team/class-level aggregates
    cur.execute("""
        SELECT
            session_id,
            class,
            car_number,
            team_name,
            manufacturer,
            COUNT(*)                         AS num_stops,
            AVG(pit_time_ms)                 AS avg_pit_ms,
            MIN(pit_time_ms)                 AS best_pit_ms,
            MAX(pit_time_ms)                 AS worst_pit_ms,
            AVG(total_time_loss_ms)          AS avg_loss_ms,
            SUM(total_time_loss_ms)          AS total_loss_ms
        FROM pit_stops
        WHERE session_id = ?
        GROUP BY session_id, class, car_number, team_name, manufacturer
        ORDER BY class, car_number;
    """, (session_id,))
    rows = cur.fetchall()

    data = []
    for r in rows:
        data.append({
            "session_id":         r[0],
            "class":              r[1],
            "car_number":         r[2],
            "team_name":          r[3],
            "manufacturer":       r[4],
            "num_stops":          r[5],
            "avg_pit_ms":         r[6],
            "best_pit_ms":        r[7],
            "worst_pit_ms":       r[8],
            "avg_loss_ms":        r[9],
            "total_loss_ms":      r[10],
        })

    return jsonify(data)


@pit_bp.route('/api/pit/stops')
def pit_stops():
    session_id = request.args.get('session_id', type=int)
    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        SELECT
            pit_id,
            session_id,
            class,
            car_number,
            driver_name,
            team_name,
            manufacturer,
            in_lap_number,
            out_lap_number,
            in_lap_time_ms,
            out_lap_time_ms,
            pit_time_ms,
            median_lap_ms,
            in_lap_delta_ms,
            out_lap_delta_ms,
            total_time_loss_ms
        FROM pit_stops
        WHERE session_id = ?
        ORDER BY class, car_number, in_lap_number;
    """, (session_id,))
    rows = cur.fetchall()

    data = []
    for r in rows:
        data.append({
            "pit_id":             r[0],
            "session_id":         r[1],
            "class":              r[2],
            "car_number":         r[3],
            "driver_name":        r[4],
            "team_name":          r[5],
            "manufacturer":       r[6],
            "in_lap_number":      r[7],
            "out_lap_number":     r[8],
            "in_lap_time_ms":     r[9],
            "out_lap_time_ms":    r[10],
            "pit_time_ms":        r[11],
            "median_lap_ms":      r[12],
            "in_lap_delta_ms":    r[13],
            "out_lap_delta_ms":   r[14],
            "total_time_loss_ms": r[15],
        })

    return jsonify(data)
