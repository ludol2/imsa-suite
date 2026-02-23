from flask import Blueprint, jsonify, request
from database import get_db

laps_bp = Blueprint('laps', __name__)

def ms_to_time(ms):
    if not ms:
        return None
    minutes = ms // 60000
    seconds = (ms % 60000) / 1000
    return f"{minutes}:{seconds:06.3f}"

@laps_bp.route('/api/laps', methods=['GET'])
def get_laps():
    session_id  = request.args.get('session_id', type=int)
    car_number  = request.args.get('car_number', type=int)
    class_      = request.args.get('class')

    if not session_id:
        return jsonify({"error": "session_id required"}), 400

    conn = get_db()
    cur  = conn.cursor()

    query  = "SELECT * FROM lap_data WHERE session_id = ?"
    params = [session_id]

    if car_number:
        query  += " AND car_number = ?"
        params.append(car_number)
    if class_:
        query  += " AND class = ?"
        params.append(class_)

    query += " ORDER BY car_number, lap_number"
    cur.execute(query, params)
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)

@laps_bp.route('/api/laps/leaderboard', methods=['GET'])
def get_leaderboard():
    """Best lap per car for a session, sorted by best lap time."""
    session_id = request.args.get('session_id', type=int)
    class_     = request.args.get('class')

    if not session_id:
        return jsonify({"error": "session_id required"}), 400

    conn = get_db()
    cur  = conn.cursor()

    query = """
        SELECT
            car_number,
            driver_name,
            team_name,
            class,
            manufacturer,
            COUNT(lap_number)          AS total_laps,
            MIN(lap_time_ms)           AS best_lap_ms,
            MIN(sector_1_ms)           AS best_s1_ms,
            MIN(sector_2_ms)           AS best_s2_ms,
            MIN(sector_3_ms)           AS best_s3_ms
        FROM lap_data
        WHERE session_id = ?
        AND pit_stop = 0
        AND lap_time_ms > 0
    """
    params = [session_id]

    if class_:
        query  += " AND class = ?"
        params.append(class_)

    query += " GROUP BY car_number ORDER BY best_lap_ms ASC"
    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()

    result = []
    for i, row in enumerate(rows):
        r = dict(row)
        r['position']      = i + 1
        r['best_lap_time'] = ms_to_time(r['best_lap_ms'])
        r['best_s1_time']  = ms_to_time(r['best_s1_ms'])
        r['best_s2_time']  = ms_to_time(r['best_s2_ms'])
        r['best_s3_time']  = ms_to_time(r['best_s3_ms'])
        result.append(r)

    return jsonify(result)

@laps_bp.route('/api/laps/sector-leaders', methods=['GET'])
def get_sector_leaders():
    """Best sector time per class across a session."""
    session_id = request.args.get('session_id', type=int)

    if not session_id:
        return jsonify({"error": "session_id required"}), 400

    conn = get_db()
    cur  = conn.cursor()

    result = {}
    for class_ in ['GTD', 'GTD Pro']:
        sectors = {}
        for sector, col in [('S1', 'sector_1_ms'), ('S2', 'sector_2_ms'), ('S3', 'sector_3_ms')]:
            cur.execute(f"""
                SELECT car_number, driver_name, team_name, {col} AS time_ms
                FROM lap_data
                WHERE session_id = ? AND class = ?
                AND {col} > 0 AND pit_stop = 0
                ORDER BY {col} ASC
                LIMIT 1
            """, (session_id, class_))
            row = cur.fetchone()
            if row:
                r = dict(row)
                r['time_fmt'] = ms_to_time(r['time_ms'])
                sectors[sector] = r

        result[class_] = sectors

    conn.close()
    return jsonify(result)

@laps_bp.route('/api/laps/graph', methods=['GET'])
def get_graph_data():
    """
    Returns lap-by-lap data per driver for charting.
    Columns: lap_number, lap_time_ms, s1, s2, s3, car_number, driver_name
    """
    session_id = request.args.get('session_id', type=int)
    class_     = request.args.get('class')

    if not session_id:
        return jsonify({"error": "session_id required"}), 400

    conn = get_db()
    cur  = conn.cursor()

    query = """
        SELECT
            car_number, driver_name, team_name, manufacturer, class,
            lap_number, lap_time_ms,
            sector_1_ms, sector_2_ms, sector_3_ms,
            pit_stop
        FROM lap_data
        WHERE session_id = ?
        AND lap_time_ms > 0
    """
    params = [session_id]

    if class_:
        query  += " AND class = ?"
        params.append(class_)

    query += " ORDER BY car_number, lap_number"
    cur.execute(query, params)
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)

@laps_bp.route('/api/laps', methods=['POST'])
def insert_laps():
    """Bulk insert lap data from timing scraper."""
    data = request.get_json()
    if not isinstance(data, list):
        return jsonify({"error": "Expected array of lap records"}), 400

    conn = get_db()
    cur  = conn.cursor()
    inserted = 0

    for lap in data:
        try:
            cur.execute("""
                INSERT OR REPLACE INTO lap_data
                (session_id, car_number, driver_name, team_name,
                 class, manufacturer, lap_number,
                 lap_time_ms, sector_1_ms, sector_2_ms, sector_3_ms,
                 pit_stop, session_elapsed_ms)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                lap['session_id'],  lap['car_number'],
                lap.get('driver_name'), lap.get('team_name'),
                lap.get('class'),       lap.get('manufacturer'),
                lap['lap_number'],
                lap.get('lap_time_ms', 0),
                lap.get('sector_1_ms', 0),
                lap.get('sector_2_ms', 0),
                lap.get('sector_3_ms', 0),
                lap.get('pit_stop', 0),
                lap.get('session_elapsed_ms', 0)
            ))
            inserted += 1
        except Exception as e:
            continue

    conn.commit()
    conn.close()
    return jsonify({"inserted": inserted}), 201
