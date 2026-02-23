import React, { useState, useEffect } from 'react';
import './TimerCard.css';

const API = '';


function diffToParts(ms) {
    const total = Math.max(ms, 0);
    const s = Math.floor(total / 1000);
    return {
        days: Math.floor(s / 86400),
        hours: Math.floor((s % 86400) / 3600),
        minutes: Math.floor((s % 3600) / 60),
        seconds: s % 60,
    };
}

function pad(n) { return String(n).padStart(2, '0'); }

export default function TimerCard({ event, onDeleted }) {
    const [now, setNow] = useState(new Date());

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);

    const target = new Date(event.date);
    const diffMs = target - now;
    const { days, hours, minutes, seconds } = diffToParts(diffMs);

    const isLive = diffMs <= 0 && diffMs > -3_600_000; // within 1h past start
    const isDone = diffMs <= -3_600_000;
    const status = isDone ? 'done' : isLive ? 'live' : 'upcoming';

    const handleDelete = async () => {
        if (!window.confirm(`Delete "${event.title}"?`)) return;
        await fetch(`${API}/api/events/${event.id}`, { method: 'DELETE' });
        onDeleted();
    };

    return (
        <div className={`timer-card type-${event.type} status-${status}`}>

            <div className="card-top">
                <div className="card-badges">
                    <span className={`badge type-badge-${event.type}`}>
                        {event.type === 'session' ? '🏁 Session' : '📌 Custom'}
                    </span>
                    <span className={`badge status-badge-${status}`}>
                        {status.toUpperCase()}
                    </span>
                </div>
                <button className="btn-delete" onClick={handleDelete} title="Delete">✕</button>
            </div>

            <div className="card-title">{event.title}</div>
            {event.subtitle && (
                <div className="card-subtitle">{event.subtitle}</div>
            )}

            <div className="card-datetime">
                {target.toLocaleString(undefined, {
                    weekday: 'short', month: 'short', day: 'numeric',
                    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
                })}
            </div>

            {isDone ? (
                <div className="countdown-done">Session completed</div>
            ) : (
                <div className="countdown">
                    <div className="time-block">
                        <span className="time-val">{pad(days)}</span>
                        <span className="time-lbl">DAYS</span>
                    </div>
                    <span className="time-sep">:</span>
                    <div className="time-block">
                        <span className="time-val">{pad(hours)}</span>
                        <span className="time-lbl">HRS</span>
                    </div>
                    <span className="time-sep">:</span>
                    <div className="time-block">
                        <span className="time-val">{pad(minutes)}</span>
                        <span className="time-lbl">MIN</span>
                    </div>
                    <span className="time-sep">:</span>
                    <div className="time-block">
                        <span className="time-val seconds">{pad(seconds)}</span>
                        <span className="time-lbl">SEC</span>
                    </div>
                </div>
            )}

            {event.description && (
                <div className="card-desc">{event.description}</div>
            )}
        </div>
    );
}
