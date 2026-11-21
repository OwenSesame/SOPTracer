import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from './api';

export default function useProgramCatalog(includeHistorical = false) {
  const [catalog, setCatalog] = useState({ programs: [], status: 'loading' });

  useEffect(() => {
    let request;
    const refresh = async () => {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      try {
        const { data } = await axios.get(`${API_BASE_URL}/api/auth/public-programs`, {
          params: includeHistorical ? { scope: 'registration' } : undefined,
          signal: controller.signal
        });
        if (!Array.isArray(data)) throw new Error('Invalid program catalog response');
        if (!controller.signal.aborted) setCatalog({ programs: data, status: 'ready' });
      } catch {
        if (!controller.signal.aborted) setCatalog({ programs: [], status: 'error' });
      }
    };

    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      request?.abort();
      window.removeEventListener('focus', refresh);
    };
  }, [includeHistorical]);

  return catalog;
}
