import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

export const getEvents = (year = 2026) => api.get(`/events?year=${year}`);
export const getSessions = (eventId) => api.get(`/sessions?event_id=${eventId}`);
export const getLeaderboard = (sessionId, cls) => api.get(`/laps/leaderboard?session_id=${sessionId}${cls ? `&class=${cls}` : ''}`);
export const getGraphData = (sessionId, cls) => api.get(`/laps/graph?session_id=${sessionId}${cls ? `&class=${cls}` : ''}`);
export const getSectorLeaders = (sessionId) => api.get(`/laps/sector-leaders?session_id=${sessionId}`);
export const getManufacturerColors = () => api.get('/cars/colors');

// Pit analysis
export const getPitSummary = (sessionId, cls) => api.get(`/pit/summary?session_id=${sessionId}${cls ? `&class=${cls}` : ''}`);
export const getPitStops = (sessionId, cls, car) => api.get(`/pit/stops?session_id=${sessionId}${cls ? `&class=${cls}` : ''}${car ? `&car_number=${car}` : ''}`);
export const getPitStrategy = (sessionId, carA, carB, lap, gapMs) => api.get(`/pit/strategy?session_id=${sessionId}&car_a=${carA}&car_b=${carB}&current_lap=${lap}&gap_ms=${gapMs}`);
export const getPitStints = (sessionId, cls, car) => api.get(`/pit/stints?session_id=${sessionId}${cls ? `&class=${cls}` : ''}${car ? `&car_number=${car}` : ''}`);
