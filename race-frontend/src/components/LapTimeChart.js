import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { getGraphData, getManufacturerColors } from '../api';

const DEFAULT_COLORS = [
    '#c00', '#4af', '#0c0', '#fa0', '#a0f',
    '#0cf', '#f06', '#6f0', '#f80', '#08f'
];

export default function LapTimeChart({ sessionId, activeClass }) {
    const [series, setSeries] = useState([]);
    const [mfrColors, setMfrColors] = useState({});

    useEffect(() => {
        getManufacturerColors()
            .then(r => setMfrColors(r.data))
            .catch(console.error);
    }, []);

    useEffect(() => {
        if (!sessionId) return;
        getGraphData(sessionId, activeClass).then(r => {
            const raw = r.data;

            // Group by car_number
            const bycar = {};
            raw.forEach(lap => {
                const key = lap.car_number;
                if (!bycar[key]) bycar[key] = {
                    car_number: key,
                    driver_name: lap.driver_name,
                    team_name: lap.team_name,
                    manufacturer: lap.manufacturer,
                    laps: []
                };
                bycar[key].laps.push({
                    lap: lap.lap_number,
                    time_s: lap.pit_stop ? null : +(lap.lap_time_ms / 1000).toFixed(3),
                });
            });

            setSeries(Object.values(bycar));
        }).catch(console.error);
    }, [sessionId, activeClass]);

    const styles = {
        title: { color: '#888', fontSize: '0.75rem', marginBottom: '16px' },
        noData: { color: '#555', padding: '20px 0', textAlign: 'center', fontSize: '0.85rem' }
    };

    if (series.length === 0) {
        return (
            <div>
                <div style={styles.title}>LAP TIME CHART — {activeClass}</div>
                <div style={styles.noData}>No lap data for this session yet</div>
            </div>
        );
    }

    // Build unified lap axis
    const maxLap = Math.max(...series.flatMap(s => s.laps.map(l => l.lap)));
    const chartData = Array.from({ length: maxLap }, (_, i) => {
        const obj = { lap: i + 1 };
        series.forEach(s => {
            const lap = s.laps.find(l => l.lap === i + 1);
            obj[`#${s.car_number}`] = lap?.time_s || null;
        });
        return obj;
    });

    return (
        <div>
            <div style={styles.title}>LAP TIME CHART — {activeClass}</div>
            <ResponsiveContainer width="100%" height={320}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 50 }}>
                    <XAxis
                        dataKey="lap"
                        stroke="#444"
                        tick={{ fill: '#666', fontSize: 11 }}
                        label={{ value: 'Lap', position: 'insideBottom', fill: '#555', fontSize: 11 }}
                    />
                    <YAxis
                        stroke="#444"
                        tick={{ fill: '#666', fontSize: 11 }}
                        tickFormatter={v => v ? v.toFixed(1) : ''}
                        label={{ value: 'Lap Time (s)', angle: -90, position: 'insideLeft', fill: '#555', fontSize: 11 }}
                    />
                    <Tooltip
                        contentStyle={{ background: '#1a1a1a', border: '1px solid #333', fontSize: '0.8rem' }}
                        labelStyle={{ color: '#aaa' }}
                        formatter={(v) => v ? `${v}s` : 'pit'}
                    />
                    <Legend
                        wrapperStyle={{ fontSize: '0.75rem', color: '#888' }}
                    />
                    {series.map((s, i) => {
                        const color = mfrColors[s.manufacturer] || DEFAULT_COLORS[i % DEFAULT_COLORS.length];
                        return (
                            <Line
                                key={s.car_number}
                                type="monotone"
                                dataKey={`#${s.car_number}`}
                                stroke={color}
                                dot={false}
                                strokeWidth={1.5}
                                connectNulls={false}
                                name={`#${s.car_number} ${s.driver_name || ''}`}
                            />
                        );
                    })}
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
