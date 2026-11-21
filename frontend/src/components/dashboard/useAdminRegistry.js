import { useEffect, useState } from 'react';
import api from '../../utils/api';

export default function useAdminRegistry(active, filters, page, pageSize) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ records: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const search = new URLSearchParams({ ...filters, page, pageSize }).toString();

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const response = await api.get('/api/admin/registry?' + search, { signal: controller.signal });
        if (!controller.signal.aborted) setResult(response.data);
      } catch {
        if (!controller.signal.aborted) setError('Could not load the alumni registry.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [active, search, revision]);

  return { ...result, loading, error, refresh: () => setRevision(value => value + 1) };
}
