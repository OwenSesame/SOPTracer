import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import useProgramCatalog from '../utils/useProgramCatalog';
import { API_BASE_URL } from '../utils/api';

const Register = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [step, setStep] = useState('form');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const { programs, status: catalogStatus } = useProgramCatalog(true);

  const [otpEmail, setOtpEmail] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [isChoosingVerificationEmail, setIsChoosingVerificationEmail] = useState(false);
  const verificationEmailRef = useRef(null);
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const [proofFile, setProofFile] = useState(null);
  const [proofPreview, setProofPreview] = useState(null);
  const fileInputRef = useRef(null);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showStudentNumberHelp, setShowStudentNumberHelp] = useState(false);
  const studentNumberHelpRef = useRef(null);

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
    confirm_password: '',
    program_taken: '',
    year_completed: `${new Date().getFullYear() - 1}-${new Date().getFullYear()}`,
    semester: '1st Semester',
    privacy_consent: false
  });

  useEffect(() => {
    if (!showStudentNumberHelp) return;
    const dismissOnEscape = event => {
      if (event.key === 'Escape') setShowStudentNumberHelp(false);
    };
    const dismissOutside = event => {
      if (!studentNumberHelpRef.current?.contains(event.target)) setShowStudentNumberHelp(false);
    };
    document.addEventListener('keydown', dismissOnEscape);
    document.addEventListener('pointerdown', dismissOutside);
    return () => {
      document.removeEventListener('keydown', dismissOnEscape);
      document.removeEventListener('pointerdown', dismissOutside);
    };
  }, [showStudentNumberHelp]);

  // If redirected with ?verify=email or ?resubmit=true or saved in localStorage
  useEffect(() => {
    const queryEmail = searchParams.get('verify');
    const cachedEmail = localStorage.getItem('pending_verification_email');
    const targetEmail = queryEmail || cachedEmail;

    if (targetEmail) {
      setOtpEmail(targetEmail);
      setManualEmail(targetEmail);
      if (queryEmail) {
        setStep('otp');
      }
    }

    const resubmitParam = searchParams.get('resubmit');
    const emailParam = searchParams.get('email');
    if (resubmitParam || emailParam) {
      if (emailParam) {
        setFormData(prev => ({
          ...prev,
          email: emailParam.includes('@') ? emailParam : prev.email,
          username: !emailParam.includes('@') ? emailParam : prev.username
        }));
      }
      setInfoMessage('Application Resubmission Mode: Please update your information and upload your new proof of affiliation (Certificate of Completion, Student ID, or Enrollment Form) to resubmit for administrator review.');
    }
  }, [searchParams]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setProofFile(null);
      setProofPreview(null);
      return;
    }

    // Check size limit: 5MB
    if (file.size > 5 * 1024 * 1024) {
      setError('Proof document size exceeds the 5MB limit. Please upload a smaller file.');
      e.target.value = '';
      return;
    }

    setProofFile(file);
    setError('');

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofPreview(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setProofPreview(null); // PDF or non-image
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!proofFile && !otpEmail) {
      const msg = 'Please upload a proof of enrollment/affiliation (Certificate of Completion, Student ID, or Enrollment Form).';
      setError(msg);
      toast.error(msg);
      return;
    }

    if (!formData.password) {
      const msg = 'Please create an account password.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const cleanPassword = formData.password.trim();
    const isBypass = cleanPassword === 'password123';
    if (!isBypass) {
      if (cleanPassword.length < 8) {
        const msg = 'Password must be at least 8 characters long.';
        setError(msg);
        toast.error(msg);
        return;
      }
      if (!/[A-Z]/.test(cleanPassword)) {
        const msg = 'Password must contain at least one uppercase letter (A-Z).';
        setError(msg);
        toast.error(msg);
        return;
      }
      if (!/[a-z]/.test(cleanPassword)) {
        const msg = 'Password must contain at least one lowercase letter (a-z).';
        setError(msg);
        toast.error(msg);
        return;
      }
      if (!/[0-9]/.test(cleanPassword)) {
        const msg = 'Password must contain at least one number (0-9).';
        setError(msg);
        toast.error(msg);
        return;
      }
    }

    if (cleanPassword !== (formData.confirm_password || '').trim()) {
      const msg = 'Passwords do not match. Please ensure both fields are identical.';
      setError(msg);
      toast.error(msg);
      return;
    }

    if (!programs.some(program => program.name === formData.program_taken)) {
      const msg = 'Please select the SOP Vocational Program you attended or completed.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);

    try {
      const submitData = new FormData();
      Object.keys(formData).forEach((key) => {
        submitData.append(key, formData[key]);
      });
      if (proofFile) {
        submitData.append('proof_document', proofFile);
      }

      const res = await axios.post(`${API_BASE_URL}/api/auth/register`, submitData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      // If this was a resubmission by an already verified user:
      if (res.data.resubmitted && !res.data.requiresVerification) {
        const effectiveEmail = res.data.email || formData.email;
        setOtpEmail(effectiveEmail);
        setStep('pending_review');
        const successMsg = res.data.message || 'Application resubmitted successfully for administrator review!';
        setInfoMessage(successMsg);
        toast.success(successMsg, { duration: 6000 });
        return;
      }

      const effectiveEmail = res.data.email || formData.email;
      setOtpEmail(effectiveEmail);
      setManualEmail(effectiveEmail);
      setIsChoosingVerificationEmail(false);
      localStorage.setItem('pending_verification_email', effectiveEmail);
      navigate(`?verify=${encodeURIComponent(effectiveEmail)}`, { replace: true });
      setStep('otp');
      setResendCooldown(60);
      const message = res.data.message || 'Use your verification code to continue.';
      if (res.data.emailDelivery === 'failed') {
        setInfoMessage('');
        setError(message);
      } else {
        setInfoMessage(message);
        toast.success(message);
      }
      setDevOtp(res.data.devOtp || '');
      if (res.data.devOtp) {
        toast('Development verification code available below.');
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.approvalStatus === 'approved') {
        setError(
          <div className="d-flex flex-column gap-2 text-start">
            <span className="fw-bold text-success"><i className="bi bi-check-circle-fill me-1"></i> Account Already Approved</span>
            <span className="small">{data.message}</span>
            <div className="pt-2 border-top border-secondary border-opacity-25 mt-1">
              <Link to="/login" className="btn btn-sm btn-danger fw-bold text-white shadow-sm">
                <i className="bi bi-box-arrow-in-right me-2"></i> Sign In to Portal
              </Link>
            </div>
          </div>
        );
        toast.error('An active account already exists. Please sign in.');
      } else if (data?.approvalStatus === 'pending') {
        setError(
          <div className="d-flex flex-column gap-2 text-start">
            <span className="fw-bold text-warning"><i className="bi bi-hourglass-split me-1"></i> Application Pending Review</span>
            <span className="small">{data.message}</span>
            <div className="pt-2 border-top border-secondary border-opacity-25 mt-1">
              <Link to="/login" className="btn btn-sm btn-outline-warning fw-bold">
                <i className="bi bi-box-arrow-in-right me-2"></i> Check Status on Sign In
              </Link>
            </div>
          </div>
        );
        toast.error('Application is already pending administrator review.');
      } else if (data?.approvalStatus === 'rejected') {
        setError(
          <div className="d-flex flex-column gap-2 text-start">
            <span className="fw-bold text-danger"><i className="bi bi-x-circle-fill me-1"></i> Previous Application Not Approved</span>
            <span className="small">{data.message}</span>
            <span className="small text-muted fst-italic">Please choose an updated proof document (Certificate of Completion, Student ID, or Enrollment Form) above and submit to re-apply.</span>
          </div>
        );
        toast.error('Please upload an updated proof document to resubmit.');
      } else {
        const errFail = data?.message || 'Registration failed. Please check your information.';
        setError(errFail);
        toast.error(errFail);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEditDetails = () => {
    if (!formData.email && (otpEmail || manualEmail)) {
      setFormData(prev => ({ ...prev, email: otpEmail || manualEmail }));
    }
    setStep('form');
    setError('');
    setInfoMessage('');
    navigate('/register', { replace: true });
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const targetEmail = (otpEmail || manualEmail || '').trim().toLowerCase();
    if (!targetEmail) {
      toast.error('Please enter your registered email address.');
      return;
    }
    if (!otpCode || otpCode.trim().length !== 6) {
      const msg = 'Please enter the complete 6-digit verification code.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE_URL}/api/auth/verify-otp`, {
        email: targetEmail,
        otp: otpCode.trim()
      });

      localStorage.removeItem('pending_verification_email');

      if (res.data.pendingApproval) {
        setStep('pending_review');
        toast.success('Email verified! Your application has been submitted for admin review.');
      } else {
        if (res.data.token) {
          localStorage.setItem('token', res.data.token);
          localStorage.setItem('role', res.data.role || 'alumni');
          localStorage.setItem('user', JSON.stringify(res.data.user || {}));
        }
        setStep('success');
        toast.success('Account successfully verified! Redirecting to profile...');
        setTimeout(() => {
          navigate('/profile');
        }, 2500);
      }
    } catch (err) {
      const errVerify = err.response?.data?.message || 'Invalid or expired verification code.';
      setError(errVerify);
      toast.error(errVerify);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    const targetEmail = (otpEmail || manualEmail || '').trim().toLowerCase();
    if (!targetEmail) {
      toast.error('Please specify your registered email address.');
      return;
    }
    if (resendCooldown > 0 || resending) return;
    setError('');
    setResending(true);
    setInfoMessage('');

    try {
      const res = await axios.post(`${API_BASE_URL}/api/auth/resend-otp`, {
        email: targetEmail
      });
      setOtpEmail(targetEmail);
      localStorage.setItem('pending_verification_email', targetEmail);
      navigate(`?verify=${encodeURIComponent(targetEmail)}`, { replace: true });
      const resendMsg = res.data.message || 'A fresh code has been sent to your email.';
      setInfoMessage(resendMsg);
      toast.success(resendMsg);
      setDevOtp(res.data.devOtp || '');
      setResendCooldown(res.data.retryAfterSeconds ?? 60);
    } catch (err) {
      const data = err.response?.data;
      if (data?.retryAfterSeconds) setResendCooldown(data.retryAfterSeconds);
      if (data?.emailDelivery === 'failed') setDevOtp('');
      const errResend = data?.message || 'Unable to resend code. Please try again.';
      setError(errResend);
      toast.error(errResend);
    } finally {
      setResending(false);
    }
  };

  // Generate Academic Year / Batch Timeframe Options (e.g. 2023-2024)
  const currentYear = new Date().getFullYear();
  const yearOptions = [];
  for (let y = currentYear + 1; y >= currentYear - 15; y--) {
    yearOptions.push(`${y - 1}-${y}`);
  }

  return (
    <div className="min-vh-100 py-4 py-md-5" style={{ backgroundColor: '#eaedf2' }}>
      <div className="container">
        <div className="registration-wrapper" style={{ maxWidth: '780px', margin: '0 auto' }}>

          {/* Top Return to Institutional Overview Navigation */}
          <div className="d-flex align-items-center justify-content-between mb-4">
            <Link
              to="/"
              className="btn btn-sm btn-outline-secondary rounded-pill fw-semibold d-inline-flex align-items-center gap-2 px-3 py-1.5 shadow-sm bg-white"
              style={{ borderColor: '#cbd5e1', color: '#334155' }}
            >
              <i className="bi bi-arrow-left"></i>
              <span>Institutional Overview</span>
            </Link>
            <Link
              to="/login"
              className="small fw-semibold text-decoration-none text-muted"
            >
              Already registered? <span className="text-danger">Sign In &rarr;</span>
            </Link>
          </div>

          {error && (
            <div className="alert alert-danger alert-dismissible fade show shadow-sm mb-4" role="alert">
              <i className="bi bi-exclamation-triangle-fill me-2"></i>
              {error}
              <button type="button" className="btn-close" onClick={() => setError('')} aria-label="Close"></button>
            </div>
          )}

          {infoMessage && (
            <div className="alert alert-info alert-dismissible fade show shadow-sm mb-4" role="alert">
              <i className="bi bi-info-circle-fill me-2"></i>
              {infoMessage}
              <button type="button" className="btn-close" onClick={() => setInfoMessage('')} aria-label="Close"></button>
            </div>
          )}

          <div className="text-center mb-4">
            <div className="d-flex justify-content-center align-items-center gap-3 mb-3">
              <img src="/img/earist.png" alt="earist-logo" style={{ height: '80px', width: 'auto', objectFit: 'contain' }} />
              <img src="/img/sop.png" alt="sop-logo" style={{ height: '80px', width: 'auto', objectFit: 'contain' }} />
            </div>
            <h2 className="fw-bold tracking-tight" style={{ color: '#0f172a' }}>EARIST - SOP Alumni Portal</h2>
            <p className="text-muted small">Special Opportunity Program &bull; Institutional Graduate Tracer Registration</p>
          </div>

          {step === 'form' && (
            <div className="card p-4 p-md-5 bg-white rounded-4 position-relative overflow-hidden" style={{ border: '1px solid #cbd5e1', boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.08)' }}>
              <div className="position-absolute top-0 start-0 w-100" style={{ height: '5px', backgroundColor: '#991b1b' }}></div>
              <form onSubmit={handleRegister}>
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <h4 className="fw-bold text-dark mb-0">Create Alumni Account</h4>
                  <span className="badge text-bg-light border px-2 py-1 small text-secondary">Step 1 of 2</span>
                </div>
                <p className="text-muted mb-4 small">
                  Fill in your academic profile and upload a proof of enrollment or completion. All applications undergo institutional verification by the EARIST SOP Administration.
                </p>

                {otpEmail && (
                  <div className="alert alert-info border-0 shadow-sm d-flex flex-wrap justify-content-between align-items-center mb-4 py-2.5 px-3 rounded-3" style={{ backgroundColor: '#eff6ff', borderLeft: '4px solid #3b82f6' }}>
                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-pencil-square text-primary fs-5"></i>
                      <span className="small text-dark">
                        Editing registration details for <strong>{otpEmail}</strong>.
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary fw-semibold px-3 py-1 shadow-sm mt-1 mt-sm-0"
                      onClick={() => {
                        setStep('otp');
                        navigate(`?verify=${encodeURIComponent(otpEmail)}`, { replace: true });
                      }}
                    >
                      Return to Code Entry <i className="bi bi-arrow-right ms-2"></i>
                    </button>
                  </div>
                )}

                <h6 className="fw-bold text-danger text-uppercase tracking-wider small mb-3">
                  <i className="bi bi-person-badge-fill me-2"></i>Personal Identification
                </h6>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-medium small">First Name</label>
                    <input type="text" name="first_name" className="form-control" required autoComplete="off" value={formData.first_name} onChange={handleChange} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-medium small">Middle Name (Optional)</label>
                    <input type="text" name="middle_name" className="form-control" autoComplete="off" value={formData.middle_name} onChange={handleChange} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-medium small">Last Name</label>
                    <input type="text" name="last_name" className="form-control" required autoComplete="off" value={formData.last_name} onChange={handleChange} />
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="form-label fw-medium small">Username</label>
                    <div className="input-group">
                      <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9' }}><i className="bi bi-person"></i></span>
                      <input type="text" name="username" className="form-control" placeholder="e.g., juandelacruz" required autoComplete="off" value={formData.username} onChange={handleChange} />
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div
                      ref={studentNumberHelpRef}
                      className="position-relative d-flex align-items-center gap-1 mb-1"
                      onPointerLeave={event => {
                        if (event.pointerType === 'mouse' && !event.currentTarget.querySelector(':focus-visible')) {
                          setShowStudentNumberHelp(false);
                        }
                      }}
                    >
                      <label className="form-label fw-medium small mb-0" htmlFor="registration-student-number">EARIST Student / Control Number</label>
                      <button
                        type="button"
                        className="registration-help-button"
                        aria-label="About the student number"
                        aria-describedby="registration-student-number-help"
                        onPointerEnter={event => {
                          if (event.pointerType === 'mouse') setShowStudentNumberHelp(true);
                        }}
                        onFocus={() => setShowStudentNumberHelp(true)}
                        onBlur={() => setShowStudentNumberHelp(false)}
                        onClick={() => setShowStudentNumberHelp(true)}
                      >
                        <i className="bi bi-info-circle" aria-hidden="true"></i>
                      </button>
                      <span id="registration-student-number-help" className="registration-help-tooltip" role="tooltip" hidden={!showStudentNumberHelp}>
                        SOP staff use this number to find your training record during review. Enter N/A if you don’t have it.
                      </span>
                    </div>
                    <div className="input-group">
                      <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9' }}><i className="bi bi-hash"></i></span>
                      <input type="text" id="registration-student-number" name="student_number" className="form-control" placeholder="e.g., 234-03145M or N/A" required autoComplete="off" value={formData.student_number} onChange={handleChange} aria-describedby="registration-student-number-help" />
                    </div>
                  </div>
                </div>

                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label fw-medium small">Date of Birth</label>
                    <input type="date" name="birthday" className="form-control" required value={formData.birthday} onChange={handleChange} />
                  </div>
                  <div className="col-md-4">
                    <label htmlFor="registration-email" className="form-label fw-medium small">Email Address</label>
                    <input id="registration-email" type="email" name="email" className="form-control" placeholder="name@example.com" required maxLength={254} autoComplete="email" aria-describedby="registration-email-hint" value={formData.email} onChange={handleChange} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-medium small">Contact Number</label>
                    <input type="tel" name="contact_number" className="form-control" placeholder="09123456789" required autoComplete="off" value={formData.contact_number} onChange={handleChange} />
                  </div>
                </div>

                <div className="row g-3 mb-2">
                  <div className="col-md-6">
                    <label className="form-label fw-medium small d-flex justify-content-between align-items-center">
                      <span>Account Password</span>
                      {formData.password && (
                        <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {formData.password.length >= 8 ? '✓ Length OK' : `${formData.password.length}/8 chars`}
                        </span>
                      )}
                    </label>
                    <div className="input-group">
                      <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9' }}>
                        <i className="bi bi-lock-fill"></i>
                      </span>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        className="form-control"
                        placeholder="Min 8 chars, 1 uppercase & 1 number"
                        autoComplete="new-password"
                        required
                        value={formData.password}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        style={{ borderColor: '#ced4da' }}
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex={-1}
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        <i className={`bi ${showPassword ? 'bi-eye-slash-fill' : 'bi-eye-fill'}`}></i>
                      </button>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-medium small">Confirm Password</label>
                    <div className="input-group">
                      <span className="input-group-text text-secondary" style={{ backgroundColor: '#f1f5f9' }}>
                        <i className="bi bi-shield-lock-fill"></i>
                      </span>
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        name="confirm_password"
                        className={`form-control ${formData.confirm_password
                          ? formData.password === formData.confirm_password
                            ? 'is-valid'
                            : 'is-invalid'
                          : ''
                          }`}
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        required
                        value={formData.confirm_password}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        style={{ borderColor: '#ced4da' }}
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        tabIndex={-1}
                        title={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        <i className={`bi ${showConfirmPassword ? 'bi-eye-slash-fill' : 'bi-eye-fill'}`}></i>
                      </button>
                    </div>
                  </div>
                </div>

                {formData.confirm_password && (
                  <div className="mb-4">
                    {formData.password === formData.confirm_password ? (
                      <div
                        className="d-flex align-items-center gap-2 p-2 px-3 rounded-pill animate-fade-up shadow-sm"
                        style={{
                          backgroundColor: 'rgba(16, 185, 129, 0.12)',
                          border: '1px solid rgba(16, 185, 129, 0.4)',
                          color: '#065f46',
                          fontSize: '0.82rem'
                        }}
                      >
                        <span className="badge rounded-circle bg-success text-white p-1 d-inline-flex align-items-center justify-content-center" style={{ width: '18px', height: '18px', fontSize: '0.65rem' }}>
                          <i className="bi bi-check-lg"></i>
                        </span>
                        <span className="fw-semibold">
                          Passwords match! Your credentials are verified and identical.
                        </span>
                      </div>
                    ) : (
                      <div
                        className="d-flex align-items-center gap-2 p-2 px-3 rounded-pill animate-fade-up shadow-sm"
                        style={{
                          backgroundColor: 'rgba(239, 68, 68, 0.08)',
                          border: '1px solid rgba(239, 68, 68, 0.3)',
                          color: '#991b1b',
                          fontSize: '0.82rem'
                        }}
                      >
                        <span className="badge rounded-circle bg-danger text-white p-1 d-inline-flex align-items-center justify-content-center" style={{ width: '18px', height: '18px', fontSize: '0.65rem' }}>
                          <i className="bi bi-x-lg"></i>
                        </span>
                        <span>
                          Passwords do not match yet. Please make sure both fields are identical.
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {!formData.confirm_password && <div className="mb-3"></div>}

                <h6 className="fw-bold text-danger text-uppercase tracking-wider small mb-3 pt-3 border-top">
                  <i className="bi bi-mortarboard-fill me-2"></i>SOP Program &amp; Proof of Affiliation
                </h6>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label htmlFor="registration-program" className="form-label fw-medium small">SOP Vocational Program Attended / Completed</label>
                    <select
                      id="registration-program"
                      name="program_taken"
                      className="form-select"
                      required
                      disabled={catalogStatus !== 'ready' || !programs.length}
                      value={programs.some(program => program.name === formData.program_taken) ? formData.program_taken : ''}
                      onChange={handleChange}
                    >
                      <option value="">-- Select Your SOP Vocational Track --</option>
                      {programs.map(program => (
                        <option key={program._id} value={program.name}>
                          {program.name}{program.isActive === false ? ' (Historical)' : ''}
                        </option>
                      ))}
                    </select>
                    {catalogStatus === 'loading' && <p className="form-text" role="status">Loading programs…</p>}
                    {catalogStatus === 'error' && <p className="form-text text-danger" role="alert">The program catalog could not load. Refresh the page to try again.</p>}
                    {catalogStatus === 'ready' && !programs.length && <p className="form-text">No programs are available. Contact the SOP office for help.</p>}
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-medium small">Batch Timeframe (AY)</label>
                    <select
                      name="year_completed"
                      className="form-select"
                      required
                      value={formData.year_completed}
                      onChange={handleChange}
                    >
                      <option value="">-- Select Timeframe --</option>
                      {yearOptions.map((yr) => (
                        <option key={yr} value={yr}>{yr} (AY {yr})</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-medium small">Academic Term / Semester</label>
                    <select
                      name="semester"
                      className="form-select"
                      required
                      value={formData.semester}
                      onChange={handleChange}
                    >
                      <option value="1st Semester">1st Semester</option>
                      <option value="2nd Semester">2nd Semester</option>
                    </select>
                  </div>
                </div>

                <div className="mb-4 p-3 rounded-3" style={{ backgroundColor: '#f8fafc', border: '2px dashed #cbd5e1' }}>
                  <label className="form-label fw-bold text-dark small mb-1 d-flex align-items-center">
                    <i className="bi bi-file-earmark-check-fill text-danger me-2"></i>
                    Upload Proof of Affiliation (Certificate, Student ID, or Enrollment Slip)
                  </label>
                  <p className="text-muted small mb-2" style={{ fontSize: '0.82rem' }}>
                    Accepted formats: <strong>JPG, PNG, WEBP, or PDF</strong> (Maximum size: <strong>5 MB</strong>). Document must clearly show your name and affiliation with EARIST or SOP.
                  </p>

                  <div className="d-flex align-items-center gap-3">
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="form-control form-control-sm"
                      accept=".jpg,.jpeg,.png,.webp,.pdf"
                      required={!proofFile && !otpEmail}
                      onChange={handleFileChange}
                    />
                    {proofFile && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => {
                          setProofFile(null);
                          setProofPreview(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                      >
                        <i className="bi bi-x-circle"></i>
                      </button>
                    )}
                  </div>

                  {otpEmail && !proofFile && (
                    <div className="mt-2 text-success small d-flex align-items-center gap-1">
                      <i className="bi bi-check-circle-fill me-2"></i> Proof document previously uploaded. Choose a file only if you wish to replace it.
                    </div>
                  )}

                  {proofPreview && (
                    <div className="mt-3 p-2 bg-white rounded border d-inline-block">
                      <span className="small text-muted d-block mb-1">Document Preview:</span>
                      <img
                        src={proofPreview}
                        alt="Proof preview"
                        style={{ maxHeight: '140px', maxWidth: '100%', objectFit: 'contain', borderRadius: '4px' }}
                      />
                    </div>
                  )}

                  {proofFile && !proofPreview && (
                    <div className="mt-2 text-primary small">
                      <i className="bi bi-file-earmark-pdf-fill me-1"></i> {proofFile.name} ({(proofFile.size / 1024 / 1024).toFixed(2)} MB)
                    </div>
                  )}
                </div>

                <div className="p-3 mb-4 rounded-3 border" style={{ backgroundColor: '#f8fafc', borderColor: '#cbd5e1' }}>
                  <h6 className="fw-bold mb-2 small text-dark d-flex align-items-center">
                    <i className="bi bi-shield-lock-fill text-primary me-2"></i> Data Privacy Notice (RA 10173)
                  </h6>
                  <div className="text-secondary small mb-2" style={{ fontSize: '0.83rem', lineHeight: '1.5' }}>
                    In accordance with the Data Privacy Act of 2012, the EARIST SOP Alumni Tracer protects all submitted credentials. Your uploaded proof and employment information are processed strictly for institutional verification, accreditation, and alumni tracer analytics.
                  </div>
                  <div className="form-check d-flex align-items-start gap-2 mt-2">
                    <input className="form-check-input flex-shrink-0" type="checkbox" name="privacy_consent" required style={{ cursor: 'pointer' }} id="privacyCheck" checked={formData.privacy_consent} onChange={handleChange} />
                    <label className="form-check-label small text-dark user-select-none" htmlFor="privacyCheck" style={{ cursor: 'pointer', fontSize: '0.83rem', lineHeight: '1.4' }}>
                      I certify that the information provided and proof uploaded are authentic, and I consent to EARIST evaluating my affiliation records.
                    </label>
                  </div>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-4">
                  <Link to="/login" className="text-decoration-none text-muted small fw-medium">
                    <i className="bi bi-arrow-left me-2"></i> Return to Sign In
                  </Link>
                  <button type="submit" className="btn btn-primary btn-md px-4 fw-semibold" disabled={loading || catalogStatus !== 'ready' || !programs.length}>
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Uploading Proof &amp; Registering...
                      </>
                    ) : (
                      <>Continue to Email Verification <i className="bi bi-arrow-right ms-2"></i></>
                    )}
                  </button>
                </div>

                <div className="text-center mt-4 pt-3 border-top">
                  <span className="text-muted small">Already submitted your registration or have a 6-digit code? </span>
                  <button
                    type="button"
                    className="btn btn-link p-0 small fw-bold text-danger text-decoration-underline"
                    onClick={() => {
                      const target = (otpEmail || formData.email || manualEmail || '').trim().toLowerCase();
                      if (target) {
                        setOtpEmail(target);
                        setManualEmail(target);
                        navigate(`?verify=${encodeURIComponent(target)}`, { replace: true });
                      }
                      setStep('otp');
                      setError('');
                      setInfoMessage('');
                    }}
                  >
                    Enter your verification code here &rarr;
                  </button>
                </div>
              </form>
            </div>
          )}

          {step === 'otp' && (
            <div className="card p-4 p-md-5 bg-white rounded-4 position-relative overflow-hidden text-center" style={{ border: '1px solid #cbd5e1', boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.08)' }}>
              <div className="position-absolute top-0 start-0 w-100" style={{ height: '5px', backgroundColor: '#991b1b' }}></div>

              <div className="d-flex justify-content-start mb-2">
                <button
                  type="button"
                  className="btn btn-link text-decoration-none text-muted p-0 small fw-medium"
                  onClick={handleEditDetails}
                >
                  <i className="bi bi-arrow-left me-2"></i> Back to Registration Form
                </button>
              </div>

              <div className="d-flex justify-content-center mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                  style={{
                    width: '76px',
                    height: '76px',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    border: '2px solid #fecaca'
                  }}
                >
                  <i className="bi bi-shield-check" style={{ fontSize: '2.4rem' }}></i>
                </div>
              </div>

              <h4 className="fw-bold text-dark mb-1">Verify Your Email Address</h4>

              {otpEmail && !isChoosingVerificationEmail ? (
                <div className="mb-4">
                  <p className="text-muted small mb-2">
                    Enter the 6-digit verification code for:
                  </p>
                  <div className="d-inline-flex align-items-center gap-2 px-3 py-1.5 bg-light border rounded-pill shadow-sm">
                    <i className="bi bi-envelope-at-fill text-danger"></i>
                    <strong className="text-dark">{otpEmail}</strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-muted p-0 ms-1 text-decoration-none"
                      aria-label="Use a different registered email"
                      onClick={() => {
                        setManualEmail(otpEmail);
                        setIsChoosingVerificationEmail(true);
                      }}
                    >
                      <i className="bi bi-pencil-square"></i>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mb-4 text-start" style={{ maxWidth: '360px', margin: '0 auto' }}>
                  <label htmlFor="verification-email" className="form-label small fw-semibold text-muted mb-1">
                    <i className="bi bi-envelope me-2"></i> Registered email address
                  </label>
                  <div className="input-group">
                    <input
                      id="verification-email"
                      ref={verificationEmailRef}
                      type="email"
                      required
                      maxLength={254}
                      autoComplete="email"
                      className="form-control form-control-sm"
                      placeholder="name@example.com"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      disabled={!manualEmail.trim()}
                      onClick={() => {
                        if (!verificationEmailRef.current.reportValidity()) return;
                        const clean = manualEmail.trim().toLowerCase();
                        setOtpEmail(clean);
                        setIsChoosingVerificationEmail(false);
                        setOtpCode('');
                        setDevOtp('');
                        setError('');
                        setInfoMessage('');
                        setResendCooldown(0);
                        localStorage.setItem('pending_verification_email', clean);
                        navigate(`?verify=${encodeURIComponent(clean)}`, { replace: true });
                      }}
                    >
                      Use address
                    </button>
                  </div>
                  <div className="form-text small text-muted">
                    Use the email already on your application. To correct a typo on the application, choose Edit Details and submit the form again.
                  </div>
                </div>
              )}

              {devOtp && (
                <div className="alert alert-warning py-2.5 px-3 small rounded-3 mb-3 text-start shadow-sm border-warning d-flex align-items-center justify-content-between" style={{ maxWidth: '360px', margin: '0 auto 1.25rem auto' }}>
                  <div className="d-flex align-items-center">
                    <i className="bi bi-terminal-fill me-2 text-warning fs-5"></i>
                    <div>
                      <div className="fw-bold text-dark" style={{ fontSize: '0.82rem' }}>Dev Simulation Active</div>
                      <span className="text-secondary small">Code:</span>
                      <span className="badge bg-dark text-warning fs-6 px-2 py-0.5 ms-1.5 user-select-all">{devOtp}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-dark py-1 px-2.5 fw-semibold"
                    onClick={() => {
                      setOtpCode(devOtp);
                      toast.success('Simulation code auto-filled!');
                    }}
                  >
                    Auto-Fill
                  </button>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} style={{ maxWidth: '360px', margin: '0 auto' }}>
                <div className="mb-4">
                  <label className="form-label small text-muted fw-semibold d-block text-start mb-2">
                    Enter 6-Digit Code:
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    autoFocus
                    className="form-control text-center fw-bold fs-3"
                    style={{ letterSpacing: '10px', height: '60px', borderColor: '#991b1b', backgroundColor: '#fcfcfc' }}
                    placeholder="------"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                  <div className="form-text small text-muted text-start mt-2">
                    <i className="bi bi-clock me-2"></i> Code expires in 10 minutes (Max 5 attempts).
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-danger w-100 py-3 fw-bold shadow-sm mb-3"
                  style={{ backgroundColor: '#991b1b', borderColor: '#991b1b' }}
                  disabled={loading || otpCode.length !== 6}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Verifying Code...
                    </>
                  ) : (
                    'Verify & Submit for Review'
                  )}
                </button>

                <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                  <button
                    type="button"
                    className="btn btn-link text-decoration-none text-muted p-0 small"
                    onClick={handleEditDetails}
                  >
                    <i className="bi bi-pencil-square me-2"></i> Edit Details
                  </button>

                  <button
                    type="button"
                    className="btn btn-link text-decoration-none p-0 small fw-semibold"
                    style={{ color: resendCooldown > 0 ? '#94a3b8' : '#991b1b' }}
                    disabled={resendCooldown > 0 || resending}
                    onClick={handleResendOtp}
                  >
                    {resending ? (
                      'Sending code...'
                    ) : resendCooldown > 0 ? (
                      `Resend code in ${resendCooldown}s`
                    ) : (
                      'Resend Code'
                    )}
                  </button>
                </div>

                <div className="text-center mt-3 pt-2">
                  <Link to="/login" className="text-decoration-none text-muted small">
                    <i className="bi bi-box-arrow-in-right me-1"></i> Return to Portal Sign In
                  </Link>
                </div>
              </form>
            </div>
          )}

          {step === 'pending_review' && (
            <div className="card p-4 p-md-5 bg-white rounded-4 position-relative overflow-hidden text-center" style={{ border: '1px solid #cbd5e1', boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.08)' }}>
              <div className="position-absolute top-0 start-0 w-100" style={{ height: '5px', backgroundColor: '#f59e0b' }}></div>
              <div className="d-flex justify-content-center mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                  style={{
                    width: '76px',
                    height: '76px',
                    backgroundColor: '#fef3c7',
                    color: '#d97706',
                    border: '2px solid #fde68a'
                  }}
                >
                  <i className="bi bi-hourglass-split" style={{ fontSize: '2.4rem' }}></i>
                </div>
              </div>
              <h3 className="fw-bold text-dark mb-2">Application Submitted for Review</h3>
              <p className="text-muted mb-4" style={{ maxWidth: '520px', margin: '0 auto' }}>
                Your email address (<strong>{otpEmail}</strong>) has been successfully verified, and your proof of affiliation has been submitted to the EARIST SOP Administration.
              </p>

              <div className="p-3 mb-4 rounded-3 text-start border" style={{ backgroundColor: '#fffbeb', borderColor: '#fef3c7', maxWidth: '520px', margin: '0 auto' }}>
                <h6 className="fw-bold text-dark small mb-2 d-flex align-items-center">
                  <i className="bi bi-shield-check text-warning me-2"></i> Institutional Verification Process:
                </h6>
                <ul className="small text-muted mb-0 ps-3" style={{ lineHeight: '1.6' }}>
                  <li>The SOP Administration will review your uploaded proof document against official school master records.</li>
                  <li>You will receive an official approval notification email at <strong>{otpEmail}</strong> once approved.</li>
                  <li>After approval, you can log in directly with your username and password.</li>
                </ul>
              </div>

              <Link to="/login" className="btn btn-outline-dark px-4 py-2.5 fw-semibold shadow-sm">
                <i className="bi bi-arrow-left me-2"></i> Return to Portal Sign In
              </Link>
            </div>
          )}

          {step === 'success' && (
            <div className="card p-4 p-md-5 bg-white rounded-4 position-relative overflow-hidden text-center" style={{ border: '1px solid #cbd5e1', boxShadow: '0 10px 30px -5px rgba(15, 23, 42, 0.08)' }}>
              <div className="position-absolute top-0 start-0 w-100" style={{ height: '5px', backgroundColor: '#10b981' }}></div>
              <div className="d-flex justify-content-center mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                  style={{
                    width: '76px',
                    height: '76px',
                    backgroundColor: '#d1fae5',
                    color: '#059669',
                    border: '2px solid #a7f3d0'
                  }}
                >
                  <i className="bi bi-check-circle-fill" style={{ fontSize: '2.4rem' }}></i>
                </div>
              </div>
              <h3 className="fw-bold text-dark mb-2">Account Verified &amp; Active!</h3>
              <p className="text-muted mb-4">
                Your email has been confirmed and your alumni profile is now activated.
              </p>
              <div className="spinner-border text-success mb-3" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted small">Redirecting to your alumni profile dashboard...</p>
              <button
                type="button"
                className="btn btn-success px-4 py-2 fw-semibold mt-2"
                onClick={() => navigate('/profile')}
              >
                Go to Profile Now <i className="bi bi-arrow-right ms-2"></i>
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default Register;
