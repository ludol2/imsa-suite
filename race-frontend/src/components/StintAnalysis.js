import React, { useState, useEffect } from 'react';
import { getPitStints, getPitSummary } from '../api';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';

const COLORS = ['#c00', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#06b6d4', '#ec4899'];

const s = {
    title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' },
    filter: { display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' },
    select: { background: '#111', border: '1px solid #333', color: '#fff', padding: '6px 10px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.82rem' },
    btn: { background: '#c00', color: '#fff', border: 'none', padding: '7px 16px', borderRadius: '4px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.82rem' },
    lbl: { color: '#555', fontSize: '0.72rem' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem', marginTop: '20px' },
    th: { color: '#555', textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #222', fontSize: '0.7rem', textTransform: 'uppercase' },
    td: { padding: '7px 8px', borderBottom: '1px solid #1a1a1a', color: '#ccc' },
};

export default function StintAnalysis({ sessionId, activeClass }) {
    const [cars, setCars] = useState([]);
    const [selCar, setSelCar] = useState('');
    const [stints, setStints] = useState([]);
    const [chartData, setChartData] = useState([]);

    useEffect(() => {
        if (!sessionId) return;
        getPitSummary(sessionId, activeClass)
            .then(r => setCars(r.data.filter(d => d.avg_pit_sec < 300)))
            .catch(console.error);
    }, [sessionId, activeClass]);

    async function load() {
        try {
            const r = await getPitStints(sessionId, activeClass, selCar || null);
            const data = r.data;
            setStints(data);
            if (selCar && data.length > 0) buildChart(data[0]);
            else setChartData([]);
        } catch (e) {
            console.error(e);
        }
    }

    function buildChart(carData) {
        const maxLen = Math.max(...carData.stints.map(s => s.lap_count));
        const rows = [];
        for (let i = 0; i < maxLen; i++) {
            const row = { lap: i + 1 };
            carData.stints.forEach(st => {
                if (st.lap_times_ms[i]) row[`Stint ${st.stint_number}`] = +(st.lap_times_ms[i] / 1000).toFixed(3);
            });
            rows.push(row);
        }
        setChartData(rows);
    }

    const stintKeys = stints[0]?.stints.map(s => `Stint ${s.stint_number}`) || [];

    return (
        <div>
            <div style={s.title}>Stint Analysis</div>
            <div style={s.filter}>
                <span style={s.lbl}>Car</span>
                <select style={s.select} value={selCar} onChange={e => setSelCar(e.target.value)}>
                    <option value="">All cars</option>
                    {cars.map(c => <option key={c.car_number} value={c.car_number}>#{c.car_number} {c.team_name}</option>)}
                </select>
                <button style={s.btn} onClick={load}>Load</button>
            </div>

            {chartData.length > 0 && (
                <div style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '16px', marginBottom: '20px' }}>
                    <div style={{ ...s.lbl, marginBottom: '10px' }}>Lap Time by Stint —� #{selCar}</div>
                    <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={chartData}>
                            <XAxis dataKey="lap" tick={{ fill: '#555', fontSize: 11 }} label={{ value: 'Lap in Stint', fill: '#555', fontSize: 11, position: 'insideBottom', offset: -2 }} />
                            <YAxis tick={{ fill: '#555', fontSize: 11 }} unit="s" domain={['auto', 'auto']} />
                            <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #333', color: '#eee', fontSize: 12 }} />
                            <Legend wrapperStyle={{ fontSize: 12, color: '#888' }} />
                            {stintKeys.map((key, i) => (
                                <Line key={key} type="monotone" dataKey={key} stroke={COLORS[i % COLORS.length]}
                                    dot={false} strokeWidth={2} connectNulls={false} />
                            ))}
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            )}

            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={s.table}>
                <thead>
                    <tr>
                        {['Car', 'Team', 'Class', 'Stint', 'Driver', 'Laps', 'Start', 'End', 'Best Lap', 'Avg Lap', 'Degradation'].map(h => (
                            <th key={h} style={s.th}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {stints.flatMap(car =>
                        car.stints.map((st, i) => {
                            const deg = st.degradation_ms_per_lap;
                            return (
                                <tr key={`${car.car_number}-${i}`}>
                                    <td style={{ ...s.td, color: '#fff', fontWeight: 'bold' }}>#{car.car_number}</td>
                                    <td style={s.td}>{car.team_name}</td>
                                    <td style={{ ...s.td, color: car.class === 'GTD Pro' ? '#a855f7' : '#3b82f6', fontSize: '0.72rem', fontWeight: 'bold' }}>{car.class}</td>
                                    <td style={s.td}>{st.stint_number}</td>
                                    <td style={s.td}>{st.driver_name}</td>
                                    <td style={s.td}>{st.lap_count}</td>
                                    <td style={s.td}>{st.start_lap}</td>
                                    <td style={s.td}>{st.end_lap}</td>
                                    <td style={{ ...s.td, fontFamily: 'monospace' }}>{st.best_lap_time}</td>
                                    <td style={{ ...s.td, fontFamily: 'monospace' }}>{(st.avg_lap_ms / 1000).toFixed(3)}s</td>
                                    <td style={{ ...s.td, color: deg > 0 ? '#ef4444' : '#22c55e' }}>
                                        {deg > 0 ? '+' : ''}{deg.toFixed(0)}ms/lap
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
            </div>
        </div>
    );
}
