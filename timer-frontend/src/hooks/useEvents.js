import { useState, useEffect, useCallback } from 'react';

// Remove the API base entirely — use relative path
const API = '';  // empty string = same host


export default function useEvents() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await fetch(`${API}/api/events/next`);
            const data = await res.json();
            setEvents(data);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        const id = setInterval(load, 60_000); // re-fetch list every 60s
        return () => clearInterval(id);
    }, [load]);

    return { events, loading, error, reload: load };
}
