import React, { useState, useEffect } from 'react';
import useIsMobile from '../hooks/useIsMobile';
import { getPitSummary } from '../api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

const s = {
    title: { color: '#888', fontSize: '0.75rem', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' },
    cards: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px', marginBottom: '20px' },
    card: { background: '#111', border: '1px solid #2a2a2a', borderRadius: '6px', padding: '12px' },
    cardLbl: { color: '#555', fontSize: '0.7rem', textTransform: 'uppercase', marginBottom: '4px' },
    cardVal: { color: '#fff', fontSize: '1.4rem', fontWeight: 'bold' },
    cardSub: { color: '#555', fontSize: '0.72rem', marginTop: '2px' },
    table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' },
    th: { color: '#555', textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #222', fontSize: '0.7rem', textTransform: 'uppercase' },
    td: { padding: '7px 8px', borderBottom: '1px solid #1a1a1a', color: '#ccc' },
    pos: { color: '#22c55e' },
    neg: { color: '#ef4444' },
    gtd: { color: '#3b82f6', fontWeight: 'bold', fontSize: '0.7rem' },
    gtdpro: { color: '#a855f7', fontWeight: 'bold', fontSize: '0.7rem' },
    chartWrap: { marginBottom: '20px' },
};

function fmtDelta(v) {
    if (v === null || v === undefined) return '—';
    const sign = v >= 0 ? '+' : '';
    return <span style={v > 0 ? s.neg : v < 0 ? s.pos : {}}>{sign}{v.toFixed(3)}s</span>;
}

export default function PitSummary({ sessionId, activeClass }) {
    const [data, setData] = useState([]);
    const isMobile = useIsMobile();

    useEffect(() => {
        if (!sessionId) return;
        getPitSummary(sessionId, activeClass)
            .then(r => setData(r.data.filter(d => d.avg_pit_sec < 300)))
            .catch(console.error);
    }, [sessionId, activeClass]);

    if (!data.length) return <div style={{ color: '#555', padding: '40px', textAlign: 'center' }}>No pit data</div>;

    const gtd = data.filter(d => d.class === 'GTD');
    const gtdpro = data.filter(d => d.class === 'GTD Pro');
    const avg = arr => arr.length ? (arr.reduce((s, r) => s + r.avg_total_loss_sec, 0) / arr.length).toFixed(1) : '—';
    const avgPit = arr => arr.length ? (arr.reduce((s, r) => s + r.avg_pit_sec, 0) / arr.length).toFixed(1) : '—';

    const chartData = [...data]
        .sort((a, b) => (a.avg_total_loss_sec ?? 0) - (b.avg_total_loss_sec ?? 0))
        .map(d => ({
            name: `#${d.car_number}`,
            'Pit Time': +((d.avg_pit_sec ?? 0).toFixed(2)),
            'In Δ': +((d.avg_in_delta_sec ?? 0).toFixed(2)),
            'Out Δ': +((d.avg_out_delta_sec ?? 0).toFixed(2)),
            class: d.class,
        }));

    return (
        <div>
            <div style={s.title}>Pit Stop Efficiency — Team Summary</div>

            <div style={{ ...s.cards, gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(4,1fr)' }}>
                <div style={s.card}>
                    <div style={s.cardLbl}>GTD Avg Loss / Stop</div>
                    <div style={s.cardVal}>{avg(gtd)}s</div>
                    <div style={s.cardSub}>Avg pit: {avgPit(gtd)}s</div>
                </div>
                <div style={s.card}>
                    <div style={s.cardLbl}>GTD Pro Avg Loss / Stop</div>
                    <div style={s.cardVal}>{avg(gtdpro)}s</div>
                    <div style={s.cardSub}>Avg pit: {avgPit(gtdpro)}s</div>
                </div>
                <div style={s.card}>
                    <div style={s.cardLbl}>Most Efficient</div>
                    <div style={{ ...s.cardVal, fontSize: '1rem' }}>{data[0]?.team_name}</div>
                    <div style={s.cardSub}>#{data[0]?.car_number} · {data[0]?.avg_total_loss_sec?.toFixed(1)}s avg loss</div>
                </div>
                <div style={s.card}>
                    <div style={s.cardLbl}>Cars Analyzed</div>
                    <div style={s.cardVal}>{data.length}</div>
                    <div style={s.cardSub}>GTD: {gtd.length} · Pro: {gtdpro.length}</div>
                </div>
            </div>

            <div style={s.chartWrap}>
                <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                        <XAxis dataKey="name" tick={{ fill: '#555', fontSize: 11 }} />
                        <YAxis tick={{ fill: '#555', fontSize: 11 }} unit="s" />
                        <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #333', color: '#eee', fontSize: 12 }} />
                        <Legend wrapperStyle={{ fontSize: 12, color: '#888' }} />
                        <Bar dataKey="Pit Time" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                        <Bar dataKey="In Δ" stackId="a" fill="#eab308" />
                        <Bar dataKey="Out Δ" stackId="a" fill="#ef4444" radius={[3, 3, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={s.table}>
                <thead>
                    <tr>
                        {['#', 'Car', 'Team', 'Class', 'Stops', 'Avg Pit', 'Best Pit', 'Avg In Δ', 'Avg Out Δ', 'Avg Loss', 'Total Loss', 'vs Class'].map(h => (
                            <th key={h} style={s.th}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {data.map((r, i) => (
                        <tr key={r.car_number}>
                            <td style={s.td}>{i + 1}</td>
                            <td style={{ ...s.td, color: '#fff', fontWeight: 'bold' }}>#{r.car_number}</td>
                            <td style={s.td}>{r.team_name}</td>
                            <td style={s.td}><span style={r.class === 'GTD Pro' ? s.gtdpro : s.gtd}>{r.class}</span></td>
                            <td style={s.td}>{r.total_stops}</td>
                            <td style={s.td}>{r.avg_pit_sec?.toFixed(3)}s</td>
                            <td style={s.td}>{r.best_pit_sec?.toFixed(3)}s</td>
                            <td style={s.td}>{fmtDelta(r.avg_in_delta_sec)}</td>
                            <td style={s.td}>{fmtDelta(r.avg_out_delta_sec)}</td>
                            <td style={{ ...s.td, color: '#fff', fontWeight: 'bold' }}>{r.avg_total_loss_sec?.toFixed(3)}s</td>
                            <td style={s.td}>{r.total_loss_sec?.toFixed(1)}s</td>
                            <td style={s.td}>{fmtDelta(r.vs_class_avg_sec)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            </div>
        </div>
    );
}
