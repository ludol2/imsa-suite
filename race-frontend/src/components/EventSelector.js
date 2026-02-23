import React from 'react';

export default function EventSelector({ events, selected, onSelect }) {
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
        }),
        track: { fontSize: '0.75rem', color: '#555', marginTop: '2px' }
    };

    return (
        <div>
            <span style={styles.label}>2026 EVENTS</span>
            {events.length === 0 && (
                <div style={{ color: '#555', fontSize: '0.8rem' }}>No events found</div>
            )}
            {events.map(ev => (
                <div
                    key={ev.event_id}
                    style={styles.item(selected?.event_id === ev.event_id)}
                    onClick={() => onSelect(ev)}
                >
                    <div>{ev.event_name}</div>
                    <div style={styles.track}>{ev.track_name}</div>
                </div>
            ))}
        </div>
    );
}
