# /app/routes/pit_analysis.py
from flask import Blueprint, request, jsonify
from database import get_db

pit_bp = Blueprint('pit_bp', __name__)


def _ms_to_time(ms):
    if not ms:
        return None
    minutes = ms // 60000
    seconds = (ms % 60000) / 1000
    return f"{minutes}:{seconds:06.3f}"


@pit_bp.route('/api/pit/summary')
def pit_summary():
    session_id = request.args.get('session_id', type=int)
    class_ = request.args.get('class')
    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    conn = get_db()
    cur = conn.cursor()

    query = """
        SELECT
            session_id,
            class,
            car_number,
            team_name,
            manufacturer,
            COUNT(*)                        AS total_stops,
            AVG(pit_time_ms)                AS avg_pit_ms,
            MIN(pit_time_ms)                AS best_pit_ms,
            MAX(pit_time_ms)                AS worst_pit_ms,
            AVG(in_lap_delta_ms)            AS avg_in_delta_ms,
            AVG(out_lap_delta_ms)           AS avg_out_delta_ms,
            AVG(total_time_loss_ms)         AS avg_total_loss_ms,
            SUM(total_time_loss_ms)         AS total_loss_ms
        FROM pit_stops
        WHERE session_id = ?
    """
    params = [session_id]
    if class_ and class_ != 'All GT':
        query += " AND class = ?"
        params.append(class_)
    query += " GROUP BY session_id, class, car_number, team_name, manufacturer ORDER BY class, car_number"

    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()

    data = []
    for r in rows:
        data.append({
            "session_id":         r[0],
            "class":              r[1],
            "car_number":         r[2],
            "team_name":          r[3],
            "manufacturer":       r[4],
            "total_stops":        r[5],
            "avg_pit_sec":        round(r[6] / 1000, 3) if r[6] else None,
            "best_pit_sec":       round(r[7] / 1000, 3) if r[7] else None,
            "worst_pit_sec":      round(r[8] / 1000, 3) if r[8] else None,
            "avg_in_delta_sec":   round(r[9] / 1000, 3) if r[9] is not None else None,
            "avg_out_delta_sec":  round(r[10] / 1000, 3) if r[10] is not None else None,
            "avg_total_loss_sec": round(r[11] / 1000, 3) if r[11] else None,
            "total_loss_sec":     round(r[12] / 1000, 1) if r[12] else None,
        })

    # Compute vs_class_avg_sec (delta vs class average total loss)
    class_avgs = {}
    for cls in set(d['class'] for d in data if d['class']):
        losses = [d['avg_total_loss_sec'] for d in data if d['class'] == cls and d['avg_total_loss_sec'] is not None]
        class_avgs[cls] = sum(losses) / len(losses) if losses else 0

    for d in data:
        if d['avg_total_loss_sec'] is not None and d['class'] in class_avgs:
            d['vs_class_avg_sec'] = round(d['avg_total_loss_sec'] - class_avgs[d['class']], 3)
        else:
            d['vs_class_avg_sec'] = None

    return jsonify(data)


@pit_bp.route('/api/pit/stops')
def pit_stops():
    session_id = request.args.get('session_id', type=int)
    class_     = request.args.get('class')
    car_number = request.args.get('car_number', type=int)
    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    conn = get_db()
    cur = conn.cursor()

    query = """
        SELECT
            pit_id, session_id, class, car_number, driver_name, team_name, manufacturer,
            in_lap_number, out_lap_number, in_lap_time_ms, out_lap_time_ms,
            pit_time_ms, median_lap_ms, in_lap_delta_ms, out_lap_delta_ms, total_time_loss_ms
        FROM pit_stops
        WHERE session_id = ?
    """
    params = [session_id]
    if class_ and class_ != 'All GT':
        query += " AND class = ?"
        params.append(class_)
    if car_number:
        query += " AND car_number = ?"
        params.append(car_number)
    query += " ORDER BY class, car_number, in_lap_number"

    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()

    data = []
    for r in rows:
        data.append({
            "pit_id":              r[0],
            "session_id":          r[1],
            "class":               r[2],
            "car_number":          r[3],
            "driver_name":         r[4],
            "team_name":           r[5],
            "manufacturer":        r[6],
            "in_lap_number":       r[7],
            "out_lap_number":      r[8],
            "in_lap_time":         _ms_to_time(r[9]),
            "out_lap_time":        _ms_to_time(r[10]),
            "pit_time_sec":        round(r[11] / 1000, 3) if r[11] else None,
            "median_lap_ms":       r[12],
            "in_lap_delta_sec":    round(r[13] / 1000, 3) if r[13] is not None else None,
            "out_lap_delta_sec":   round(r[14] / 1000, 3) if r[14] is not None else None,
            "total_time_loss_sec": round(r[15] / 1000, 3) if r[15] is not None else None,
        })

    return jsonify(data)


