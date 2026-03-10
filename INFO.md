<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

# review this complete thread except the last part with pit analysis and make a summary with folder structure and how conatainer communicate

Here’s a concise summary you can reuse as input to a new thread, stopping before any of the React pit-analysis work.

***

## IMSA Weekend Dashboard — Containers and Folders

### Containers and Roles

| Component | Container name | External port | Purpose |
| :-- | :-- | :-- | :-- |
| Timer Backend | `imsa-timer-backend` | 3002 | Countdown session API (Node/Express) |
| Timer Frontend | `imsa-timer-frontend` | 3003 | Countdown display UI |
| Race Backend | `imsa-race-backend` | 5003 | Lap data + events API, SQLite DB |
| Race Frontend | `imsa-race-frontend` | 3004 | Weekend report dashboard (React, served by nginx) |
| Event Scraper | `imsa-event-scraper` | internal | Scrapes IMSA event info and populates events/sessions DB |
| Timing Scraper | `imsa-timing-scraper` | internal | Pulls timing/time-card data from Alkamel into the DB |

All containers run on the same Docker host and communicate over a user-defined bridge network. Containers can reach each other by container name (for example, `race-frontend` can reach `race-backend` using the hostname `race-backend`).[^1][^2]

***

## Race Backend (Flask + SQLite)

**Container:** `imsa-race-backend`
**Internal app port:** 5000
**Exposed to host:** 5003

### Key files and paths inside the container

- App entry: `/app/app.py`
- Routes:
    - `/app/routes/events.py`
    - `/app/routes/sessions.py`
    - `/app/routes/laps.py`
    - `/app/routes/cars.py`
- Database module: `/app/database.py`
- SQLite DB file: `/app/database/imsa.db`
- Logs: `/app/logs/race_backend.log`


### Flask configuration

`app.py`:

- Creates the Flask app and enables CORS:
    - `app = Flask(__name__)`
    - `CORS(app)`
- Registers blueprints:
    - `events_bp` → event metadata
    - `sessions_bp` → session list/status
    - `laps_bp` → lap \& leaderboard data
    - `cars_bp` → manufacturer color mapping
- Health endpoint:
    - `GET /api/health` returns JSON `{status:"ok", service:"race-backend"}`


### Existing lap-related routes (`routes/laps.py`)

- `GET /api/laps`
    - Query params: `session_id` (required), optional `car_number`, `class`
    - Returns raw rows from `lap_data` ordered by car and lap.
- `GET /api/laps/leaderboard`
    - Params: `session_id`, optional `class`
    - Aggregates:
        - best lap per car, best sectors, lap count
    - Filters `pit_stop = 0` and `lap_time_ms > 0`.
- `GET /api/laps/sector-leaders`
    - Params: `session_id`
    - For each class (`GTD`, `GTD Pro`) returns best S1/S2/S3 across the session.
- `GET /api/laps/graph`
    - Params: `session_id`, optional `class`
    - Returns lap-by-lap data for charting:
        - `car_number, driver_name, team_name, manufacturer, class, lap_number, lap_time_ms, sector_1_ms, sector_2_ms, sector_3_ms, pit_stop`.
- `POST /api/laps`
    - Expects an array of lap records and bulk inserts them into `lap_data`.


### SQLite schema (relevant tables)

- `events`
    - `event_id`, `event_name`, `track_name`, etc.
- `sessions`
    - `session_id`, `event_id`, `session_type` (e.g., Practice 1, Race), `status` (`scheduled`, `completed`, etc.).
- `lap_data`
    - `lap_id` (INTEGER PK)
    - `session_id`
    - `car_number`
    - `driver_name`
    - `team_name`
    - `class` (e.g., `GTD`, `GTD Pro`)
    - `manufacturer`
    - `lap_number`
    - `lap_time_ms`
    - `sector_1_ms`, `sector_2_ms`, `sector_3_ms`
    - `pit_stop` (0/1)
    - `session_elapsed_ms`
    - `data_collected_at`

At this point in the thread, a `pit_stops` table and `pit_time_ms` column **had not yet** been part of the stable design; they were only added later together with pit-specific endpoints.

### Data loading for Daytona 2026

For event_id = 1 (Rolex 24 at Daytona 2026), data was imported from Alkamel using Python scripts run inside `imsa-timing-scraper` and `imsa-race-backend`:

