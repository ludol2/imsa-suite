const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3001;
const EVENTS_FILE = path.join(__dirname, 'events.json');

app.use(cors());
app.use(bodyParser.json());

// ─── Helpers ────────────────────────────────────────────────────────────────

const loadEvents = () => {
    if (fs.existsSync(EVENTS_FILE)) {
        try {
            return JSON.parse(fs.readFileSync(EVENTS_FILE, 'utf8'));
        } catch (e) {
            console.error('Error reading events.json:', e.message);
            return [];
        }
    }
    return [];
};

const saveEvents = (events) => {
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(events, null, 2));
};

// ─── Routes ─────────────────────────────────────────────────────────────────

// GET /api/events
// Returns all events, sorted by date ascending
// Optional query: ?type=session|custom&source=imsa|manual
app.get('/api/events', (req, res) => {
    let events = loadEvents();

    if (req.query.type) {
        events = events.filter(e => e.type === req.query.type);
    }
    if (req.query.source) {
        events = events.filter(e => e.source === req.query.source);
    }

    events.sort((a, b) => new Date(a.date) - new Date(b.date));
    res.json(events);
});

// GET /api/events/next
// Returns only upcoming events (from now forward), sorted ascending
// Useful for the countdown timer page to just display what's next
app.get('/api/events/next', (req, res) => {
    const now = new Date();
    const events = loadEvents()
        .filter(e => new Date(e.date) > now)
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json(events);
});

// GET /api/events/:id
app.get('/api/events/:id', (req, res) => {
    const events = loadEvents();
    const event = events.find(e => e.id === req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found' });
    res.json(event);
});

// POST /api/events
// Body shape:
// {
//   "title":       "GTD Practice 1",          ← required
//   "subtitle":    "Sebring International",   ← optional
//   "date":        "2026-03-19T10:00:00Z",    ← required (ISO 8601 UTC)
//   "type":        "session" | "custom",      ← required
//   "source":      "imsa" | "manual",         ← required
//   "description": "Optional notes"           ← optional
// }
app.post('/api/events', (req, res) => {
    const { title, date, type, source } = req.body;

    if (!title || !date || !type || !source) {
        return res.status(400).json({
            error: 'title, date, type, and source are required'
        });
    }

    const events = loadEvents();
    const newEvent = {
        id: Date.now().toString(),
        title,
        subtitle:     req.body.subtitle     || '',
        date,
        type,        // "session" | "custom"
        source,      // "imsa" | "manual"
        description: req.body.description   || '',
        createdAt:   new Date().toISOString()
    };

    events.push(newEvent);
    saveEvents(events);
    res.status(201).json(newEvent);
});

// PUT /api/events/:id
app.put('/api/events/:id', (req, res) => {
    const events = loadEvents();
    const index = events.findIndex(e => e.id === req.params.id);
    if (index === -1) return res.status(404).json({ error: 'Event not found' });

    events[index] = { ...events[index], ...req.body };
    saveEvents(events);
    res.json(events[index]);
});

// DELETE /api/events/:id
app.delete('/api/events/:id', (req, res) => {
    const events = loadEvents();
    const filtered = events.filter(e => e.id !== req.params.id);
    saveEvents(filtered);
    res.json({ message: 'Event deleted' });
});

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`);
});