@pit_bp.route('/api/pit/strategy')
def pit_strategy():
    session_id = request.args.get('session_id', type=int)
    car_a_num  = request.args.get('car_a', type=int)
    car_b_num  = request.args.get('car_b', type=int)
    gap_ms     = request.args.get('gap_ms', type=int, default=0)

    if not all([session_id, car_a_num, car_b_num]):
        return jsonify({"error": "session_id, car_a, car_b are required"}), 400

    conn = get_db()
    cur = conn.cursor()

    def get_car_stats(car_num):
        cur.execute("""
            SELECT AVG(pit_time_ms), AVG(out_lap_delta_ms), AVG(total_time_loss_ms)
            FROM pit_stops
            WHERE session_id = ? AND car_number = ?
        """, (session_id, car_num))
        row = cur.fetchone()
        if not row or row[0] is None:
            return None

        cur.execute("""
            SELECT AVG(lap_time_ms) FROM lap_data
            WHERE session_id = ? AND car_number = ? AND pit_stop = 0 AND lap_time_ms > 0
        """, (session_id, car_num))
        med = cur.fetchone()

        return {
            "number":            car_num,
            "avg_pit_ms":        round(row[0], 1) if row[0] else 0,
            "avg_out_delta_ms":  round(row[1], 1) if row[1] else 0,
            "avg_total_loss_ms": round(row[2], 1) if row[2] else 0,
            "median_lap_ms":     round(med[0], 1) if med and med[0] else 0,
        }

    a = get_car_stats(car_a_num)
    b = get_car_stats(car_b_num)
    conn.close()

    if not a or not b:
        return jsonify({"error": "Insufficient pit data for one or both cars"}), 404

    # Undercut/overcut scenarios: A pits now, B pits 0-4 laps later.
    # Projected gap (positive = A leads) after both pit:
    #   initial_gap - a_total_loss + (extra_laps * b_median) - b_total_loss
    scenarios = []
    for extra in range(5):
        projected_ms = gap_ms - a['avg_total_loss_ms'] + extra * b['median_lap_ms'] - b['avg_total_loss_ms']
        label = "Both pit same lap" if extra == 0 else f"B pits {extra} lap{'s' if extra != 1 else ''} later"
        scenarios.append({
            "extra_laps_b":      extra,
            "description":       label,
            "projected_gap_sec": round(projected_ms / 1000, 3),
            "a_leads":           projected_ms > 0,
            "a_time_loss_ms":    a['avg_total_loss_ms'],
            "b_time_loss_ms":    b['avg_total_loss_ms'],
        })

    return jsonify({"car_a": a, "car_b": b, "scenarios": scenarios})


@pit_bp.route('/api/pit/stints')
def pit_stints():
    session_id = request.args.get('session_id', type=int)
    class_     = request.args.get('class')
    car_number = request.args.get('car_number', type=int)

    if not session_id:
        return jsonify({"error": "session_id is required"}), 400

    conn = get_db()
    cur = conn.cursor()

    query = """
        SELECT car_number, driver_name, team_name, class, lap_number, lap_time_ms, pit_stop
        FROM lap_data
        WHERE session_id = ? AND lap_time_ms > 0
    """
    params = [session_id]
    if class_ and class_ != 'All GT':
        query += " AND class = ?"
        params.append(class_)
    if car_number:
        query += " AND car_number = ?"
        params.append(car_number)
    query += " ORDER BY car_number, lap_number"

    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()

    # Group laps by car
    cars = {}
    for r in rows:
        cn = r['car_number']
        if cn not in cars:
            cars[cn] = {'car_number': cn, 'team_name': r['team_name'], 'class': r['class'], 'laps': []}
        cars[cn]['laps'].append(dict(r))

    result = []
    for cn, car in cars.items():
        stints    = []
        current   = []
        stint_num = 1

        for lap in car['laps']:
            if lap['pit_stop']:
                if current:
                    stints.append(_build_stint(current, stint_num))
                    stint_num += 1
                    current = []
            else:
                current.append(lap)

        if current:
            stints.append(_build_stint(current, stint_num))

        result.append({
            'car_number': cn,
            'team_name':  car['team_name'],
            'class':      car['class'],
            'stints':     stints,
        })

    return jsonify(result)


def _build_stint(laps, stint_num):
    times = [l['lap_time_ms'] for l in laps]
    best  = min(times)
    avg   = sum(times) / len(times)

    # Linear regression slope for tire degradation (ms/lap)
    if len(times) > 1:
        n      = len(times)
        x_mean = (n - 1) / 2.0
        num    = sum((i - x_mean) * (t - avg) for i, t in enumerate(times))
        den    = sum((i - x_mean) ** 2 for i in range(n))
        deg    = num / den if den else 0.0
    else:
        deg = 0.0

    return {
        'stint_number':           stint_num,
        'driver_name':            laps[0]['driver_name'],
        'lap_count':              len(laps),
        'start_lap':              laps[0]['lap_number'],
        'end_lap':                laps[-1]['lap_number'],
        'best_lap_time':          _ms_to_time(best),
        'avg_lap_ms':             round(avg, 1),
        'degradation_ms_per_lap': round(deg, 2),
        'lap_times_ms':           times,
    }
