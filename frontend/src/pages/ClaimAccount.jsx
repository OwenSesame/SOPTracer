import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../utils/api';

export default function ClaimAccount() {
  const [email, setEmail] = useState('');
  const [claimId, setClaimId] = useState('');
  const [code, setCode] = useState('');
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function requestCode(event) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/account-claims/code`, { email });
      setClaimId(data.claimId);
      setCode(data.devOtp || '');
      setNotice(data.devOtp ? 'A development code is filled in below.' : 'Check your inbox for the six-digit code. It expires in 15 minutes.');
    } catch (err) {
      setError(err.response?.data?.message || 'The code request failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function submitClaim(event) {
    event.preventDefault();
    if (!proof || proof.size > 5 * 1024 * 1024) {
      setError('Attach one proof document up to 5 MB.');
      return;
    }
    const body = new FormData();
    body.append('code', code);
    body.append('proof', proof);
    setBusy(true);
    setError('');
    try {
      await axios.post(`${API_BASE_URL}/api/account-claims/${claimId}/submit`, body);
      setSubmitted(true);
      setNotice('');
      setCode('');
      setProof(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Your proof couldn’t be submitted. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container py-5">
      <section className="card glass-card shadow-sm p-4 mx-auto" style={{ maxWidth: '540px' }}>
        <h1 className="h3 fw-bold mb-3">Claim an imported alumni account</h1>
        {error && <p className="alert alert-danger" role="alert">{error}</p>}
        {notice && <p className="alert alert-info" role="status">{notice}</p>}
        {submitted ? (
          <div role="status">
            <p>SOP staff will review your proof. Once staff approve the claim, use <strong>Forgot password</strong> on the sign-in page with the email you verified.</p>
          </div>
        ) : claimId ? (
          <form onSubmit={submitClaim}>
            <label className="form-label" htmlFor="claim-code">Verification code</label>
            <input className="form-control mb-3" id="claim-code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event => setCode(event.target.value)} />
            <label className="form-label" htmlFor="claim-proof">Proof of SOP affiliation</label>
            <input className="form-control" id="claim-proof" type="file" required accept="application/pdf,image/jpeg,image/png,image/webp" aria-describedby="proof-guidance" onChange={event => setProof(event.target.files[0])} />
            <p id="proof-guidance" className="form-text">Upload a document that shows your name and SOP program. SOP staff will use it to review your claim. PDF, JPEG, PNG, or WebP up to 5 MB.</p>
            <button className="btn btn-danger" disabled={busy}>Submit proof</button>
            <button type="button" className="btn btn-link text-danger" onClick={requestCode} disabled={busy}>Resend code</button>
          </form>
        ) : (
          <form onSubmit={requestCode}>
            <p>Use this form if SOP staff imported your record and you can’t reset its password.</p>
            <label htmlFor="claim-email" className="form-label">Email you can access</label>
            <input id="claim-email" type="email" autoComplete="email" required className="form-control mb-3" value={email} onChange={event => setEmail(event.target.value)} />
            <button className="btn btn-danger" disabled={busy}>Send verification code</button>
          </form>
        )}
        <Link to="/login" className="d-inline-block text-danger mt-3">Back to alumni sign-in</Link>
      </section>
    </main>
  );
}
