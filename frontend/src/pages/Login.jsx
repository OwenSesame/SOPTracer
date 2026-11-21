import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Eye, EyeOff } from 'lucide-react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { API_BASE_URL } from '../utils/api';
import ArchitecturalLinesSvg from '../components/landing/ArchitecturalLinesSvg';

const Login = ({ isAdminMode: propIsAdminMode = false }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const fromLanding = Boolean(location.state?.fromLanding);

    const isAdminMode = Boolean(
        propIsAdminMode ||
        location.pathname.startsWith('/admin') ||
        new URLSearchParams(location.search).get('admin') === '1'
    );

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Portal wipe transition state when returning to /
    const [isReturningToLanding, setIsReturningToLanding] = useState(false);
    const transitionTimerRef = useRef(null);

    // Forgot Password Modal States
    const [showForgotModal, setShowForgotModal] = useState(false);
    const [forgotStep, setForgotStep] = useState('email'); // 'email' | 'otp'
    const [forgotIdentifier, setForgotIdentifier] = useState('');
    const [forgotEmailTarget, setForgotEmailTarget] = useState('');
    const [forgotMaskedEmail, setForgotMaskedEmail] = useState('');
    const [forgotOtp, setForgotOtp] = useState('');
    const [forgotNewPassword, setForgotNewPassword] = useState('');
    const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
    const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
    const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false);
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotError, setForgotError] = useState('');
    const [forgotDevOtp, setForgotDevOtp] = useState('');
    const [forgotCooldown, setForgotCooldown] = useState(0);

    useEffect(() => {
        if (typeof window !== 'undefined' && window.location.search.includes('expired=1')) {
            toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
            window.history.replaceState({}, document.title, window.location.pathname);
        }
        return () => {
            if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (forgotCooldown <= 0) return;
        const timer = setInterval(() => {
            setForgotCooldown(prev => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [forgotCooldown]);

    const handleBackToLanding = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (isReturningToLanding) return;

        const prefersReducedMotion = typeof window !== 'undefined'
            && window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (prefersReducedMotion) {
            navigate('/', { state: { fromLogin: true } });
            return;
        }

        setIsReturningToLanding(true);
        transitionTimerRef.current = setTimeout(() => {
            navigate('/', { state: { fromLogin: true } });
        }, 420);
    };

    const handleRequestForgotOtp = async (e) => {
        e.preventDefault();
        if (forgotLoading || forgotCooldown > 0) return;
        setForgotError('');
        if (!forgotIdentifier.trim()) {
            setForgotError('Please enter your username or registered email.');
            return;
        }

        try {
            setForgotLoading(true);
            const res = await axios.post(`${API_BASE_URL}/api/auth/forgot-password`, {
                identifier: forgotIdentifier.trim()
            });

            setForgotEmailTarget(res.data.targetEmail);
            setForgotMaskedEmail(res.data.maskedEmail);
            setForgotDevOtp(res.data.devOtp || '');
            setForgotStep('otp');
            setForgotCooldown(60);
            toast.success(res.data.message || '6-digit reset code sent! Please check your email.');
        } catch (err) {
            if (err.response?.data?.retryAfterSeconds) {
                setForgotCooldown(err.response.data.retryAfterSeconds);
            }
            const msg = err.response?.data?.message || 'Failed to dispatch reset code.';
            setForgotError(msg);
            toast.error(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleResetPasswordSubmit = async (e) => {
        e.preventDefault();
        setForgotError('');

        if (!forgotOtp.trim() || forgotOtp.trim().length !== 6) {
            setForgotError('Please enter the 6-digit verification code.');
            return;
        }

        if (forgotNewPassword.length < 8) {
            setForgotError('Password must be at least 8 characters long.');
            return;
        }

        if (!/[A-Z]/.test(forgotNewPassword) || !/[a-z]/.test(forgotNewPassword) || !/[0-9]/.test(forgotNewPassword)) {
            setForgotError('Password must include uppercase, lowercase, and numeric characters.');
            return;
        }

        if (forgotNewPassword !== forgotConfirmPassword) {
            setForgotError('Passwords do not match. Please re-enter.');
            return;
        }

        try {
            setForgotLoading(true);
            const res = await axios.post(`${API_BASE_URL}/api/auth/reset-password`, {
                email: forgotEmailTarget,
                otpCode: forgotOtp.trim(),
                newPassword: forgotNewPassword
            });

            toast.success(res.data.message || 'Password successfully updated!');
            setShowForgotModal(false);
            setUsername(forgotIdentifier);
            setPassword('');
            setForgotStep('email');
            setForgotIdentifier('');
            setForgotOtp('');
            setForgotNewPassword('');
            setForgotConfirmPassword('');
        } catch (err) {
            const msg = err.response?.data?.message || 'Error updating password. Please try again.';
            setForgotError(msg);
            toast.error(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await axios.post(`${API_BASE_URL}/api/auth/login`, {
                username: username.trim(),
                password: password.trim()
            });

            localStorage.setItem('token', res.data.token);
            localStorage.setItem('role', res.data.role);
            localStorage.setItem('user', JSON.stringify(res.data.user));

            const displayName = res.data.role === 'admin'
                ? (res.data.user?.username ? `Administrator ${res.data.user.username}` : 'Administrator')
                : (res.data.user?.firstName || res.data.user?.username || 'Alumni');

            toast.success(`Welcome back, ${displayName}!`, {
                duration: 3000,
                id: 'welcome-toast'
            });

            if (res.data.role === 'admin') {
                navigate('/admin');
            } else {
                if (isAdminMode) {
                    toast('Signed in as Alumni. Redirecting to your Alumni Profile workspace...', { icon: 'ℹ️' });
                }
                navigate('/profile');
            }
        } catch (err) {
            const data = err.response?.data;
            if (data?.requiresVerification) {
                const targetEmail = data.email || username;
                toast.error('Email verification required. Please check your inbox.');
                setError(
                    <span>
                        {data.message}{' '}
                        <Link
                            to={`/register?verify=${encodeURIComponent(targetEmail)}`}
                            className="text-danger fw-bold text-decoration-underline ms-1"
                        >
                            Enter Verification Code
                        </Link>
                    </span>
                );
            } else if (data?.approvalStatus === 'pending') {
                toast.error('Application pending administrator review.');
                setError(
                    <div className="d-flex flex-column gap-1">
                        <span className="fw-bold"><i className="bi bi-hourglass-split me-1 text-warning"></i> Application Pending Review</span>
                        <span className="small">{data.message}</span>
                    </div>
                );
            } else if (data?.approvalStatus === 'rejected') {
                toast.error('Application not approved. Please review administrator remarks.');
                setError(
                    <div className="d-flex flex-column gap-2 text-start p-1">
                        <div>
                            <span className="fw-bold text-danger d-flex align-items-center gap-1">
                                <i className="bi bi-x-circle-fill me-2"></i> Registration Not Approved
                            </span>
                            <div className="small mt-1 text-muted" style={{ lineHeight: '1.5' }}>
                                {data.message}
                            </div>
                        </div>
                        <div className="pt-2 border-top border-secondary border-opacity-25 mt-1">
                            <Link
                                to={`/register?resubmit=true&email=${encodeURIComponent(username.trim())}`}
                                className="btn btn-sm btn-danger w-100 fw-bold d-flex align-items-center justify-content-center gap-1 text-white shadow-sm"
                            >
                                <i className="bi bi-arrow-repeat me-2"></i> Resubmit Application with New Proof
                            </Link>
                        </div>
                    </div>
                );
            } else {
                const msg = data?.message || 'Invalid Credentials';
                toast.error(msg);
                setError(msg);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="d-flex flex-column flex-lg-row min-vh-100 login-split-shell position-relative bg-white overflow-x-hidden">
            {/* Desktop Yellow Toggle Straddling the Straight Crimson/White Seam */}
            <button
                type="button"
                onClick={handleBackToLanding}
                className="login-seam-btn d-none d-lg-flex"
                title="Back to Institutional Overview &amp; Directory"
                aria-label="Back to Landing Page"
            >
                <ChevronRight size={24} strokeWidth={2.5} className="text-dark" />
            </button>

            {/* LEFT CRIMSON INSTITUTIONAL STAGE (54% Desktop / Clean Top Banner Mobile) */}
            <aside className="login-split-left d-flex flex-column justify-content-between">
                <ArchitecturalLinesSvg variant="login" />

                {/* Top Navigation Back Pill & Crests */}
                <div className="position-relative z-1 d-flex align-items-center justify-content-between gap-3">
                    <button
                        type="button"
                        onClick={handleBackToLanding}
                        className="btn rounded-pill fw-semibold d-inline-flex align-items-center gap-2 text-white login-back-pill"
                    >
                        <ArrowLeft size={14} strokeWidth={2.2} />
                        <span>Institutional Overview</span>
                    </button>

                    <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <img
                            src="/img/earist.png"
                            alt="EARIST Logo"
                            className="login-crest-logo"
                        />
                        <img
                            src="/img/sop.png"
                            alt="SOP Logo"
                            className="login-crest-logo"
                        />
                    </div>
                </div>

                {/* Calm Center Institutional Stage */}
                <div className="position-relative z-1 login-middle-stage">
                    <p className="fw-semibold text-uppercase mb-0 login-eyebrow">
                        {isAdminMode ? 'EARIST • Institutional Administration' : 'EARIST • City Government of Manila'}
                    </p>

                    <h1 className="font-editorial fw-bold text-white preview-login-h1">
                        {isAdminMode ? 'SOPTracer Executive Management' : 'Special Opportunity Program Portal'}
                    </h1>

                    <p className="mb-0 login-stage-desc">
                        {isAdminMode
                            ? 'Restricted management console for institutional personnel to oversee vocational curriculum, Excel batch migrations, and verified alumni registry records.'
                            : 'Dedicated workspace for SOP graduates to update tracer outcomes, track TESDA certifications, and build ATS-ready resumes.'}
                    </p>

                    <div className="d-none d-lg-flex flex-column login-stage-bullets">
                        <div className="d-flex align-items-center" style={{ gap: '10px' }}>
                            <span className="rounded-circle flex-shrink-0" style={{ width: '6px', height: '6px', backgroundColor: '#eab308' }} />
                            <span>{isAdminMode ? 'RA 10173 Institutional Audit Logging' : 'TESDA National Certificate Verification'}</span>
                        </div>
                        <div className="d-flex align-items-center" style={{ gap: '10px' }}>
                            <span className="rounded-circle flex-shrink-0" style={{ width: '6px', height: '6px', backgroundColor: '#eab308' }} />
                            <span>{isAdminMode ? 'MCPII Algorithm & Dynamic ML Analytics' : 'Graduate Employment & Alignment Telemetry'}</span>
                        </div>
                        <div className="d-flex align-items-center" style={{ gap: '10px' }}>
                            <span className="rounded-circle flex-shrink-0" style={{ width: '6px', height: '6px', backgroundColor: '#eab308' }} />
                            <span>{isAdminMode ? 'Role-Based Executive Clearance' : 'Role-Based Alumni & Admin Access'}</span>
                        </div>
                    </div>
                </div>

                <div className="position-relative z-1 d-none d-lg-block login-left-footnote">
                    Civic TVET Extension &bull; Est. 1945
                </div>
            </aside>

            {/* RIGHT WHITE AUTHENTICATION WORKSPACE (46% Desktop) */}
            <main
                id="login-portal"
                className="login-split-right d-flex flex-column justify-content-center align-items-center"
            >
                <div className={`login-form-card ${fromLanding ? 'portal-card-settle' : 'hero-stagger-1'}`}>
                    <div>
                        {isAdminMode ? (
                            <>
                                <div className="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 px-2.5 py-1 rounded-pill mb-2 d-inline-flex align-items-center gap-1.5 small fw-bold">
                                    <i className="bi bi-shield-lock-fill"></i>
                                    <span>Administrator Security Clearance</span>
                                </div>
                                <h2 className="font-editorial fw-bold text-dark preview-login-h2">
                                    Admin Console
                                </h2>
                                <p className="mb-0 login-form-subtitle">
                                    Sign in with authorized administrator credentials to manage registry and analytics.
                                </p>
                            </>
                        ) : (
                            <>
                                <h2 className="font-editorial fw-bold text-dark preview-login-h2">
                                    Welcome Back
                                </h2>
                                <p className="mb-0 login-form-subtitle">
                                    Sign in to manage your institutional track records and ATS resume.
                                </p>
                            </>
                        )}
                    </div>

                    {error && (
                        <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger rounded-3 p-3 mb-0 d-flex align-items-center">
                            <i className="bi bi-exclamation-triangle-fill me-3 fs-5"></i>
                            <div className="small fw-medium">{error}</div>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="login-form-fields">
                        <div>
                            <label
                                htmlFor="login-username"
                                className="form-label fw-bold text-dark text-uppercase d-block login-field-label"
                            >
                                Username or Email
                            </label>
                            <input
                                id="login-username"
                                type="text"
                                className="form-control preview-login-input"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter username or email address"
                                required
                            />
                        </div>

                        <div>
                            <div className="d-flex justify-content-between align-items-center" style={{ marginBottom: 'clamp(6px, 0.45vw, 8px)' }}>
                                <label
                                    htmlFor="login-password"
                                    className="form-label fw-bold text-dark text-uppercase m-0 login-field-label"
                                >
                                    Password
                                </label>
                                <button
                                    type="button"
                                    className="btn btn-link p-0 text-decoration-none fw-medium login-forgot-link"
                                    onClick={() => {
                                        setShowForgotModal(true);
                                        setForgotStep('email');
                                        setForgotError('');
                                        setForgotDevOtp('');
                                    }}
                                    style={{ fontSize: 'clamp(12px, 0.72vw, 13px)' }}
                                >
                                    Forgot password?
                                </button>
                            </div>
                            <div className="position-relative">
                                <input
                                    id="login-password"
                                    type={showPassword ? 'text' : 'password'}
                                    className="form-control preview-login-input has-toggle"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    required
                                />
                                <button
                                    type="button"
                                    className="btn btn-link position-absolute end-0 top-50 translate-middle-y text-muted p-2 me-1"
                                    style={{ zIndex: 5, textDecoration: 'none' }}
                                    onClick={() => setShowPassword(!showPassword)}
                                    tabIndex={-1}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    title={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff size={18} strokeWidth={2} /> : <Eye size={18} strokeWidth={2} />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn w-100 text-white fw-bold portal-submit-btn"
                            style={{
                                backgroundColor: '#991b1b',
                                border: 'none',
                                borderRadius: '12px',
                                boxShadow: '0 4px 14px rgba(153, 27, 27, 0.24)'
                            }}
                            disabled={loading}
                        >
                            {loading ? (
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                            ) : (
                                'Access Portal'
                            )}
                        </button>
                    </form>

                    <div className="border-top text-center login-form-footer">
                        {isAdminMode ? (
                            <div className="d-flex flex-column gap-2">
                                <span className="small text-muted">
                                    <i className="bi bi-shield-check text-success me-1"></i> Authorized Administrative Session
                                </span>
                                <Link to="/login" className="fw-semibold text-decoration-none small text-secondary">
                                    <i className="bi bi-arrow-left me-1"></i> Return to Alumni Portal Sign In
                                </Link>
                            </div>
                        ) : (
                            <div className="d-flex flex-column gap-2">
                                <div>
                                    Don&apos;t have an account?{' '}
                                    <Link to="/register" className="fw-bold text-decoration-none d-inline-block" style={{ color: '#991b1b' }}>
                                        Register your Alumni Profile
                                    </Link>
                                </div>
                                <Link to="/claim-account" className="small fw-semibold text-danger">Claim an imported alumni account</Link>
                                <div className="pt-2 border-top border-light">
                                    <Link to="/admin/login" className="text-muted small text-decoration-none d-inline-flex align-items-center gap-1.5" title="Access Administrative Console">
                                        <i className="bi bi-shield-lock-fill text-danger"></i>
                                        <span>Administrator Access Portal</span>
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Forgot / Reset Password Modal */}
            {showForgotModal && (
                <div
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
                    style={{ zIndex: 10000, backgroundColor: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(8px)' }}
                >
                    <div
                        className="bg-white rounded-4 shadow-2xl overflow-hidden border border-white border-opacity-20 animate-fade-up"
                        style={{ maxWidth: '480px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}
                    >
                        <div className="p-4 text-white d-flex justify-content-between align-items-center" style={{ background: 'linear-gradient(135deg, #991b1b 0%, #7f1d1d 100%)' }}>
                            <div className="d-flex align-items-center gap-3">
                                <div className="rounded-circle bg-white bg-opacity-20 p-2 d-flex align-items-center justify-content-center" style={{ width: '42px', height: '42px' }}>
                                    <i className="bi bi-shield-lock-fill fs-5 text-warning"></i>
                                </div>
                                <div>
                                    <h5 className="fw-bold m-0 lh-1">Account Recovery</h5>
                                    <small className="text-white-50">SOPTracer Self-Service Password Reset</small>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn-close btn-close-white"
                                onClick={() => setShowForgotModal(false)}
                                aria-label="Close"
                            ></button>
                        </div>

                        <div className="p-4">
                            {forgotError && (
                                <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger rounded-3 py-2 px-3 mb-3 d-flex align-items-center gap-2 small">
                                    <i className="bi bi-exclamation-circle-fill flex-shrink-0"></i>
                                    <div>{forgotError}</div>
                                </div>
                            )}

                            {forgotStep === 'email' ? (
                                <form onSubmit={handleRequestForgotOtp} className="d-flex flex-column gap-3">
                                    <div>
                                        <p className="text-muted small mb-3">
                                            Enter your registered email address or username. We&apos;ll send a secure 6-digit authorization code to verify your identity.
                                        </p>
                                        <label className="form-label small fw-bold text-uppercase tracking-wider text-muted">
                                            Username or Email
                                        </label>
                                        <div className="input-group">
                                            <span className="input-group-text bg-light border-end-0 text-muted">
                                                <i className="bi bi-person-fill"></i>
                                            </span>
                                            <input
                                                type="text"
                                                className="form-control border-start-0 ps-0"
                                                value={forgotIdentifier}
                                                onChange={(e) => setForgotIdentifier(e.target.value)}
                                                placeholder="e.g. maria.santos or maria@gmail.com"
                                                required
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    <div className="d-flex gap-2 pt-2">
                                        <button
                                            type="button"
                                            className="btn btn-light flex-grow-1 fw-semibold text-muted py-2.5 rounded-3"
                                            onClick={() => setShowForgotModal(false)}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn text-white fw-bold flex-grow-1 py-2.5 rounded-3 shadow-sm d-flex align-items-center justify-content-center gap-2"
                                            style={{ backgroundColor: '#991b1b' }}
                                            disabled={forgotLoading || forgotCooldown > 0}
                                        >
                                            {forgotLoading ? (
                                                <>
                                                    <span className="spinner-border spinner-border-sm" role="status"></span>
                                                    <span>Sending Code...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>Send Reset Code</span>
                                                    <i className="bi bi-arrow-right"></i>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={handleResetPasswordSubmit} className="d-flex flex-column gap-3">
                                    <div className="bg-light p-3 rounded-3 border d-flex align-items-center justify-content-between">
                                        <div>
                                            <div className="text-muted small">Email for this password reset:</div>
                                            <div className="fw-bold text-dark">{forgotMaskedEmail || forgotEmailTarget}</div>
                                        </div>
                                        <button
                                            type="button"
                                            className="btn btn-sm btn-outline-secondary py-1 px-2"
                                            onClick={() => setForgotStep('email')}
                                        >
                                            Change
                                        </button>
                                    </div>

                                    {forgotDevOtp && (
                                        <div className="alert alert-warning py-2 px-3 small border-0 bg-warning bg-opacity-25 rounded-3 d-flex align-items-center justify-content-between">
                                            <span>
                                                <i className="bi bi-terminal-fill me-2"></i> Dev Code: <strong>{forgotDevOtp}</strong>
                                            </span>
                                            <button
                                                type="button"
                                                className="btn btn-link p-0 text-dark fw-bold text-decoration-none small"
                                                onClick={() => setForgotOtp(forgotDevOtp)}
                                            >
                                                Auto-fill
                                            </button>
                                        </div>
                                    )}

                                    <div>
                                        <label className="form-label small fw-bold text-uppercase tracking-wider text-muted d-flex justify-content-between">
                                            <span>6-Digit Verification Code</span>
                                            <button
                                                type="button"
                                                className="btn btn-link p-0 text-decoration-none small text-danger"
                                                disabled={forgotCooldown > 0 || forgotLoading}
                                                onClick={handleRequestForgotOtp}
                                            >
                                                {forgotCooldown > 0 ? `Resend in ${forgotCooldown}s` : 'Resend Code'}
                                            </button>
                                        </label>
                                        <input
                                            type="text"
                                            maxLength="6"
                                            className="form-control text-center fw-bold fs-4 py-2 letter-spacing-2"
                                            style={{ letterSpacing: '8px', fontFamily: 'monospace' }}
                                            value={forgotOtp}
                                            onChange={(e) => setForgotOtp(e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="------"
                                            required
                                            autoFocus
                                        />
                                    </div>

                                    <div>
                                        <label className="form-label small fw-bold text-uppercase tracking-wider text-muted">
                                            New Password
                                        </label>
                                        <div className="input-group">
                                            <input
                                                type={showForgotNewPassword ? 'text' : 'password'}
                                                className="form-control border-end-0"
                                                value={forgotNewPassword}
                                                onChange={(e) => setForgotNewPassword(e.target.value)}
                                                placeholder="At least 8 chars, 1 uppercase, 1 digit"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary border-start-0"
                                                onClick={() => setShowForgotNewPassword(!showForgotNewPassword)}
                                                tabIndex={-1}
                                                title={showForgotNewPassword ? 'Hide password' : 'Show password'}
                                            >
                                                <i className={`bi bi-eye${showForgotNewPassword ? '-slash' : ''}`}></i>
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="form-label small fw-bold text-uppercase tracking-wider text-muted">
                                            Confirm New Password
                                        </label>
                                        <div className="input-group">
                                            <input
                                                type={showForgotConfirmPassword ? 'text' : 'password'}
                                                className="form-control"
                                                value={forgotConfirmPassword}
                                                onChange={(e) => setForgotConfirmPassword(e.target.value)}
                                                placeholder="Re-enter new password"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="btn btn-outline-secondary"
                                                onClick={() => setShowForgotConfirmPassword(!showForgotConfirmPassword)}
                                                tabIndex={-1}
                                                title={showForgotConfirmPassword ? 'Hide password' : 'Show password'}
                                            >
                                                <i className={`bi bi-eye${showForgotConfirmPassword ? '-slash' : ''}`}></i>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="bg-light p-2.5 rounded-3 border small">
                                        <div className="fw-semibold text-muted mb-1" style={{ fontSize: '0.75rem' }}>PASSWORD STRENGTH CRITERIA:</div>
                                        <div className="d-flex flex-wrap gap-2" style={{ fontSize: '0.78rem' }}>
                                            <span className={forgotNewPassword.length >= 8 ? 'text-success fw-bold' : 'text-muted'}>
                                                <i className={`bi bi-${forgotNewPassword.length >= 8 ? 'check-circle-fill' : 'circle'} me-1`}></i>8+ Chars
                                            </span>
                                            <span className={/[A-Z]/.test(forgotNewPassword) ? 'text-success fw-bold' : 'text-muted'}>
                                                <i className={`bi bi-${/[A-Z]/.test(forgotNewPassword) ? 'check-circle-fill' : 'circle'} me-1`}></i>Uppercase
                                            </span>
                                            <span className={/[a-z]/.test(forgotNewPassword) ? 'text-success fw-bold' : 'text-muted'}>
                                                <i className={`bi bi-${/[a-z]/.test(forgotNewPassword) ? 'check-circle-fill' : 'circle'} me-1`}></i>Lowercase
                                            </span>
                                            <span className={/[0-9]/.test(forgotNewPassword) ? 'text-success fw-bold' : 'text-muted'}>
                                                <i className={`bi bi-${/[0-9]/.test(forgotNewPassword) ? 'check-circle-fill' : 'circle'} me-1`}></i>Number
                                            </span>
                                        </div>
                                    </div>

                                    <div className="d-flex gap-2 pt-2">
                                        <button
                                            type="button"
                                            className="btn btn-light flex-grow-1 fw-semibold text-muted py-2.5 rounded-3"
                                            onClick={() => setForgotStep('email')}
                                        >
                                            Back
                                        </button>
                                        <button
                                            type="submit"
                                            className="btn text-white fw-bold flex-grow-1 py-2.5 rounded-3 shadow-sm d-flex align-items-center justify-content-center gap-2"
                                            style={{ backgroundColor: '#991b1b' }}
                                            disabled={forgotLoading}
                                        >
                                            {forgotLoading ? (
                                                <>
                                                    <span className="spinner-border spinner-border-sm" role="status"></span>
                                                    <span>Updating...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>Reset Password</span>
                                                    <i className="bi bi-check2-circle"></i>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Smooth Portal Wipe Transition Sheet Back to Landing */}
            {isReturningToLanding && <div className="portal-curtain-to-landing" aria-hidden="true" />}
        </div>
    );
};

export default Login;
