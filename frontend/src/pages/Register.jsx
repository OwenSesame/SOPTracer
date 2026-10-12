import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const Register = () => {
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState(null);
  const [copied, setCopied] = useState(false);

  // Form Data
  const [formData, setFormData] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    username: '',
    student_number: '',
    birthday: '',
    email: '',
    contact_number: '',
    password: '',
    privacy_consent: false
  });

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post('http://localhost:5000/api/auth/register', formData);
      setSuccessData(res.data.credentials);
      setShowModal(true);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 py-4 py-md-5" style={{ backgroundColor: '#eaedf2' }}>
      <div className="container">
        <div className="registration-wrapper" style={{ maxWidth: '720px', margin: '0 auto' }}>
          
          {error && (
            <div className="alert alert-danger alert-dismissible fade show shadow-sm mb-4" role="alert">
              {error}
              <button type="button" className="btn-close" onClick={() => setError('')} aria-label="Close"></button>
            </div>
          )}
          
          <div className="text-center mb-4">
            <div className="d-flex justify-content-center align-items-center gap-3 mb-3">
              <img src="/img/earist.png" alt="earist-logo" style={{ height: '90px', width: 'auto', objectFit: 'contain' }} />
              <img src="/img/sop.png" alt="sop-logo" style={{ height: '90px', width: 'auto', objectFit: 'contain' }} />
            </div>
            <h2 className="fw-bold tracking-tight" style={{ color: '#0f172a' }}>EARIST - SOP Alumni Portal</h2>
          </div>

          <div className="card p-4 p-md-5 bg-white rounded-4 position-relative overflow-hidden" style={{ border: '1px solid #cbd5e1', boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.08), 0 4px 12px -2px rgba(15, 23, 42, 0.05)' }}>
            <div className="position-absolute top-0 start-0 w-100" style={{ height: '5px', backgroundColor: '#991b1b' }}></div>
            <form onSubmit={handleRegister}>
              <h4 className="fw-bold mb-1 text-dark">Create Account</h4>
              <p className="text-muted mb-4 small">Register your personal profile details to setup your alumnus access tracking account parameters.</p>

              <div className="row g-3 mb-3">
                <div className="col-md-4">
                  <label className="form-label fw-medium">First Name</label>
                  <input type="text" name="first_name" className="form-control" required autoComplete="off" value={formData.first_name} onChange={handleChange} />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Middle Name (Optional)</label>
                  <input type="text" name="middle_name" className="form-control" autoComplete="off" value={formData.middle_name} onChange={handleChange} />
                </div>
                <div className="col-md-4">
                  <label className="form-label fw-medium">Last Name</label>
                  <input type="text" name="last_name" className="form-control" required autoComplete="off" value={formData.last_name} onChange={handleChange} />
                </div>
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Desired Username</label>
                  <div className="input-group">
                    <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9', borderColor: '#cbd5e1' }}><i className="bi bi-person"></i></span>
                    <input type="text" name="username" className="form-control" placeholder="e.g., juandelacruz" required autoComplete="off" value={formData.username} onChange={handleChange} />
                  </div>
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">EARIST Student Number</label>
                  <div className="input-group">
                    <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9', borderColor: '#cbd5e1' }}><i className="bi bi-hash"></i></span>
                    <input type="text" name="student_number" className="form-control" placeholder="e.g., 234-03145M" required autoComplete="off" value={formData.student_number} onChange={handleChange} />
                  </div>
                </div>
              </div>

              <div className="mb-3">
                <label className="form-label fw-medium">Date of Birth</label>
                <input type="date" name="birthday" className="form-control" required value={formData.birthday} onChange={handleChange} />
              </div>

              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label fw-medium">Email Address</label>
                  <input type="email" name="email" className="form-control" placeholder="name@example.com" required autoComplete="off" value={formData.email} onChange={handleChange} />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-medium">Contact Number</label>
                  <input type="tel" name="contact_number" className="form-control" placeholder="e.g., 09123456789" required autoComplete="off" value={formData.contact_number} onChange={handleChange} />
                </div>
              </div>

              <div className="mb-4">
                <label className="form-label fw-medium d-flex justify-content-between align-items-center">
                  <span>Create Account Password</span>
                  <span className="badge bg-light text-secondary border fw-normal">Optional</span>
                </label>
                <div className="input-group">
                  <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9', borderColor: '#cbd5e1' }}>
                    <i className="bi bi-lock"></i>
                  </span>
                  <input 
                    type="password" 
                    name="password" 
                    className="form-control" 
                    placeholder="Enter password (e.g., password123) or leave blank to auto-generate" 
                    autoComplete="new-password" 
                    value={formData.password} 
                    onChange={handleChange} 
                  />
                </div>
                <div className="form-text small text-muted">
                  If left empty, a secure temporary password will be auto-generated for you.
                </div>
              </div>

              {/* Mandatory Data Privacy Act Disclosure Box */}
              <div className="p-3 mb-4 rounded-3 border" style={{ backgroundColor: '#f8fafc', borderColor: '#cbd5e1' }}>
                <h6 className="fw-bold mb-2 small text-dark d-flex align-items-center">
                  <i className="bi bi-shield-lock-fill text-primary me-2"></i> Data Privacy Notice
                </h6>
                <div className="text-secondary small mb-2" style={{ fontSize: '0.85rem', lineHeight: '1.5' }}>
                  In line with the Data Privacy Act, the EARIST - SOP Alumni Tracker protects your personal data. By signing up, you agree to let the portal securely store and look at your profile and employment updates. This info is used strictly for institutional records and tracking alumni success.
                </div>
                <div className="form-check d-flex align-items-start gap-2 mt-2">
                  <input className="form-check-input flex-shrink-0" type="checkbox" name="privacy_consent" required style={{ cursor: 'pointer' }} id="privacyCheck" checked={formData.privacy_consent} onChange={handleChange} />
                  <label className="form-check-label small text-dark user-select-none" htmlFor="privacyCheck" style={{ cursor: 'pointer', fontSize: '0.85rem', lineHeight: '1.4' }}>
                    I understand and agree to let EARIST collect and safely handle my profile and employment information.
                  </label>
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center mt-4">
                <Link to="/login" className="text-decoration-none text-muted small fw-medium">
                  <i className="bi bi-arrow-left me-1"></i> Return to Sign In
                </Link>
                <button type="submit" className="btn btn-primary btn-md px-4 fw-semibold" disabled={loading}>
                  {loading ? 'Processing...' : 'Register Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="modal fade show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg animate-fade-in">
              <div className="modal-body text-center p-5">
                <div className="mb-3">
                  <i className="bi bi-check-circle-fill text-success" style={{ fontSize: '4rem' }}></i>
                </div>
                <h3 className="fw-bold text-dark mb-2">Account Created!</h3>
                <p className="text-muted mb-4">Your registration request was compiled successfully. Use these credentials to sign in:</p>

                <div className="bg-light rounded p-3 mb-4 text-start border">
                  <div className="mb-2">
                    <span className="text-muted small d-block">Username / Login ID:</span>
                    <strong className="text-dark fs-5">{successData?.username}</strong>
                  </div>
                  <div className="mb-3">
                    <span className="text-muted small d-block">Password:</span>
                    <code className="text-danger fs-5 fw-bold bg-white px-2 py-1 rounded border border-danger-subtle">{successData?.password}</code>
                  </div>
                  <button 
                    type="button" 
                    className="btn btn-sm btn-outline-secondary w-100"
                    onClick={() => {
                      if (successData) {
                        navigator.clipboard.writeText(`Username: ${successData.username}\nPassword: ${successData.password}`);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2500);
                      }
                    }}
                  >
                    <i className={`bi ${copied ? 'bi-check2' : 'bi-clipboard'} me-1`}></i>
                    {copied ? 'Copied to Clipboard!' : 'Copy Credentials'}
                  </button>
                </div>

                <Link to="/login" className="btn btn-success w-100 btn-lg fs-6 fw-semibold shadow-sm">
                  Proceed to Login <i className="bi bi-box-arrow-in-right ms-1"></i>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Register;