- Sessions populated:
    - `Practice 1` → session_id 1
    - `Practice 2` → session_id 2
    - `Practice 3` → session_id 3
    - `Qualifying` → session_id 4
    - `Race` → session_id 5

Final lap counts (GTD + GTD Pro only):


| Session | session_id | Lap rows in `lap_data` |
| :-- | :-- | :-- |
| Practice 1 | 1 | 1236 |
| Practice 2 | 2 | 1095 |
| Practice 3 | 3 | 742 |
| Qualifying | 4 | 244 |
| Race | 5 | 21012 |

**Import details:**

- Practice and qualifying JSON URLs came directly from the IMSA/Alkamel "TIME CARDS" listing for Daytona 2026.
- Race `23_Time Cards_Race.JSON` was empty (0 bytes), so the CSV was used instead:
    - `Results/26_2026/03_Daytona International Speedway/01_IMSA WeatherTech SportsCar Championship/202601241340_Race/24_Hour 24/23_Time Cards_Race.CSV`.

The CSV used `;` delimiters with columns such as:

`NUMBER; DRIVER_NUMBER; LAP_NUMBER; LAP_TIME; ...; CROSSING_FINISH_LINE_IN_PIT; S1; S2; S3; ...; DRIVER_NAME; PIT_TIME; CLASS; TEAM; MANUFACTURER; FLAG_AT_FL;`

Import logic (simplified):

- Filter rows where `CLASS` is `GTD`, `GTDPRO`, or `GTD PRO` (normalized to `GTD` / `GTD Pro`).
- Convert `LAP_TIME`, `S1`, `S2`, `S3` to milliseconds, supporting formats:
    - `M:SS.mmm`, `SS.mmm`, `H:MM:SS.mmm`.
- Mark pit laps:
    - `pit_stop = 1` if `CROSSING_FINISH_LINE_IN_PIT == 'B'`.
- For pit laps, sector times in `lap_data` were set to 0, preserving only the inflated in-lap time in `lap_time_ms`.

***

## Race Frontend (React + nginx)

**Container:** `imsa-race-frontend`
**Internal port:** 80 (nginx)
**Exposed:** 3004 on the host

### Dockerfile

Multi-stage build:

1. **Node build stage**
    - `FROM node:18-alpine AS build`
    - `WORKDIR /app`
    - `COPY package*.json ./`
    - `RUN npm install`
    - `COPY . .`
    - `RUN npm run build`
2. **Nginx stage**
    - `FROM nginx:alpine`
    - `COPY --from=build /app/build /usr/share/nginx/html`
    - `COPY nginx.conf /etc/nginx/conf.d/default.conf`
    - `EXPOSE 80`

### nginx.conf (inside `imsa-race-frontend`)

```nginx
server {
    listen 80;

    location / {
        root      /usr/share/nginx/html;
        index     index.html;
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass         http://race-backend:5000;
        proxy_http_version 1.1;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        'upgrade';
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 30s;
    }
}
```

Key points:

- Static React build is served from `/usr/share/nginx/html`.
- Any request to `/api/...` is reverse-proxied to the `race-backend` container on port 5000.[^3]
- The React app therefore should use relative paths like `/api/events` (no explicit port).

***

### React app structure (front-end)

**package.json:**

- `name: "race-frontend"`
- Scripts:
    - `"start": "react-scripts start"`
    - `"build": "react-scripts build"`
- Dependencies:
    - `react`, `react-dom`, `react-scripts`
    - `recharts`
    - `axios`

**Key files (simplified):**

- `src/index.js`

```js
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
```

- `src/api.js`

```js
import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const getEvents = (year = 2026) =>
    api.get(`/events?year=${year}`);

export const getSessions = (eventId) =>
    api.get(`/sessions?event_id=${eventId}`);

export const getLeaderboard = (sessionId, cls) =>
    api.get(`/laps/leaderboard?session_id=${sessionId}${cls ? `&class=${cls}` : ''}`);

export const getGraphData = (sessionId, cls) =>
    api.get(`/laps/graph?session_id=${sessionId}${cls ? `&class=${cls}` : ''}`);

export const getSectorLeaders = (sessionId) =>
    api.get(`/laps/sector-leaders?session_id=${sessionId}`);

export const getManufacturerColors = () =>
    api.get('/cars/colors');
```

