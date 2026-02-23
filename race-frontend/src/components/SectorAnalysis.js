import React, { useState, useEffect } from 'react';
import { getSectorLeaders } from '../api';

export default function SectorAnalysis({ sessionId }) {
    const [data, setData] = useState({});

    useEffect(() => {
        if (!sessionId) return;
        getSectorLeaders(sessionId).then(r => setData(r.data)).catch(console.error);
    }, [sessionId]);

    const styles = {
        title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px' },
        grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
        cls: { fontSize: '0.75rem', color: '#c00', marginBottom: '8px', fontWeight: 'bold' },
        sector: {
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '6px 0', borderBottom: '1px solid #222'
        },
        sLabel: { color: '#555', fontSize: '0.78rem', width: '30px' },
        sTime: { color: '#4af', fontFamily: 'monospace', fontSize: '0.85rem' },
        sDriver: { color: '#aaa', fontSize: '0.78rem', flex: 1, textAlign: 'center' },
        sNo: { color: '#fff', fontWeight: 'bold', fontSize: '0.82rem' },
        noData: { color: '#555', padding: '20px 0', textAlign: 'center', fontSize: '0.85rem' }
    };

    const classes = Object.keys(data);

    if (classes.length === 0) {
        return (
            <div>
                <div style={styles.title}>SECTOR ANALYSIS</div>
                <div style={styles.noData}>No sector data for this session yet</div>
            </div>
        );
    }

    return (
        <div>
            <div style={styles.title}>SECTOR BEST TIMES</div>
            <div style={styles.grid}>
                {classes.map(cls => (
                    <div key={cls}>
                        <div style={styles.cls}>{cls}</div>
                        {['S1', 'S2', 'S3'].map(s => {
                            const d = data[cls]?.[s];
                            if (!d) return null;
                            return (
                                <div key={s} style={styles.sector}>
                                    <span style={styles.sLabel}>{s}</span>
                                    <span style={styles.sTime}>{d.time_fmt}</span>
                                    <span style={styles.sDriver}>{d.driver_name || '--'}</span>
                                    <span style={styles.sNo}>#{d.car_number}</span>
                                </div>
                            );
                        })}
                    </div>
                ))}
            </div>
        </div>
    );
}
