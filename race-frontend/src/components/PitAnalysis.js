import React, { useState } from 'react';
import PitSummary from './PitSummary';
import PitStopDetail from './PitStopDetail';
import StrategyTool from './StrategyTool';
import StintAnalysis from './StintAnalysis';

const TABS = ['Team Summary', 'Per-Stop Detail', 'Undercut / Overcut', 'Stint Analysis'];

export default function PitAnalysis({ sessionId, activeClass }) {
    const [tab, setTab] = useState(0);

    const s = {
        tabs: { display: 'flex', gap: '6px', marginBottom: '20px', borderBottom: '1px solid #2a2a2a', paddingBottom: '0' },
        tab: (active) => ({
            padding: '7px 16px',
            border: `1px solid ${active ? '#c00' : '#2a2a2a'}`,
            borderBottom: active ? '1px solid #1a1a1a' : '1px solid #2a2a2a',
            background: active ? '#1a1a1a' : 'transparent',
            color: active ? '#fff' : '#555',
            cursor: 'pointer',
            borderRadius: '4px 4px 0 0',
            fontFamily: 'monospace',
            fontSize: '0.8rem',
            marginBottom: '-1px',
        }),
    };

    if (!sessionId) return (
        <div style={{ color: '#555', textAlign: 'center', padding: '60px', fontSize: '0.9rem' }}>
            Select a session to view pit analysis
        </div>
    );

    return (
        <div>
            <div style={s.tabs}>
                {TABS.map((t, i) => (
                    <button key={t} style={s.tab(tab === i)} onClick={() => setTab(i)}>{t}</button>
                ))}
            </div>
            {tab === 0 && <PitSummary sessionId={sessionId} activeClass={activeClass} />}
            {tab === 1 && <PitStopDetail sessionId={sessionId} activeClass={activeClass} />}
            {tab === 2 && <StrategyTool sessionId={sessionId} activeClass={activeClass} />}
            {tab === 3 && <StintAnalysis sessionId={sessionId} activeClass={activeClass} />}
        </div>
    );
}