- `src/components/EventSelector.js`
    - Renders a list of events with simple styling.
    - Props:
        - `events` (array from `/api/events`)
        - `selected`
        - `onSelect(event)`
- `src/components/SessionSelector.js`
    - Uses `getSessions(eventId)` to load sessions when an event is selected.
    - Shows each session with a colored status dot (`scheduled`, `live`, `completed`).
    - Props:
        - `eventId`
        - `selected`
        - `onSelect(session)`
- `src/components/SectorAnalysis.js`
    - Calls `getSectorLeaders(sessionId)` and displays best S1/S2/S3 per class in a small grid.
- `src/components/Leaderboard.js` and `src/components/LapTimeChart.js`
    - Consume `/api/laps/leaderboard` and `/api/laps/graph` respectively.
    - Use `recharts` for lap-time visualization (exact implementations not reproduced here, but they follow the same API).
- `src/App.js` (before any pit-analysis modifications)
    - State:
        - `events`, `selectedEvent`
        - `selectedSess`
        - `activeClass` (`'GTD'` or `'GTD Pro'`)
        - `colors` (manufacturer color mapping)
    - On mount, calls `getEvents(2026)` and populates the event list.
    - Layout:
        - Left column: `EventSelector` + `SessionSelector`
        - Right column (when a session is selected):
            - Class tabs (`GTD`, `GTD Pro`)
            - `Leaderboard`
            - `LapTimeChart`
            - `SectorAnalysis`
    - All styling done via inline JS style objects (dark theme, red accents).

***

### Container Communication Summary

- All containers are attached to the same Docker bridge network.[^2][^1]
- **External access:**
    - Race dashboard: `http://<host-ip>:3004` (served by `imsa-race-frontend`).
    - Race backend API (direct): `http://<host-ip>:5003/api/...` (mostly used for debugging).
- **Internal routing:**
    - Frontend → Backend:
        - Browser calls `GET /api/...` on `imsa-race-frontend` (port 80).
        - nginx inside `imsa-race-frontend` proxies `/api/` to `http://race-backend:5000/...`.
        - The Flask app in `imsa-race-backend` handles the request and talks to SQLite.
    - Scrapers → Backend DB:
        - `imsa-timing-scraper` and `imsa-event-scraper` connect directly to `/app/database/imsa.db` (volume/shared path) or use their own SQLite connections inside their containers to write into the same DB file, depending on mount configuration.
- No cross-host networking or overlay networks; everything is local to a single Docker daemon, using bridge networking defaults.[^1][^2]

This summary covers the container roles, folder layout, and how data flows between the race backend, frontend, and scrapers, up to and including the successful import of Daytona lap data but **before** the more complex pit-analysis frontend work.
<span style="display:none">[^10][^11][^12][^13][^14][^15][^4][^5][^6][^7][^8][^9]</span>

<div align="center">⁂</div>

[^1]: https://docs.docker.com/engine/network/drivers/bridge/

[^2]: https://docker-docs.uclv.cu/network/bridge/

[^3]: https://stackoverflow.com/questions/63819835/serving-react-frontend-and-flask-backend-using-nginx-as-a-reverse-proxy

[^4]: https://docs.docker.com/engine/network/

[^5]: https://www.reddit.com/r/docker/comments/1061occ/understanding_bridge_to_bridge_communication/

[^6]: https://bunny.net/academy/computing/what-is-docker-networking/

[^7]: https://stackoverflow.com/questions/29557986/nginx-reverse-proxy-for-flask

[^8]: https://dev.to/caffinecoder54/docker-networking-deep-dive-understanding-bridge-host-and-overlay-networks-1kac

[^9]: https://oneuptime.com/blog/post/2025-12-16-nginx-reverse-proxy-flask-uwsgi/view

[^10]: https://cycle.io/learn/bridge-networks

[^11]: https://stackoverflow.com/questions/58633027/handling-flask-url-for-behind-nginx-reverse-proxy

[^12]: https://dev.to/zaheetdev/understanding-dockers-default-bridge-network-with-diagram-4nno

[^13]: https://www.youtube.com/watch?v=JYQCWDSbIiE

[^14]: https://flask.palletsprojects.com/en/stable/deploying/nginx/

[^15]: https://www.reddit.com/r/docker/comments/1oqd4qv/container_communication_between_bridge_networks/

