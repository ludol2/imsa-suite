import React, { useState, useEffect } from 'react';
import { getLeaderboard } from '../api';

export default function Leaderboard({ sessionId, activeClass, highlightCar }) {
    const [rows, setRows] = useState([]);

    useEffect(() => {
        if (!sessionId) return;
        // pass null when All GT so backend returns everything
        const cls = activeClass === 'All GT' ? null : activeClass;
        getLeaderboard(sessionId, cls)
            .then(r => setRows(r.data))
            .catch(console.error);
    }, [sessionId, activeClass]);

    const styles = {
        title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px' },
        table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' },
        th: { color: '#555', textAlign: 'left', padding: '4px 8px', borderBottom: '1px solid #222', fontWeight: 'normal' },
        td: { padding: '6px 8px', borderBottom: '1px solid #1a1a1a' },
        pos: { color: '#888', width: '30px' },
        time: { color: '#4af', fontFamily: 'monospace' },
        gap: { color: '#888', fontFamily: 'monospace' },
        no: { color: '#fff', fontWeight: 'bold' },
        cls: { color: '#666', fontSize: '0.72rem' },
        noData: { color: '#555', padding: '20px 0', textAlign: 'center', fontSize: '0.85rem' },
        hlRow: { background: '#1a0000', borderLeft: '3px solid #c00' },
        hlNo: { color: '#c00', fontWeight: 'bold' },
    };

    if (rows.length === 0) {
        return (
            <div>
                <div style={styles.title}>LEADERBOARD � {activeClass}</div>
                <div style={styles.noData}>No lap data for this session yet</div>
            </div>
        );
    }

    const bestMs = rows[0]?.best_lap_ms || 0;
    const showClass = activeClass === 'All GT';

    return (
        <div>
            <div style={styles.title}>LEADERBOARD� {activeClass}</div>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={styles.table}>
                <thead>
                    <tr>
                        {['POS', 'NO', showClass ? 'CLASS' : null, 'DRIVER', 'TEAM', 'LAPS', 'BEST LAP', 'GAP', 'S1', 'S2', 'S3']
                            .filter(Boolean)
                            .map(h => <th key={h} style={styles.th}>{h}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => {
                        const isHl = highlightCar && String(row.car_number) === String(highlightCar);
                        const gapMs = row.best_lap_ms - bestMs;
                        const gapStr = gapMs === 0 ? '--' : `+${(gapMs / 1000).toFixed(3)}`;
                        return (
                            <tr key={row.car_number} style={isHl ? styles.hlRow : {}}>
                                <td style={{ ...styles.td, ...styles.pos }}>{row.position}</td>
                                <td style={{ ...styles.td, ...(isHl ? styles.hlNo : styles.no) }}>#{row.car_number}</td>
                                {showClass && <td style={{ ...styles.td, ...styles.cls }}>{row.class}</td>}
                                <td style={styles.td}>{row.driver_name || '--'}</td>
                                <td style={{ ...styles.td, color: '#888' }}>{row.team_name || '--'}</td>
                                <td style={{ ...styles.td, color: '#888' }}>{row.total_laps}</td>
                                <td style={{ ...styles.td, ...styles.time }}>{row.best_lap_time}</td>
                                <td style={{ ...styles.td, ...styles.gap }}>{gapStr}</td>
                                <td style={{ ...styles.td, ...styles.time }}>{row.best_s1_time || '--'}</td>
                                <td style={{ ...styles.td, ...styles.time }}>{row.best_s2_time || '--'}</td>
                                <td style={{ ...styles.td, ...styles.time }}>{row.best_s3_time || '--'}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            </div>
        </div>
    );
}
