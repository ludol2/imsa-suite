from flask import Blueprint, jsonify, request
from database import get_db

cars_bp = Blueprint('cars', __name__)

# Manufacturer → hex color mapping
MANUFACTURER_COLORS = {
    "Ferrari":       "#dc143c",
    "Chevrolet":     "#ffd700",
    "McLaren":       "#ff8c00",
    "Porsche":       "#8b008b",
    "BMW":           "#4169e1",
    "Mercedes-AMG":  "#c0c0c0",
    "Ford":          "#1e90ff",
    "Lamborghini":   "#32cd32",
    "Aston Martin":  "#006400",
    "Lexus":         "#c41e3a",
    "Honda":         "#ff4500",
}

@cars_bp.route('/api/cars', methods=['GET'])
def get_cars():
    year  = request.args.get('year', type=int, default=2026)
    class_ = request.args.get('class')
    conn  = get_db()
    cur   = conn.cursor()

    if class_:
        cur.execute("""
            SELECT * FROM cars WHERE year = ? AND class = ?
            ORDER BY car_number
        """, (year, class_))
    else:
        cur.execute("""
            SELECT * FROM cars WHERE year = ?
            ORDER BY car_number
        """, (year,))

    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return jsonify(rows)

@cars_bp.route('/api/cars/colors', methods=['GET'])
def get_manufacturer_colors():
    """Returns manufacturer → color map for frontend charting."""
    return jsonify(MANUFACTURER_COLORS)

@cars_bp.route('/api/cars', methods=['POST'])
def create_car():
    data = request.get_json()
    conn = get_db()
    cur  = conn.cursor()
    try:
        color = MANUFACTURER_COLORS.get(data.get('manufacturer', ''), '#888888')
        cur.execute("""
            INSERT OR REPLACE INTO cars
            (car_number, team_name, manufacturer, car_model,
             class, drivers, year, color_hex)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data['car_number'], data['team_name'],
            data.get('manufacturer'), data.get('car_model'),
            data.get('class'), str(data.get('drivers', [])),
            data.get('year', 2026),
            data.get('color_hex', color)
        ))
        conn.commit()
        conn.close()
        return jsonify({"status": "created"}), 201
    except Exception as e:
        conn.close()
        return jsonify({"error": str(e)}), 400
