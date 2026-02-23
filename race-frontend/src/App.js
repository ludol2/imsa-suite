import React, { useState, useEffect } from 'react';
import { getEvents } from './api';
import EventSelector from './components/EventSelector';
import SessionSelector from './components/SessionSelector';
import Leaderboard from './components/Leaderboard';
import LapTimeChart from './components/LapTimeChart';
import SectorAnalysis from './components/SectorAnalysis';
import PitAnalysis from './components/PitAnalysis';

const CLASSES = ['GTD', 'GTD Pro'];
const TOP_TABS = ['Overview', 'Pit Analysis'];

export default function App() {
    const [events, setEvents] = useState([]);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [selectedSess, setSelectedSess] = useState(null);
    const [activeClass, setActiveClass] = useState('GTD');
    const [colors, setColors] = useState({});
    const [topTab, setTopTab] = useState(0);

    useEffect(() => {
        getEvents(2026).then(r => setEvents(r.data)).catch(console.error);
    }, []);

    const s = {
        app: { background: '#0f0f0f', minHeight: '100vh', color: '#e0e0e0', fontFamily: 'monospace', padding: '20px' },
        header: { borderBottom: '2px solid #c00', paddingBottom: '12px', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
        title: { fontSize: '1.5rem', fontWeight: 'bold', color: '#fff', margin: 0 },
        subtitle: { color: '#888', fontSize: '0.85rem', margin: 0 },
        topTabs: { display: 'flex', gap: '6px' },
        topTab: (active) => ({
            padding: '7px 20px',
            border: `1px solid ${active ? '#c00' : '#333'}`,
            background: active ? '#c00' : 'transparent',
            color: active ? '#fff' : '#888',
            cursor: 'pointer',
            borderRadius: '4px',
            fontFamily: 'monospace',
            fontSize: '0.85rem',
        }),
        classTabs: { display: 'flex', gap: '8px', marginBottom: '20px' },
        classTab: (active) => ({
            padding: '6px 18px',
            border: `1px solid ${active ? '#c00' : '#333'}`,
            background: active ? '#c00' : 'transparent',
            color: active ? '#fff' : '#888',
            cursor: 'pointer',
            borderRadius: '3px',
            fontFamily: 'monospace',
            fontSize: '0.85rem',
        }),
        grid: { display: 'grid', gridTemplateColumns: '280px 1fr', gap: '20px' },
        panel: { background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '16px' },
        noData: { color: '#555', textAlign: 'center', padding: '60px 20px', fontSize: '0.9rem' },
    };

    return (
        <div style={s.app}>
            <div style={s.header}>
                <div>
                    <p style={s.title}>IMSA GTD Weekend Report</p>
                    <p style={s.subtitle}>
                        {selectedEvent
                            ? `${selectedEvent.event_name} — ${selectedEvent.track_name}`
                            : 'Select an event to begin'}
                    </p>
                </div>
                <div style={s.topTabs}>
                    {TOP_TABS.map((t, i) => (
                        <button key={t} style={s.topTab(topTab === i)} onClick={() => setTopTab(i)}>{t}</button>
                    ))}
                </div>
            </div>

            <div style={s.grid}>
                {/* Left panel */}
                <div>
                    <div style={s.panel}>
                        <EventSelector
                            events={events}
                            selected={selectedEvent}
                            onSelect={(ev) => { setSelectedEvent(ev); setSelectedSess(null); }}
                        />
                    </div>
                    {selectedEvent && (
                        <div style={{ ...s.panel, marginTop: '12px' }}>
                            <SessionSelector
                                eventId={selectedEvent.event_id}
                                selected={selectedSess}
                                onSelect={setSelectedSess}
                            />
                        </div>
                    )}
                </div>

                {/* Right panel */}
                <div>
                    {!selectedSess ? (
                        <div style={s.noData}>Select an event and session to view data</div>
                    ) : topTab === 0 ? (
                        <>
                            <div style={s.classTabs}>
                                {CLASSES.map(cls => (
                                    <button key={cls} style={s.classTab(activeClass === cls)} onClick={() => setActiveClass(cls)}>{cls}</button>
                                ))}
                            </div>
                            <div style={{ ...s.panel, marginBottom: '16px' }}>
                                <Leaderboard sessionId={selectedSess.session_id} activeClass={activeClass} />
                            </div>
                            <div style={{ ...s.panel, marginBottom: '16px' }}>
                                <LapTimeChart sessionId={selectedSess.session_id} activeClass={activeClass} colors={colors} setColors={setColors} />
                            </div>
                            <div style={s.panel}>
                                <SectorAnalysis sessionId={selectedSess.session_id} />
                            </div>
                        </>
                    ) : (
                        <>
                            <div style={s.classTabs}>
                                {CLASSES.map(cls => (
                                    <button key={cls} style={s.classTab(activeClass === cls)} onClick={() => setActiveClass(cls)}>{cls}</button>
                                ))}
                            </div>
                            <div style={s.panel}>
                                <PitAnalysis sessionId={selectedSess.session_id} activeClass={activeClass} />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
