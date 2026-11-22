import { useEffect, useRef, useState, useLayoutEffect } from 'react';
import api from '../../utils/api';
import useAdminProofPreview from './useAdminProofPreview';

function ReviewDialog({ id, title, description, busy, onClose, children, footer, preview = false }) {
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
    return () => {
      if (dialog && dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="verification-dialog p-0 rounded-4 border shadow-lg bg-white"
      aria-labelledby={id}
      aria-describedby={description ? `${id}-description` : undefined}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      style={{ maxWidth: '820px', width: '92vw', margin: 'auto' }}
    >
      <div className="d-flex align-items-start justify-content-between gap-3 border-bottom p-3 p-md-4">
        <div>
          <h2 id={id} className="h5 fw-bold text-dark mb-0">{title}</h2>
          {description && (
            <p id={`${id}-description`} className="small text-secondary mb-0 mt-1">{description}</p>
          )}
        </div>
        <button
          type="button"
          className="btn-close"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={busy}
        ></button>
      </div>
      <div className={`p-3 p-md-4 ${preview ? 'text-center bg-body-tertiary' : ''}`} style={preview ? { minHeight: '260px' } : undefined}>
        {children}
      </div>
      <div className="d-flex flex-wrap justify-content-end gap-2 border-top p-3 bg-white">
        {footer}
      </div>
    </dialog>
  );
}

export default function ImportedClaimReview({ onApproved }) {
  const [claims, setClaims] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(null);
  const [revision, setRevision] = useState(0);
  const [decliningClaim, setDecliningClaim] = useState(null);
  const [nextStep, setNextStep] = useState('');

  // Per-claim form states
  const [usernames, setUsernames] = useState({});
  const [reviewed, setReviewed] = useState({});

  // Document preview state
  const [inspectClaim, setInspectClaim] = useState(null);
  const proofPreview = useAdminProofPreview(inspectClaim?.proofPath);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    api.get('/api/account-claims/review', { signal: controller.signal })
      .then(({ data }) => setClaims(data))
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('The claim queue couldn’t load. Select Refresh to try again.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  async function review(claim, action, body) {
    setWorking(claim._id);
    setError('');
    setNotice('');
    try {
      const { data } = await api.post(`/api/account-claims/review/${claim._id}/${action}`, body);
      setClaims(current => (current ? current.filter(item => item._id !== claim._id) : []));
      if (action === 'reject') setDecliningClaim(null);
      if (action === 'reject' && data.emailDelivery === 'failed') {
        setError(`Claim declined. The update email could not be sent. Follow up with ${claim.email} directly.`);
      } else {
        setNotice(data.message);
      }
      if (inspectClaim?._id === claim._id) setInspectClaim(null);
      if (action === 'approve' && typeof onApproved === 'function') onApproved();
    } catch (err) {
      setError(err.response?.data?.message || 'The claim couldn’t be updated.');
    } finally {
      setWorking(null);
    }
  }

  function handleApprove(claim) {
    const username = (usernames[claim._id] || '').trim().toLowerCase();
    if (!username) {
      setError(`Please enter the matching imported username for ${claim.email}.`);
      return;
    }
    if (!reviewed[claim._id]) {
      setError('Confirm that you reviewed the proof and matched the alumni record.');
      return;
    }
    review(claim, 'approve', { username, proofReviewed: true });
  }

  function openDecline(claim) {
    setError('');
    setNextStep('');
    setDecliningClaim(claim);
  }

  function closeDecline() {
    setError('');
    setDecliningClaim(null);
  }

  if (!claims?.length && !error && !notice) return null;

  return (
    <section className="card table-card verification-panel overflow-hidden mb-4" aria-labelledby="imported-claims-heading">
      <header className="d-flex flex-wrap align-items-center justify-content-between gap-3 border-bottom px-3 px-lg-4 py-3">
        <div>
          <h2 id="imported-claims-heading" className="h5 fw-bold text-dark d-flex align-items-center gap-2 mb-1">
            <i className="bi bi-person-badge text-danger" aria-hidden="true"></i>
            Imported account claims
          </h2>
          <p className="small text-secondary mb-0">
            Confirm that the uploaded proof matches an existing imported alumni record.
          </p>
        </div>
        <div className="d-flex align-items-center gap-2">
          {claims !== null && (
            <span className="badge rounded-pill bg-light border text-dark">
              {claims.length} pending
            </span>
          )}
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={() => { setError(''); setNotice(''); setRevision(v => v + 1); }}
            disabled={loading || working !== null}
            aria-label="Refresh imported account claims"
          >
            <i className={`bi bi-arrow-clockwise me-1 ${loading ? 'spin' : ''}`} aria-hidden="true"></i>
            Refresh
          </button>
        </div>
      </header>

      {notice && (
        <div className="alert alert-success mx-3 mx-lg-4 my-3 d-flex align-items-center justify-content-between" role="status">
          <span>{notice}</span>
          <button type="button" className="btn-close" onClick={() => setNotice('')} aria-label="Dismiss notice"></button>
        </div>
      )}
      {error && !decliningClaim && (
        <div className="alert alert-warning mx-3 mx-lg-4 my-3 d-flex align-items-center justify-content-between" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-close" onClick={() => setError('')} aria-label="Dismiss error"></button>
        </div>
      )}

      {loading ? (
        <p className="text-secondary px-3 px-lg-4 py-4 mb-0" role="status">Loading claims…</p>
      ) : claims?.length === 0 ? (
        <p className="text-secondary px-3 px-lg-4 py-4 mb-0" role="status">No claims awaiting review.</p>
      ) : (
        <>
          {/* Desktop view */}
          <div className="table-responsive d-none d-lg-block">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th scope="col" className="ps-3 ps-lg-4" style={{ minWidth: '220px' }}>Applicant</th>
                  <th scope="col" style={{ minWidth: '280px' }}>Matching imported username</th>
                  <th scope="col" className="verification-actions text-end pe-3 pe-lg-4" style={{ minWidth: '260px' }}>Review actions</th>
                </tr>
              </thead>
              <tbody>
                {claims?.map(claim => (
                  <tr key={claim._id}>
                    <td className="ps-3 ps-lg-4">
                      <div className="fw-semibold text-break">{claim.email}</div>
                      <div className="d-flex flex-wrap align-items-center gap-1.5 mt-1">
                        <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle" style={{ fontSize: '0.72rem' }}>
                          <i className="bi bi-check-circle me-1" aria-hidden="true"></i>Email verified
                        </span>
                        {claim.state === 'applying' && (
                          <span className="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle" style={{ fontSize: '0.72rem' }}>
                            In progress
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ maxWidth: '300px' }}>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="e.g. jdelacruz"
                          autoComplete="off"
                          value={usernames[claim._id] ?? ''}
                          onChange={e => setUsernames(prev => ({ ...prev, [claim._id]: e.target.value }))}
                          disabled={working !== null}
                          aria-label={`Matching username for ${claim.email}`}
                        />
                        <div className="form-check mt-1 mb-0">
                          <input
                            type="checkbox"
                            id={`reviewed-${claim._id}`}
                            className="form-check-input"
                            checked={reviewed[claim._id] ?? false}
                            onChange={e => setReviewed(prev => ({ ...prev, [claim._id]: e.target.checked }))}
                            disabled={working !== null}
                          />
                          <label htmlFor={`reviewed-${claim._id}`} className="form-check-label text-secondary" style={{ fontSize: '0.78rem' }}>
                            I reviewed proof &amp; confirmed match
                          </label>
                        </div>
                      </div>
                    </td>
                    <td className="pe-3 pe-lg-4">
                      <div className="verification-row-actions gap-2 justify-content-lg-end d-flex align-items-center">
                        {claim.proofPath ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center"
                            onClick={() => setInspectClaim(claim)}
                          >
                            <i className="bi bi-file-earmark-text me-1" aria-hidden="true"></i>
                            View proof
                          </button>
                        ) : (
                          <span className="small text-secondary align-self-center">No proof uploaded</span>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm text-white px-3 py-1"
                          style={{ backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                          disabled={working !== null || !usernames[claim._id]?.trim() || !reviewed[claim._id]}
                          onClick={() => handleApprove(claim)}
                        >
                          {working === claim._id ? 'Approving…' : claim.state === 'applying' ? 'Finish approval' : 'Approve claim'}
                        </button>
                        {claim.state === 'pending' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            style={{ borderColor: '#7f1d1d', color: '#7f1d1d' }}
                            disabled={working !== null}
                            onClick={() => openDecline(claim)}
                          >
                            Decline claim
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile view */}
          <div className="d-lg-none p-3">
            <div className="row g-3 row-cols-1 row-cols-md-2">
              {claims?.map(claim => (
                <div key={claim._id} className="col">
                  <article className="h-100 rounded-3 border p-3 bg-body-tertiary">
                    <div className="mb-3">
                      <div className="small text-secondary">Verified email</div>
                      <div className="fw-semibold text-break">{claim.email}</div>
                      <span className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle mt-1" style={{ fontSize: '0.72rem' }}>
                        <i className="bi bi-check-circle me-1" aria-hidden="true"></i>Email verified
                      </span>
                    </div>
                    <div className="mb-3">
                      <label htmlFor={`mobile-claim-${claim._id}`} className="form-label small fw-semibold">
                        Matching imported username
                      </label>
                      <input
                        id={`mobile-claim-${claim._id}`}
                        className="form-control form-control-sm"
                        placeholder="e.g. jdelacruz"
                        autoComplete="off"
                        value={usernames[claim._id] ?? ''}
                        onChange={e => setUsernames(prev => ({ ...prev, [claim._id]: e.target.value }))}
                        disabled={working !== null}
                      />
                      <div className="form-check mt-2">
                        <input
                          type="checkbox"
                          id={`mobile-reviewed-${claim._id}`}
                          className="form-check-input"
                          checked={reviewed[claim._id] ?? false}
                          onChange={e => setReviewed(prev => ({ ...prev, [claim._id]: e.target.checked }))}
                          disabled={working !== null}
                        />
                        <label htmlFor={`mobile-reviewed-${claim._id}`} className="form-check-label text-secondary" style={{ fontSize: '0.78rem' }}>
                          I reviewed proof &amp; confirmed match
                        </label>
                      </div>
                    </div>
                    <div className="border-top pt-3 mt-3 d-flex flex-wrap gap-2 justify-content-between align-items-center">
                      {claim.proofPath ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center"
                          onClick={() => setInspectClaim(claim)}
                        >
                          <i className="bi bi-file-earmark-text me-1" aria-hidden="true"></i>
                          View proof
                        </button>
                      ) : (
                        <span className="small text-secondary">No proof</span>
                      )}
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm text-white px-3 py-1"
                          style={{ backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                          disabled={working !== null || !usernames[claim._id]?.trim() || !reviewed[claim._id]}
                          onClick={() => handleApprove(claim)}
                        >
                          {working === claim._id ? 'Approving…' : 'Approve'}
                        </button>
                        {claim.state === 'pending' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            style={{ borderColor: '#7f1d1d', color: '#7f1d1d' }}
                            disabled={working !== null}
                            onClick={() => openDecline(claim)}
                          >
                            Decline
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {decliningClaim && (
        <ReviewDialog
          id="claim-decline-heading"
          title="Decline claim"
          description={decliningClaim.email}
          busy={working !== null}
          onClose={closeDecline}
          footer={
            <>
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={closeDecline} disabled={working !== null}>Cancel</button>
              <button type="submit" form="claim-decline-form" className="btn btn-sm btn-danger" disabled={!nextStep || working !== null}>Decline and notify</button>
            </>
          }
        >
          {error && <p className="alert alert-warning" role="alert">{error}</p>}
          <form id="claim-decline-form" onSubmit={event => {
            event.preventDefault();
            if (nextStep && working === null) review(decliningClaim, 'reject', { nextStep });
          }}>
            <label className="form-label fw-semibold" htmlFor="claim-decline-next-step">What should the alumnus do next?</label>
            <select
              className="form-select"
              id="claim-decline-next-step"
              value={nextStep}
              onChange={event => setNextStep(event.target.value)}
              disabled={working !== null}
              required
            >
              <option value="">Choose a next step</option>
              <option value="register">No matching record found. Ask them to register.</option>
              <option value="contact_office">Ask them to contact the SOP office.</option>
            </select>
            <p className="form-text mb-0">SOPTracer will email the next step to the address they verified.</p>
          </form>
        </ReviewDialog>
      )}

      {/* In-Browser Document Preview Dialog */}
      {inspectClaim && (
        <ReviewDialog
          preview
          id="claim-proof-heading"
          title="Proof of affiliation"
          description={`${inspectClaim.email} · Imported account claim`}
          busy={working !== null}
          onClose={() => setInspectClaim(null)}
          footer={
            <>
              {proofPreview?.url && (
                <a
                  href={proofPreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-outline-secondary me-auto"
                >
                  <i className="bi bi-box-arrow-up-right me-1" aria-hidden="true"></i>
                  {proofPreview.isPdf ? 'Open PDF in new window' : 'Open full resolution'}
                </a>
              )}
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary px-3"
                disabled={working !== null}
                onClick={() => setInspectClaim(null)}
              >
                Close
              </button>
              {usernames[inspectClaim._id]?.trim() && (
                <button
                  type="button"
                  className="btn btn-sm text-white px-3 py-1"
                  style={{ backgroundColor: '#7f1d1d', borderColor: '#7f1d1d' }}
                  disabled={working !== null || !reviewed[inspectClaim._id]}
                  onClick={() => handleApprove(inspectClaim)}
                >
                  {working === inspectClaim._id ? 'Approving…' : 'Approve claim'}
                </button>
              )}
            </>
          }
        >
          {proofPreview?.error ? (
            <p role="alert" className="text-danger mb-0">{proofPreview.error}</p>
          ) : !proofPreview ? (
            <p role="status" className="text-secondary mb-0">Loading verification document…</p>
          ) : proofPreview.isPdf ? (
            <div className="py-2">
              <iframe
                src={proofPreview.url}
                title="Proof Document PDF"
                className="w-100 rounded border mb-2"
                style={{ height: '62vh' }}
              />
              <p className="small text-secondary mb-0">PDF document preview. You can open full resolution in a new window.</p>
            </div>
          ) : (
            <img
              src={proofPreview.url}
              alt="Proof of affiliation"
              className="img-fluid rounded shadow-sm"
              style={{ maxHeight: '68vh', objectFit: 'contain' }}
            />
          )}
          {proofPreview?.url && (
            <div className="form-check mt-3 text-start">
              <input
                type="checkbox"
                id="preview-claim-reviewed"
                className="form-check-input"
                checked={reviewed[inspectClaim._id] ?? false}
                onChange={event => setReviewed(previous => ({ ...previous, [inspectClaim._id]: event.target.checked }))}
                disabled={working !== null}
              />
              <label className="form-check-label" htmlFor="preview-claim-reviewed">I reviewed the proof and confirmed the matching record.</label>
            </div>
          )}
        </ReviewDialog>
      )}
    </section>
  );
}
