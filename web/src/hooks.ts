import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

/** Loads `path`; `reload` refreshes in place without flashing the loading state. */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const result = await api<T>(path);
      if (request !== latest.current) return; // a newer request superseded this one
      setData(result);
      setError('');
    } catch (cause) {
      if (request === latest.current) setError((cause as Error).message);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

/** Current time, refreshed so "started" states update while the page is open. */
export function useNow(intervalMs = 10_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
