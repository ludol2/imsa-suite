import React, { useState, useEffect } from 'react';
import { getPitStops } from '../api';

const s = {
    title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' },
    filter: { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '14px' },
    input: { background: '#111', border: '1px solid #333', color: '#fff', padding: '5px 10px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.82rem', width: '100px' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' },
    th: { color: '#555', textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #222', fontSize: '0.7rem', textTransform: 'uppercase' },
    td: { padding: '7px 8px', borderBottom: '1px solid #1a1a1a', color: '#ccc' },
    pos: { color: '#22c55e' },
    neg: { color: '#ef4444' },
    lbl: { color: '#555', fontSize: '0.72rem' },
};

function Delta({ v }) {
    if (v === null || v === undefined) return <span style={s.lbl}>—</span>;
    const sign = v >= 0 ? '+' : '';
    return <span style={v > 0 ? s.neg : v < 0 ? s.pos : s.lbl}>{sign}{v.toFixed(3)}s</span>;
}

export default function PitStopDetail({ sessionId, activeClass }) {
    const [data, setData] = useState([]);
    const [carFilter, setCarFilter] = useState('');

    useEffect(() => {
        if (!sessionId) return;
        getPitStops(sessionId, activeClass)
            .then(r => setData(r.data))
            .catch(console.error);
    }, [sessionId, activeClass]);

    const rows = carFilter ? data.filter(r => String(r.car_number) === carFilter) : data;

    return (
        <div>
            <div style={s.title}>Per-Stop Detail</div>
            <div style={s.filter}>
                <span style={s.lbl}>Filter car #</span>
                <input style={s.input} type="number" placeholder="All" value={carFilter}
                    onChange={e => setCarFilter(e.target.value)} />
                {carFilter && <button onClick={() => setCarFilter('')} style={{ ...s.input, width: 'auto', cursor: 'pointer', color: '#c00' }}>Clear</button>}
                <span style={s.lbl}>{rows.length} stops</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
                <table style={s.table}>
                    <thead>
                        <tr>
                            {['Car', 'Team', 'Class', 'Driver', 'In Lap', 'In Time', 'In Δ', 'Pit Time', 'Out Lap', 'Out Time', 'Out Δ', 'Total Loss'].map(h => (
                                <th key={h} style={s.th}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={i}>
                                <td style={{ ...s.td, color: '#fff', fontWeight: 'bold' }}>#{r.car_number}</td>
                                <td style={s.td}>{r.team_name}</td>
                                <td style={{ ...s.td, color: r.class === 'GTD Pro' ? '#a855f7' : '#3b82f6', fontSize: '0.72rem', fontWeight: 'bold' }}>{r.class}</td>
                                <td style={s.td}>{r.driver_name}</td>
                                <td style={s.td}>{r.in_lap_number}</td>
                                <td style={{ ...s.td, fontFamily: 'monospace' }}>{r.in_lap_time || '—'}</td>
                                <td style={s.td}><Delta v={r.in_lap_delta_sec} /></td>
                                <td style={{ ...s.td, color: '#fff', fontWeight: 'bold', fontFamily: 'monospace' }}>{r.pit_time_sec ? `${r.pit_time_sec.toFixed(3)}s` : '—'}</td>
                                <td style={s.td}>{r.out_lap_number}</td>
                                <td style={{ ...s.td, fontFamily: 'monospace' }}>{r.out_lap_time || '—'}</td>
                                <td style={s.td}><Delta v={r.out_lap_delta_sec} /></td>
                                <td style={{ ...s.td, color: '#fff', fontWeight: 'bold' }}><Delta v={r.total_time_loss_sec} /></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
