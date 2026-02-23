import React, { useState } from 'react';
import useEvents from './hooks/useEvents';
import TimerCard from './components/TimerCard';
import AddTimerForm from './components/AddTimerForm';
import './App.css';

export default function App() {
    const { events, loading, error, reload } = useEvents();
    const [showForm, setShowForm] = useState(false);

    return (
        <div className="app">
            <header className="app-header">
                <div className="header-left">
                    <span className="header-logo">DXDT</span>
                    <span className="header-title">Race Timers</span>
                </div>
                <button
                    className="btn-add"
                    onClick={() => setShowForm((v) => !v)}
                >
                    {showForm ? '✕ Cancel' : '＋ Add Timer'}
                </button>
            </header>

            {showForm && (
                <AddTimerForm
                    onCreated={() => {
                        reload();
                        setShowForm(false);
                    }}
                />
            )}

            <main className="app-main">
                {loading && <div className="state-msg">Loading timers…</div>}
                {error && <div className="state-msg error">Could not reach backend.</div>}

                {!loading && !error && events.length === 0 && (
                    <div className="state-msg">No upcoming events. Add one above.</div>
                )}

                <div className="card-grid">
                    {events.map((ev) => (
                        <TimerCard key={ev.id} event={ev} onDeleted={reload} />
                    ))}
                </div>
            </main>
        </div>
    );
}
