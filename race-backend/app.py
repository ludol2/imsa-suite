# -*- coding: utf-8 -*-
import logging
import os
from flask import Flask, jsonify
from flask_cors import CORS
from database import init_db
from routes.events   import events_bp
from routes.sessions import sessions_bp
from routes.laps     import laps_bp
from routes.cars     import cars_bp
from routes.pit_analysis import pit_bp

LOG_PATH = os.environ.get('LOG_PATH', '/app/logs/race_backend.log')
os.makedirs(os.path.dirname(LOG_PATH), exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(message)s',
    handlers=[
        logging.FileHandler(LOG_PATH),
        logging.StreamHandler()
    ]
)

app = Flask(__name__)
CORS(app)

app.register_blueprint(events_bp)
app.register_blueprint(sessions_bp)
app.register_blueprint(laps_bp)
app.register_blueprint(cars_bp)
app.register_blueprint(pit_bp)

@app.route('/api/health')
def health():
    return jsonify({"status": "ok", "service": "race-backend"})

if __name__ == '__main__':
    init_db()
    app.run(host='0.0.0.0', port=5000, debug=False)
