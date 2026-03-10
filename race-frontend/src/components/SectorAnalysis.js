import React, { useState, useEffect } from 'react';
import { getLeaderboard, getSectorLeaders } from '../api';

const fmtMs = (ms) => {
    if (!ms || ms <= 0) return '--';
    const total = ms / 1000;
    if (total < 60) return total.toFixed(3);
    const m = Math.floor(total / 60);
    const s = (total % 60).toFixed(3).padStart(6, '0');
    return `${m}:${s}`;
};

export default function SectorAnalysis({ sessionId, activeClass, highlightCar }) {
    const [leaderboard, setLeaderboard] = useState([]);
    const [, setSectorData] = useState({});

    useEffect(() => {
        if (!sessionId) return;
        const cls = activeClass === 'All GT' ? null : activeClass;
        getLeaderboard(sessionId, cls)
            .then(r => setLeaderboard(r.data))
            .catch(console.error);
        getSectorLeaders(sessionId)
            .then(r => setSectorData(r.data))
            .catch(console.error);
    }, [sessionId, activeClass]);


    const s = {
        title: { color: '#888', fontSize: '0.75rem', marginBottom: '8px' },
        noData: { color: '#555', padding: '20px 0', textAlign: 'center', fontSize: '0.85rem' },
        table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' },
        th: {
            color: '#555', padding: '3px 6px',
            borderBottom: '1px solid #2a2a2a',
            fontWeight: 'normal', background: '#111',
            whiteSpace: 'nowrap',
        },
        thDiv: {
            borderBottom: '2px solid #c00',
            paddingBottom: '3px',
        },
        carCell: {
            padding: '2px 4px 2px 6px',
            borderBottom: '1px solid #1a1a1a',
            fontFamily: 'monospace', color: '#fff',
            fontWeight: 'bold', whiteSpace: 'nowrap',
            textAlign: 'right',
        },
        timeCell: {
            padding: '2px 6px 2px 2px',
            borderBottom: '1px solid #1a1a1a',
            fontFamily: 'monospace', color: '#aaa',
            whiteSpace: 'nowrap',
        },
        hlCar: { color: '#c00' },
        hlTime: { color: '#c00' },
        divider: { borderLeft: '1px solid #2a2a2a' },
    };

    // build each column sorted independently
    const lapCol = [...leaderboard]
        .filter(r => r.best_lap_ms > 0)
        .sort((a, b) => a.best_lap_ms - b.best_lap_ms)
        .map(r => ({ car: r.car_number, ms: r.best_lap_ms }));

    const theoCol = [...leaderboard]
        .map(r => {
            const theo = (r.best_s1_ms || 0) + (r.best_s2_ms || 0) + (r.best_s3_ms || 0);
            return { car: r.car_number, ms: theo };
        })
        .filter(r => r.ms > 0)
        .sort((a, b) => a.ms - b.ms);

    const s1Col = [...leaderboard]
        .filter(r => r.best_s1_ms > 0)
        .sort((a, b) => a.best_s1_ms - b.best_s1_ms)
        .map(r => ({ car: r.car_number, ms: r.best_s1_ms }));

    const s2Col = [...leaderboard]
        .filter(r => r.best_s2_ms > 0)
        .sort((a, b) => a.best_s2_ms - b.best_s2_ms)
        .map(r => ({ car: r.car_number, ms: r.best_s2_ms }));

    const s3Col = [...leaderboard]
        .filter(r => r.best_s3_ms > 0)
        .sort((a, b) => a.best_s3_ms - b.best_s3_ms)
        .map(r => ({ car: r.car_number, ms: r.best_s3_ms }));

    const maxRows = Math.max(
        lapCol.length, theoCol.length,
        s1Col.length, s2Col.length, s3Col.length
    );

    if (maxRows === 0) {
        return (
            <div>
                <div style={s.title}>SECTOR SCOREBOARD � {activeClass}</div>
                <div style={s.noData}>No sector data for this session</div>
            </div>
        );
    }

    const renderCell = (entry, idx, isFirst) => {
        const divStyle = isFirst ? {} : s.divider;
        if (!entry) {
            return (
                <>
                    <td style={{ ...s.carCell, ...divStyle }}>--</td>
                    <td style={s.timeCell}></td>
                </>
            );
        }
        const isHl = highlightCar && String(entry.car) === String(highlightCar);
        return (
            <>
                <td style={{ ...s.carCell, ...divStyle, ...(isHl ? s.hlCar : {}) }}>
                    #{entry.car}
                </td>
                <td style={{ ...s.timeCell, ...(isHl ? s.hlTime : {}) }}>
                    {fmtMs(entry.ms)}
                </td>
            </>
        );
    };


    const cols = [
        { label: 'Lap Time', data: lapCol },
        { label: 'Theoretical', data: theoCol },
        { label: 'S1', data: s1Col },
        { label: 'S2', data: s2Col },
        { label: 'S3', data: s3Col },
    ];

    return (
        <div>
            <div style={s.title}>SECTOR SCOREBOARD� {activeClass}</div>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={s.table}>
                <thead>
                    <tr>
                        {cols.map((col, ci) => (
                            <th
                                key={col.label}
                                colSpan={2}
                                style={{ ...s.th, ...(ci > 0 ? s.divider : {}) }}
                            >
                                <div style={s.thDiv}>{col.label}</div>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: maxRows }).map((_, i) => (
                        <tr key={i}>
                            {cols.map((col, ci) => (
                                <React.Fragment key={col.label}>
                                    {renderCell(col.data[i], i, ci === 0)}
                                </React.Fragment>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            </div>
        </div>
    );
}
