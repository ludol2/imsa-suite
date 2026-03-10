import React, { useState, useEffect } from 'react';
import useIsMobile from '../hooks/useIsMobile';
import { getPitSummary, getPitStrategy } from '../api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

const s = {
    title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' },
    grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' },
    panel: { background: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '16px' },
    pTitle: { color: '#ccc', fontSize: '0.82rem', fontWeight: 'bold', marginBottom: '14px' },
    row: { display: 'flex', flexDirection: 'column', gap: '3px', marginBottom: '12px' },
    lbl: { color: '#555', fontSize: '0.72rem' },
    select: { background: '#0f0f0f', border: '1px solid #333', color: '#fff', padding: '6px 10px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.82rem', width: '100%' },
    input: { background: '#0f0f0f', border: '1px solid #333', color: '#fff', padding: '6px 10px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '0.82rem', width: '120px' },
    btn: { background: '#c00', color: '#fff', border: 'none', padding: '8px 20px', borderRadius: '4px', cursor: 'pointer', fontFamily: 'monospace', fontSize: '0.82rem' },
    stats: { fontSize: '0.78rem', color: '#666', lineHeight: '1.8', marginTop: '14px' },
    scenRow: (win) => ({ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '4px', marginBottom: '6px', background: win ? 'rgba(34,197,94,0.05)' : 'rgba(239,68,68,0.05)', border: `1px solid ${win ? '#166534' : '#7f1d1d'}` }),
    scenDesc: { fontSize: '0.78rem', color: '#888' },
    scenGap: (win) => ({ fontSize: '1rem', fontWeight: 'bold', color: win ? '#22c55e' : '#ef4444' }),
};

export default function StrategyTool({ sessionId, activeClass }) {
    const [cars, setCars] = useState([]);
    const isMobile = useIsMobile();
    const [carA, setCarA] = useState('');
    const [carB, setCarB] = useState('');
    const [lap, setLap] = useState(200);
    const [gap, setGap] = useState(5);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!sessionId) return;
        getPitSummary(sessionId, activeClass)
            .then(r => setCars(r.data.filter(d => d.avg_pit_sec < 300)))
            .catch(console.error);
    }, [sessionId, activeClass]);

    async function calculate() {
        if (!carA || !carB || carA === carB) return;
        setLoading(true);
        try {
            const r = await getPitStrategy(sessionId, carA, carB, lap, Math.round(gap * 1000));
            setResult(r.data);
        } catch (e) { console.error(e); }
        setLoading(false);
    }

    const carOpts = cars.map(c => (
        <option key={c.car_number} value={c.car_number}>#{c.car_number} {c.team_name}</option>
    ));

    const chartData = result?.scenarios.map(s => ({
        name: `+${s.extra_laps_b}L`,
        gap: +s.projected_gap_sec.toFixed(3),
    })) || [];

    return (
        <div>
            <div style={s.title}>Undercut / Overcut Calculator</div>
            <div style={{ ...s.grid, gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr' }}>
                <div style={s.panel}>
                    <div style={s.pTitle}>Inputs</div>
                    <div style={s.row}>
                        <span style={s.lbl}>Car A — pits first</span>
                        <select style={s.select} value={carA} onChange={e => setCarA(e.target.value)}>
                            <option value="">Select car...</option>{carOpts}
                        </select>
                    </div>
                    <div style={s.row}>
                        <span style={s.lbl}>Car B — pits later</span>
                        <select style={s.select} value={carB} onChange={e => setCarB(e.target.value)}>
                            <option value="">Select car...</option>{carOpts}
                        </select>
                    </div>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <div style={s.row}>
                            <span style={s.lbl}>Current lap</span>
                            <input style={s.input} type="number" value={lap} onChange={e => setLap(e.target.value)} />
                        </div>
                        <div style={s.row}>
                            <span style={s.lbl}>A leads B by (sec)</span>
                            <input style={s.input} type="number" step="0.1" value={gap} onChange={e => setGap(e.target.value)} />
                        </div>
                    </div>
                    <button style={s.btn} onClick={calculate} disabled={loading}>
                        {loading ? 'Calculating...' : 'Calculate'}
                    </button>
                    {result && (
                        <div style={s.stats}>
                            <span style={{ color: '#ccc' }}>Car A #{result.car_a.number}</span><br />
                            Avg pit: {(result.car_a.avg_pit_ms / 1000).toFixed(2)}s · Out Δ: {(result.car_a.avg_out_delta_ms / 1000).toFixed(2)}s · Median: {(result.car_a.median_lap_ms / 1000).toFixed(3)}s<br /><br />
                            <span style={{ color: '#ccc' }}>Car B #{result.car_b.number}</span><br />
                            Avg pit: {(result.car_b.avg_pit_ms / 1000).toFixed(2)}s · Out Δ: {(result.car_b.avg_out_delta_ms / 1000).toFixed(2)}s · Median: {(result.car_b.median_lap_ms / 1000).toFixed(3)}s
                        </div>
                    )}
                </div>

                <div style={s.panel}>
                    <div style={s.pTitle}>Projected Gap After Both Pit</div>
                    {!result ? (
                        <div style={{ color: '#555', padding: '40px 0', textAlign: 'center', fontSize: '0.85rem' }}>Select cars and calculate</div>
                    ) : (
                        result.scenarios.map((sc, i) => (
                            <div key={i} style={s.scenRow(sc.a_leads)}>
                                <div>
                                    <div style={{ fontSize: '0.82rem', fontWeight: 'bold', color: sc.a_leads ? '#22c55e' : '#ef4444' }}>
                                        {sc.a_leads ? '✓' : '✗'} {sc.description}
                                    </div>
                                    <div style={s.scenDesc}>A loses {(sc.a_time_loss_ms / 1000).toFixed(1)}s · B loses {(sc.b_time_loss_ms / 1000).toFixed(1)}s</div>
                                </div>
                                <div style={s.scenGap(sc.a_leads)}>
                                    {sc.projected_gap_sec >= 0 ? '+' : ''}{sc.projected_gap_sec.toFixed(3)}s
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {chartData.length > 0 && (
                <div style={{ background: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '16px' }}>
                    <div style={{ ...s.lbl, marginBottom: '12px' }}>Projected Gap vs Extra Laps Before Car B Pits (positive = A leads)</div>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={chartData}>
                            <XAxis dataKey="name" tick={{ fill: '#555', fontSize: 11 }} />
                            <YAxis tick={{ fill: '#555', fontSize: 11 }} unit="s" />
                            <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #333', color: '#eee', fontSize: 12 }} />
                            <ReferenceLine y={0} stroke="#444" />
                            <Bar dataKey="gap" radius={[3, 3, 0, 0]}>
                                {chartData.map((entry, i) => (
                                    <Cell key={i} fill={entry.gap > 0 ? '#22c55e' : '#ef4444'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
}
