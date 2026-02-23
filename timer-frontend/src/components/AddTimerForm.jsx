import React, { useState } from 'react';
import './AddTimerForm.css';

const API = '';


export default function AddTimerForm({ onCreated }) {
    const [form, setForm] = useState({
        title: '', subtitle: '', description: '',
        date: '', time: '', type: 'custom',
    });
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');

    const set = (field) => (e) =>
        setForm((f) => ({ ...f, [field]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title || !form.date || !form.time) {
            setErr('Title, date and time are required.');
            return;
        }

        // Convert local datetime → UTC ISO string
        const local = new Date(`${form.date}T${form.time}`);
        const targetUtc = new Date(
            local.getTime() - local.getTimezoneOffset() * 60_000
        ).toISOString();

        try {
            setSaving(true);
            setErr('');
            const res = await fetch(`${API}/api/events`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    title: form.title,
                    subtitle: form.subtitle,
                    description: form.description,
                    date: targetUtc,
                    type: form.type,
                    source: 'manual',
                }),
            });

            if (!res.ok) throw new Error('Server error');
            onCreated();
        } catch (e) {
            setErr('Could not save timer. Is the backend running?');
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="add-form" onSubmit={handleSubmit}>
            <div className="form-grid">

                <div className="form-group span-2">
                    <label>Title *</label>
                    <input
                        type="text" value={form.title} onChange={set('title')}
                        placeholder="e.g. Driver Briefing, GTD Practice 1"
                    />
                </div>

                <div className="form-group">
                    <label>Subtitle / Location</label>
                    <input
                        type="text" value={form.subtitle} onChange={set('subtitle')}
                        placeholder="e.g. Sebring International Raceway"
                    />
                </div>

                <div className="form-group">
                    <label>Type</label>
                    <select value={form.type} onChange={set('type')}>
                        <option value="custom">📌 Custom Timer</option>
                        <option value="session">🏁 Race Session</option>
                    </select>
                </div>

                <div className="form-group">
                    <label>Date *</label>
                    <input type="date" value={form.date} onChange={set('date')} />
                </div>

                <div className="form-group">
                    <label>Time (local) *</label>
                    <input type="time" value={form.time} onChange={set('time')} />
                </div>

                <div className="form-group span-2">
                    <label>Notes</label>
                    <input
                        type="text" value={form.description} onChange={set('description')}
                        placeholder="Optional notes"
                    />
                </div>

            </div>

            {err && <div className="form-error">{err}</div>}

            <button type="submit" className="btn-submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save Timer'}
            </button>
        </form>
    );
}
