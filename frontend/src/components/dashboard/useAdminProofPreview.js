import { useEffect, useState } from 'react';
import api from '../../utils/api';

export default function useAdminProofPreview(path) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!path) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    let objectUrl;
    async function load() {
      try {
        const url = new URL(path.replace(/\\/g, '/'), window.location.origin);
        if (!url.pathname.startsWith('/uploads/proofs/')) throw new Error('Invalid proof path');
        const response = await api.get(url.pathname, { responseType: 'blob', signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(response.data.type)) {
          throw new Error('Unsupported proof format');
        }
        objectUrl = URL.createObjectURL(response.data);
        setPreview({ path, url: objectUrl, isPdf: response.data.type === 'application/pdf' });
      } catch {
        if (!controller.signal.aborted) setPreview({ path, error: 'Could not load the verification document.' });
      }
    }
    load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  return preview?.path === path ? preview : null;
}
