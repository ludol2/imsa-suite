import React, { useState, useEffect } from 'react';
import { getSessions } from '../api';

const STATUS_COLOR = {
    scheduled: '#555',
    live: '#0c0',
    completed: '#c00',
};

export default function SessionSelector({ eventId, selected, onSelect }) {
    const [sessions, setSessions] = useState([]);

    useEffect(() => {
        if (!eventId) return;
        getSessions(eventId).then(r => setSessions(r.data)).catch(console.error);
    }, [eventId]);

    const styles = {
        label: { color: '#888', fontSize: '0.75rem', marginBottom: '8px', display: 'block' },
        item: (active) => ({
            padding: '8px 10px',
            marginBottom: '4px',
            cursor: 'pointer',
            borderRadius: '4px',
            background: active ? '#2a0000' : 'transparent',
            borderLeft: `3px solid ${active ? '#c00' : 'transparent'}`,
            fontSize: '0.85rem',
            color: active ? '#fff' : '#aaa',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
        }),
        dot: (status) => ({
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: STATUS_COLOR[status] || '#555',
            display: 'inline-block',
        })
    };

    return (
        <div>
            <span style={styles.label}>SESSIONS</span>
            {sessions.length === 0 && (
                <div style={{ color: '#555', fontSize: '0.8rem' }}>No sessions found</div>
            )}
            {sessions.map(sess => (
                <div
                    key={sess.session_id}
                    style={styles.item(selected?.session_id === sess.session_id)}
                    onClick={() => onSelect(sess)}
                >
                    <span>{sess.session_type}</span>
                    <span style={styles.dot(sess.status)} title={sess.status} />
                </div>
            ))}
        </div>
    );
}
