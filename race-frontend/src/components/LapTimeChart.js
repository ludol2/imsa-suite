import React, { useState, useEffect, useCallback } from 'react';
import useIsMobile from '../hooks/useIsMobile';
import {
    LineChart, Line, XAxis, YAxis, Tooltip,
    Legend, ResponsiveContainer, ReferenceArea
} from 'recharts';
import { getGraphData, getManufacturerColors } from '../api';

const DEFAULT_COLORS = [
    '#c00', '#4af', '#0c0', '#fa0', '#a0f',
    '#0cf', '#f06', '#6f0', '#f80', '#08f'
];

function processLaps(raw, activeClass) {
    if (!raw || raw.length === 0) return null;

    // when All GT, keep both classes; otherwise filter
    let laps = activeClass === 'All GT'
        ? raw.filter(l => l.lap_time_ms > 0 && !l.pit_stop)
        : raw.filter(l => l.class === activeClass && !l.pit_stop && l.lap_time_ms > 0);

    if (!laps.length) return null;

    const bestMs = Math.min(...laps.map(l => l.lap_time_ms));
    const cutoff = bestMs * 1.05;  // 5%
    laps = laps.filter(l => l.lap_time_ms <= cutoff);
    if (!laps.length) return null;

    const byCar = {};
    laps.forEach(l => {
        if (!byCar[l.car_number]) byCar[l.car_number] = { manufacturer: l.manufacturer, laps: [] };
        byCar[l.car_number].laps.push(l);
    });
    Object.keys(byCar).forEach(car => {
        byCar[car].laps.sort((a, b) => a.lap_time_ms - b.lap_time_ms);
    });

    const series = Object.entries(byCar).map(([car, { manufacturer, laps: carLaps }]) => ({
        car_number: car,
        manufacturer,
        points: carLaps.map((lap, idx) => ({
            rank: idx + 1,
            time_s: +(lap.lap_time_ms / 1000).toFixed(3),
        })),
    }));

    const allTimes = laps.map(l => l.lap_time_ms / 1000);
    return {
        series,
        yMin: +Math.min(...allTimes).toFixed(3),
        yMax: +Math.max(...allTimes).toFixed(3),
        xMax: Math.max(...series.map(s => s.points.length > 0 ? s.points[s.points.length - 1].rank : 0)),
    };
}

