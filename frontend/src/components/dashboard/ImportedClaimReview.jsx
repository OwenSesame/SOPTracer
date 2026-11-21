import { useEffect, useState } from 'react';
import api, { resolveFileUrl } from '../../utils/api';

export default function ImportedClaimReview({ onApproved }) {
  const [claims, setClaims] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api.get('/api/account-claims/review', { signal: controller.signal })
      .then(({ data }) => setClaims(data))
      .catch(() => {
        if (!controller.signal.aborted) setError('The claim queue couldn’t load.');
      });
    return () => controller.abort();
  }, [revision]);

  async function review(claim, action, body) {
    setWorking(claim._id);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/api/account-claims/review/${claim._id}/${action}`, body);
      setClaims(current => current.filter(item => item._id !== claim._id));
      setNotice(data.message);
      if (action === 'approve') onApproved();
    } catch (err) {
      setError(err.response?.data?.message || 'The claim couldn’t be updated.');
    } finally {
      setWorking(null);
    }
  }

  async function openProof(claim) {
    setError('');
    try {
      const { data } = await api.get(resolveFileUrl(claim.proofPath), { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = claim.proofPath.split('/').at(-1);
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('The proof document couldn’t be downloaded.');
    }
  }

  return (
    <section className="card glass-card shadow-sm border-0 p-3 mb-4">
      <h2 className="h5 fw-bold">Imported account claims</h2>
      {error && <div className="alert alert-warning" role="alert">
        <p className="mb-2">{error}</p>
        {claims === null && <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setRevision(value => value + 1)}>Retry claims</button>}
      </div>}
      {notice && <p className="alert alert-success" role="status">{notice}</p>}
      {claims === null && !error && <p className="mb-0" role="status">Loading claims…</p>}
      {claims?.length === 0 && <p className="text-secondary mb-0">No claims awaiting review.</p>}
      {claims?.map(claim => (
        <form key={claim._id} className="border rounded-3 p-3 mt-2" onSubmit={event => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          review(claim, 'approve', { username: data.get('username'), proofReviewed: data.has('reviewed') });
        }}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <strong className="text-break">{claim.email}</strong>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => openProof(claim)}>Download proof</button>
          </div>
          <label className="form-label" htmlFor={`claim-${claim._id}`}>Matching imported username</label>
          <input id={`claim-${claim._id}`} name="username" className="form-control" autoComplete="off" required />
          <div className="form-check my-2">
            <input type="checkbox" name="reviewed" id={`reviewed-${claim._id}`} className="form-check-input" required />
            <label htmlFor={`reviewed-${claim._id}`} className="form-check-label">I reviewed the proof and confirmed which imported record it belongs to.</label>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button type="submit" className="btn btn-danger btn-sm" disabled={working !== null}>{claim.state === 'applying' ? 'Finish approval' : 'Approve claim'}</button>
            {claim.state === 'pending' && <button type="button" className="btn btn-outline-secondary btn-sm" disabled={working !== null} onClick={() => review(claim, 'reject')}>Decline</button>}
          </div>
        </form>
      ))}
    </section>
  );
}