export default function LapTimeChart({ sessionId, activeClass, highlightCar }) {
    const [rawData, setRawData] = useState([]);
    const [mfrColors, setMfrColors] = useState({});
    const isMobile = useIsMobile();
    const [zoom, setZoom] = useState(null);
    const [dragStart, setDragStart] = useState(null);
    const [dragEnd, setDragEnd] = useState(null);
    const [dragging, setDragging] = useState(false);

    const resetZoom = useCallback(() => setZoom(null), []);

    useEffect(() => {
        getManufacturerColors().then(r => setMfrColors(r.data)).catch(console.error);
    }, []);

    useEffect(() => {
        if (!sessionId) return;
        setZoom(null);
        setRawData([]);
        // pass null when All GT so backend returns both classes
        const cls = activeClass === 'All GT' ? null : activeClass;
        getGraphData(sessionId, cls)
            .then(r => setRawData(r.data))
            .catch(console.error);
    }, [sessionId, activeClass]);

    const result = processLaps(rawData, activeClass);

    const styles = {
        wrap: { userSelect: 'none' },
        header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' },
        title: { color: '#888', fontSize: '0.75rem' },
        sub: { color: '#444', marginLeft: '8px' },
        hint: { color: '#444', fontSize: '0.7rem', marginBottom: '4px' },
        resetBtn: { fontSize: '0.7rem', padding: '3px 10px', background: 'transparent', border: '1px solid #444', color: '#888', cursor: 'pointer', borderRadius: '3px' },
        noData: { color: '#555', padding: '20px 0', textAlign: 'center', fontSize: '0.85rem' },
    };

    if (!result) {
        return (
            <div>
                <div style={styles.title}>LAP TIME DISTRIBUTION</div>
                <div style={styles.noData}>No lap data for this session yet</div>
            </div>
        );
    }

    const { series, yMin, yMax, xMax } = result;
    const xDomain = zoom ? [zoom.x1, zoom.x2] : [1, xMax];
    const yDomain = zoom ? [zoom.y1, zoom.y2] : [yMin, yMax];

    const handleMouseDown = (e) => {
        if (!e || e.activeLabel == null) return;
        const y = e.activePayload?.[0]?.value ?? null;
        if (y == null) return;
        const pt = { x: e.activeLabel, y };
        setDragStart(pt);
        setDragEnd(pt);
        setDragging(true);
    };

    const handleMouseMove = (e) => {
        if (!dragging || !e || e.activeLabel == null) return;
        const y = e.activePayload?.[0]?.value ?? null;
        if (y != null) setDragEnd({ x: e.activeLabel, y });
    };

    const handleMouseUp = () => {
        if (dragging && dragStart && dragEnd) {
            const x1 = Math.min(dragStart.x, dragEnd.x);
            const x2 = Math.max(dragStart.x, dragEnd.x);
            const y1 = Math.min(dragStart.y, dragEnd.y);
            const y2 = Math.max(dragStart.y, dragEnd.y);
            if (x2 - x1 > 1 && y2 - y1 > 0.01) {
                setZoom({ x1, x2, y1: +y1.toFixed(3), y2: +y2.toFixed(3) });
            }
        }
        setDragging(false);
        setDragStart(null);
        setDragEnd(null);
    };

    const boxX1 = dragStart && dragEnd ? Math.min(dragStart.x, dragEnd.x) : null;
    const boxX2 = dragStart && dragEnd ? Math.max(dragStart.x, dragEnd.x) : null;
    const boxY1 = dragStart && dragEnd ? Math.min(dragStart.y, dragEnd.y) : null;
    const boxY2 = dragStart && dragEnd ? Math.max(dragStart.y, dragEnd.y) : null;

    return (
        <div style={styles.wrap}>
            <div style={styles.header}>
                <span style={styles.title}>
                    LAP TIME DISTRIBUTION
                    <span style={styles.sub}>(pit laps excluded · within 5% of best · fast → slow)</span>
                </span>
                {zoom && (
                    <button style={styles.resetBtn} onClick={resetZoom}>Reset Zoom</button>
                )}
            </div>
            <div style={styles.hint}>Click and drag to draw a zoom box</div>
            <ResponsiveContainer width="100%" height={isMobile ? 300 : 680}>
                <LineChart
                    margin={{ top: 5, right: 30, bottom: 24, left: 55 }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    style={{ cursor: dragging ? 'crosshair' : 'default' }}
                >
                    <XAxis
                        dataKey="rank"
                        type="number"
                        domain={xDomain}
                        stroke="#444"
                        tick={{ fill: '#555', fontSize: 11 }}
                        allowDataOverflow={true}
                        label={{ value: 'Lap rank (fast → slow)', position: 'insideBottom', fill: '#555', fontSize: 11, offset: -10 }}
                    />
                    <YAxis
                        stroke="#444"
                        tick={{ fill: '#555', fontSize: 11 }}
                        domain={yDomain}
                        tickFormatter={v => v ? v.toFixed(1) : ''}
                        allowDataOverflow={true}
                        label={{ value: 'Lap Time (s)', angle: -90, position: 'insideLeft', fill: '#555', fontSize: 11 }}
                    />
                    <Tooltip
                        contentStyle={{ background: '#1a1a1a', border: '1px solid #333', fontSize: '0.78rem' }}
                        labelStyle={{ color: '#aaa' }}
                        labelFormatter={v => `Rank ${v}`}
                        formatter={(v, name) => [`${v}s`, name]}
                    />
                    <Legend wrapperStyle={{ fontSize: '0.72rem', color: '#666' }} />

                    {dragging && boxX1 != null && (
                        <ReferenceArea
                            x1={boxX1} x2={boxX2}
                            y1={boxY1} y2={boxY2}
                            fill="#4af"
                            fillOpacity={0.1}
                            stroke="#4af"
                            strokeOpacity={0.6}
                            strokeDasharray="4 2"
                        />
                    )}

                    {series.map((s, i) => {
                        const color = mfrColors[s.manufacturer] || DEFAULT_COLORS[i % DEFAULT_COLORS.length];
                        const isHl = highlightCar && String(s.car_number) === String(highlightCar);
                        return (
                            <Line
                                key={s.car_number}
                                data={s.points}
                                type="monotone"
                                dataKey="time_s"
                                name={`#${s.car_number}`}
                                stroke={color}
                                strokeWidth={isHl ? 3.5 : 1.5}
                                strokeOpacity={highlightCar && !isHl ? 0.3 : 1}
                                dot={false}
                                isAnimationActive={false}
                            />
                        );
                    })}
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
}
