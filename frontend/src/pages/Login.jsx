import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { PROGRAM_CATEGORIES, SOP_PROGRAMS_METADATA } from '../data/programsData';
import {
    getExploredPrograms,
    recordProgramExploration,
    searchProgramsWithRelevance
} from '../utils/cosineRelevance';
import { API_BASE_URL, resolveFileUrl } from '../utils/api';

const Login = () => {
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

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

    // Announcement and Program states
    const [announcements, setAnnouncements] = useState([]);
    const [activePrograms, setActivePrograms] = useState([]);
    const [currentAnnouncementIndex, setCurrentAnnouncementIndex] = useState(0);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

    // Category filter, Search query, and Program Detail Modal state
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [detailProgramModal, setDetailProgramModal] = useState(null);
    const [suggestedProgram, setSuggestedProgram] = useState(null);

    // Responsive viewport state
    const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 992 : false);
    // Institutional Mobile Drawer (Stanford / Harvard Alumni pattern)
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleResize = () => {
            setIsMobile(window.innerWidth < 992);
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Prevent background scrolling when mobile menu drawer is open
    useEffect(() => {
        if (mobileMenuOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileMenuOpen]);

    useEffect(() => {
        const explored = getExploredPrograms();
        if (explored.length > 0) {
            setSuggestedProgram(explored[0].name);
        }
        if (typeof window !== 'undefined' && window.location.search.includes('expired=1')) {
            toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }, []);

    // Multi-image navigation states for program cards and details modal
    const [cardImageIndices, setCardImageIndices] = useState({});
    const [modalImageIndex, setModalImageIndex] = useState(0);

    const handleInspectProgram = (prog, initialImgIndex = 0) => {
        setDetailProgramModal(prog);
        setModalImageIndex(initialImgIndex);
        const updated = recordProgramExploration(prog.name);
        if (updated.length > 0) {
            setSuggestedProgram(updated[0].name);
        }
    };

    // Helper for resolving multiple pictures for a program
    const getProgramImages = (prog) => {
        if (!prog) return ['/assets/sop_infographics/35.png'];
        let list = [];
        if (Array.isArray(prog.images) && prog.images.length > 0) {
            list = [...prog.images.filter(Boolean)];
        } else if (Array.isArray(prog.infographics) && prog.infographics.length > 0) {
            list = [...prog.infographics.filter(Boolean)];
        } else if (typeof prog.imagesText === 'string' && prog.imagesText.trim()) {
            list = prog.imagesText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
        } else if (typeof prog.infographic === 'string') {
            if (prog.infographic.includes(',') || prog.infographic.includes('\n')) {
                list = prog.infographic.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
            } else if (prog.infographic.trim()) {
                list = [prog.infographic.trim()];
            }
        }
        if (prog.infographic && typeof prog.infographic === 'string' && !list.includes(prog.infographic)) {
            list.unshift(prog.infographic);
        }
        list = [...new Set(list)];
        return list.length > 0 ? list : ['/assets/sop_infographics/35.png'];
    };

    // Slide animation state
    const [isMinimized, setIsMinimized] = useState(false);

    // Import leadership images
    const leaderImg1 = new URL('../assets/leaders/leader1.png', import.meta.url).href;
    const leaderImg2 = new URL('../assets/leaders/leader2.png', import.meta.url).href;
    const leaderImg3 = new URL('../assets/leaders/leader3.png', import.meta.url).href;

    // Selected Program state for immersive expansion
    const [selectedProgram, setSelectedProgram] = useState(null);
    const [selectedLeader, setSelectedLeader] = useState(null);

    // Helper for resolving infographic poster URLs (local static vs uploaded)
    const getPosterUrl = (url) => {
        if (!url) return '/assets/sop_infographics/35.png';
        return resolveFileUrl(url);
    };

    // Merge active programs from DB with rich SOP metadata
    // DB overrides allow admin replaced infographics, categories, and syllabus to reflect immediately
    const programsArray = Array.isArray(activePrograms) ? activePrograms : [];
    const displayPrograms = SOP_PROGRAMS_METADATA.map(meta => {
        const dbMatch = programsArray.find(p => p.name?.trim().toUpperCase() === meta.name.trim().toUpperCase());
        // Category resolution: use dbMatch.category if set and valid, otherwise fallback to meta.category
        const resolvedCategory = (dbMatch?.category && dbMatch.category !== 'services') ? dbMatch.category : meta.category;
        const resolvedCategoryLabel = (dbMatch?.categoryLabel && dbMatch.categoryLabel.trim()) ? dbMatch.categoryLabel : meta.categoryLabel;

        let dbImages = [];
        if (Array.isArray(dbMatch?.images) && dbMatch.images.length > 0) {
            dbImages = dbMatch.images.filter(Boolean);
        } else if (typeof dbMatch?.imagesText === 'string') {
            dbImages = dbMatch.imagesText.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
        }

        const metaImages = (Array.isArray(meta.images) && meta.images.length > 0)
            ? meta.images.filter(Boolean)
            : (meta.infographic ? [meta.infographic] : []);

        const effectiveInfographic = dbMatch?.infographic || meta.infographic;

        let resolvedImages = [];
        if (dbImages.length > 0) {
            resolvedImages = [...dbImages];
        } else {
            resolvedImages = [...metaImages];
        }

        if (effectiveInfographic && !resolvedImages.includes(effectiveInfographic)) {
            resolvedImages.unshift(effectiveInfographic);
        }
        resolvedImages = [...new Set(resolvedImages)];

        return {
            ...meta,
            _id: dbMatch?._id || meta.name,
            defaultTesdaCert: dbMatch?.defaultTesdaCert || meta.defaultTesdaCert,
            infographic: effectiveInfographic,
            images: resolvedImages,
            category: resolvedCategory,
            categoryLabel: resolvedCategoryLabel,
            workshopType: dbMatch?.workshopType || meta.workshopType,
            trainingDuration: dbMatch?.trainingDuration || meta.trainingDuration,
            whatToExpect: (dbMatch?.whatToExpect && dbMatch.whatToExpect.length > 0) ? dbMatch.whatToExpect : meta.whatToExpect,
            toolsEquipment: (dbMatch?.toolsEquipment && dbMatch.toolsEquipment.length > 0) ? dbMatch.toolsEquipment : meta.toolsEquipment,
            careerOutcomes: (dbMatch?.careerOutcomes && dbMatch.careerOutcomes.length > 0) ? dbMatch.careerOutcomes : meta.careerOutcomes,
            brief: dbMatch?.brief || meta.brief,
            details: dbMatch?.details || meta.details,
        };
    });

    // Merge any additional programs created in DB not present in static metadata
    programsArray.forEach(dbProg => {
        if (!displayPrograms.some(dp => dp.name.trim().toUpperCase() === dbProg.name?.trim().toUpperCase())) {
            let progImgs = Array.isArray(dbProg.images) && dbProg.images.length > 0
                ? [...dbProg.images.filter(Boolean)]
                : [];
            if (dbProg.infographic && !progImgs.includes(dbProg.infographic)) {
                progImgs.unshift(dbProg.infographic);
            }
            progImgs = [...new Set(progImgs)];
            if (progImgs.length === 0) {
                progImgs = ['/assets/sop_infographics/35.png'];
            }

            displayPrograms.push({
                name: dbProg.name,
                _id: dbProg._id,
                category: dbProg.category || 'services',
                categoryLabel: dbProg.categoryLabel || 'SOP Vocational',
                infographic: dbProg.infographic || progImgs[0],
                images: progImgs,
                defaultTesdaCert: dbProg.defaultTesdaCert || 'Certificate of Completion',
                workshopType: dbProg.workshopType || 'EARIST Vocational Workshop',
                trainingDuration: dbProg.trainingDuration || '160 Hours Competency-Based',
                brief: dbProg.brief || 'Vocational training program.',
                details: dbProg.details || 'Hands-on practical vocational training.',
                whatToExpect: dbProg.whatToExpect?.length ? dbProg.whatToExpect : ['Comprehensive practical workshop training', 'Industry-standard skills development'],
                toolsEquipment: dbProg.toolsEquipment?.length ? dbProg.toolsEquipment : ['Workshop Machinery', 'Laboratory Toolkits'],
                careerOutcomes: dbProg.careerOutcomes?.length ? dbProg.careerOutcomes : ['Vocational Specialist', 'Certified Technician'],
                icon: dbProg.icon || 'bi-gear-fill',
            });
        }
    });

    // Filter by category
    const categoryFiltered = selectedCategory === 'all'
        ? displayPrograms
        : displayPrograms.filter(prog => prog.category === selectedCategory);

    // Filter & Search: Cosine relevance ranking when searching (adaptive to halved words), alphabetical when browsing
    let filteredPrograms = [];
    if (searchQuery.trim()) {
        const catResults = searchProgramsWithRelevance(categoryFiltered, searchQuery);
        if (catResults.length > 0) {
            filteredPrograms = catResults;
        } else {
            // Adaptive cross-category search: if current category tab has no matches, search whole catalog
            filteredPrograms = searchProgramsWithRelevance(displayPrograms, searchQuery);
        }
    } else {
        filteredPrograms = [...categoryFiltered].sort((a, b) => a.name.trim().localeCompare(b.name.trim()));
    }


    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                }
            });
        }, { threshold: 0.1 });

        const timer = setTimeout(() => {
            document.querySelectorAll('.aos-element').forEach(el => observer.observe(el));
        }, 100);

        return () => {
            clearTimeout(timer);
            observer.disconnect();
        };
    }, [isMinimized, selectedLeader, selectedProgram, currentAnnouncementIndex]);

    // Fetch announcements and programs on mount & on window focus/visibility
    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const res = await axios.get(`${API_BASE_URL}/api/auth/announcements`);
                setAnnouncements(Array.isArray(res.data) ? res.data : []);
            } catch (err) {
                console.error("Failed to load announcements", err);
            }
        };
        const fetchPrograms = async () => {
            try {
                const res = await axios.get(`${API_BASE_URL}/api/auth/public-programs`);
                setActivePrograms(Array.isArray(res.data) ? res.data : []);
            } catch (err) {
                console.error("Failed to load programs", err);
            }
        };
        fetchAnnouncements();
        fetchPrograms();

        const handleFocus = () => {
            fetchPrograms();
            fetchAnnouncements();
        };
        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') handleFocus();
        });
        return () => {
            window.removeEventListener('focus', handleFocus);
        };
    }, []);

    // Forgot Password Resend Cooldown
    useEffect(() => {
        if (forgotCooldown <= 0) return;
        const timer = setInterval(() => {
            setForgotCooldown(prev => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [forgotCooldown]);

    const nextAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    };

    const prevAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev - 1 + announcements.length) % announcements.length);
    };

    // Mobile touch swipe handling for announcement carousel
    const touchStartXRef = useRef(0);
    const handleTouchStart = (e) => {
        touchStartXRef.current = e.touches[0].clientX;
    };
    const handleTouchEnd = (e) => {
        if (!touchStartXRef.current) return;
        const touchEndX = e.changedTouches[0].clientX;
        const diff = touchStartXRef.current - touchEndX;
        if (diff > 45) {
            nextAnnouncement();
        } else if (diff < -45) {
            prevAnnouncement();
        }
        touchStartXRef.current = 0;
    };

    // Forgot Password Request OTP
    const handleRequestForgotOtp = async (e) => {
        e.preventDefault();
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
            if (res.data.devOtp) setForgotDevOtp(res.data.devOtp);
            setForgotStep('otp');
            setForgotCooldown(60);
            toast.success(res.data.message || '6-digit reset code sent! Please check your email.');
        } catch (err) {
            const msg = err.response?.data?.message || 'Failed to dispatch reset code.';
            setForgotError(msg);
            toast.error(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    // Forgot Password Reset Submit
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
                navigate('/');
            } else {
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

    const handleScrollToLogin = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        setMobileMenuOpen(false);
        const el = document.getElementById('login-portal');
        if (el) {
            const headerOffset = 40;
            const elementPosition = el.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    };

    return (
        <div
            className="d-flex min-vh-100 flex-column flex-lg-row position-relative"
            style={{ overflow: isMobile ? 'visible' : 'hidden', height: isMobile ? 'auto' : '100vh', maxWidth: '100vw' }}
        >
            {/* White Gooey Tab (Only visible when minimized on desktop) */}
            <div
                className="gooey-tab d-none d-lg-block"
                style={{
                    top: '50%', transform: 'translateY(-50%)',
                    left: isMinimized ? 'calc(100% - 90px)' : 'calc(70% - 45px)',
                    transition: 'left 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s',
                    opacity: isMinimized ? 1 : 0
                }}
            ></div>

            {/* Floating Toggle Button (Desktop only) */}
            <button
                onClick={() => setIsMinimized(!isMinimized)}
                className="btn position-fixed rounded-circle d-none d-lg-flex align-items-center justify-content-center"
                style={{
                    width: '56px', height: '56px', zIndex: 1050,
                    top: '50%', transform: 'translateY(-50%)',
                    left: isMinimized ? 'calc(100% - 73px)' : 'calc(70% - 28px)',
                    transition: 'left 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
                    backgroundColor: '#ffc107',
                    border: '4px solid #fff',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.3)'
                }}
                title={isMinimized ? "Expand Login" : "Minimize Login"}
            >
                <i className={`bi fs-3 text-dark ${isMinimized ? 'bi-chevron-left' : 'bi-chevron-right'}`}></i>
            </button>

            {/* Institutional Fixed Header (Mobile & Tablet - Stanford/Harvard Alumni Pattern) */}
            <header
                className="d-lg-none position-fixed top-0 start-0 w-100 d-flex align-items-center justify-content-between px-3 py-2 shadow-sm sticky-header-institutional"
                style={{
                    backgroundColor: 'rgba(127, 29, 29, 0.96)',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    borderBottom: '1px solid rgba(255, 193, 7, 0.35)',
                    zIndex: 1050,
                    minHeight: '60px'
                }}
            >
                {/* Institutional Branding */}
                <div className="d-flex align-items-center gap-2 overflow-hidden me-2" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        <img src="/img/earist.png" alt="EARIST" style={{ height: '32px', width: 'auto' }} />
                        <img src="/img/sop.png" alt="SOP" style={{ height: '32px', width: 'auto' }} />
                    </div>
                    <div className="d-flex flex-column leading-none text-truncate" style={{ minWidth: 0 }}>
                        <span className="fw-bold text-white text-truncate" style={{ fontFamily: '"Playfair Display", serif', fontSize: '0.92rem', letterSpacing: '0.02em', lineHeight: 1.1 }}>
                            EARIST SOPTracer
                        </span>
                        <span className="text-warning fw-semibold text-truncate" style={{ fontSize: '0.6rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                            Alumni Portal
                        </span>
                    </div>
                </div>

                {/* Header Actions */}
                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <button
                        type="button"
                        onClick={handleScrollToLogin}
                        className="btn btn-warning text-dark fw-bold rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1 shadow-sm"
                        style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                    >
                        <i className="bi bi-box-arrow-in-right"></i>
                        <span>Sign In</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(true)}
                        className="btn btn-link text-white p-1 d-flex align-items-center justify-content-center text-decoration-none"
                        aria-label="Open Navigation Menu"
                        style={{ width: '40px', height: '40px', fontSize: '1.45rem' }}
                    >
                        <i className="bi bi-list"></i>
                    </button>
                </div>
            </header>

            {/* LEFT: Infographic Panel */}
            <div
                className={`d-flex flex-column p-4 p-md-5 position-relative ${isMinimized || isMobile ? 'overflow-auto custom-scroll' : 'overflow-hidden'}`}
                style={{
                    background: 'radial-gradient(circle at 10% 8%, rgba(250, 204, 21, 0.12) 0%, transparent 45%), radial-gradient(circle at 90% 80%, rgba(0, 0, 0, 0.35) 0%, transparent 55%), linear-gradient(rgba(153, 27, 27, 0.94), rgba(153, 27, 27, 0.94)), url("/img/bg-watermark.jpg") center top / cover no-repeat #991b1b',
                    color: '#ffffff',
                    width: isMobile ? '100%' : (isMinimized ? '100%' : '70%'),
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
                    height: isMobile ? 'auto' : '100vh',
                    minHeight: isMobile ? 'auto' : '100vh',
                    overflowY: isMinimized || isMobile ? 'auto' : 'hidden',
                    paddingTop: isMobile ? 'calc(88px + env(safe-area-inset-top, 0px))' : undefined
                }}
            >
                <div
                    className="position-relative z-1 w-100 mx-auto"
                    style={{
                        maxWidth: isMinimized ? '1040px' : '760px',
                        transition: 'max-width 0.6s',
                        paddingTop: isMobile ? 'calc(68px + env(safe-area-inset-top, 0px))' : '0px'
                    }}
                >

                    <div className="mb-4 d-flex gap-3 gap-md-4 align-items-center">
                        <img src="/img/earist.png" alt="EARIST Logo" style={{ height: isMobile ? '56px' : '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                        <img src="/img/sop.png" alt="SOP Logo" style={{ height: isMobile ? '56px' : '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                    </div>

                    <h1 className="display-4 fw-bold mb-5" style={{ fontFamily: '"Playfair Display", serif', lineHeight: '1.2', color: '#ffc107' }}>
                        Empowering the Marginalized Through Vocational <em style={{ fontStyle: 'italic', fontWeight: '900' }}>Excellence.</em>
                    </h1>

                    {/* Mobile Quick Action Link */}
                    <div className="d-lg-none mb-5 d-flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={handleScrollToLogin}
                            className="btn btn-outline-warning rounded-pill px-4 py-2 fw-semibold d-inline-flex align-items-center gap-2"
                            style={{ backdropFilter: 'blur(8px)', borderColor: 'rgba(255, 193, 7, 0.6)', color: '#ffc107', fontSize: '0.88rem' }}
                        >
                            <i className="bi bi-box-arrow-in-right"></i>
                            <span>Sign In to Alumni Portal</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMinimized(!isMinimized)}
                            className="btn btn-warning text-dark rounded-pill px-4 py-2 fw-bold d-inline-flex align-items-center gap-2 shadow-sm"
                            style={{ fontSize: '0.88rem' }}
                        >
                            <i className={`bi ${isMinimized ? 'bi-info-circle-fill' : 'bi-mortarboard-fill'}`}></i>
                            <span>{isMinimized ? 'View Overview & Mission' : 'Explore 25 Programs & Catalog'}</span>
                        </button>
                    </div>

                    {/* IMMERSIVE ANNOUNCEMENT CAROUSEL */}
                    {isMinimized && announcements.length > 0 && (() => {
                        const currentAnn = announcements[currentAnnouncementIndex];
                        return (
                            <div
                                id="announcements-section"
                                className="mb-4 mb-md-5 position-relative animate-fade-up shadow-lg overflow-hidden d-flex flex-column flex-md-row w-100"
                                style={{
                                    borderRadius: '16px',
                                    background: 'linear-gradient(135deg, #991b1b 0%, #7f1d1d 100%)',
                                    minHeight: '260px',
                                    cursor: 'pointer',
                                    border: '1px solid rgba(250, 204, 21, 0.25)',
                                    boxShadow: '0 12px 30px -8px rgba(0,0,0,0.45)'
                                }}
                                onClick={() => setSelectedAnnouncement(currentAnn)}
                                onTouchStart={handleTouchStart}
                                onTouchEnd={handleTouchEnd}
                            >
                                {/* Mobile Top Image Banner (if exists) */}
                                {currentAnn.imagePath && (
                                    <div className="d-block d-md-none w-100 position-relative overflow-hidden" style={{ height: '170px' }}>
                                        <img
                                            src={resolveFileUrl(currentAnn.imagePath)}
                                            alt={currentAnn.title}
                                            className="w-100 h-100"
                                            style={{ objectFit: 'cover' }}
                                        />
                                        <div className="position-absolute bottom-0 start-0 w-100" style={{ height: '50px', background: 'linear-gradient(to top, #7f1d1d, transparent)' }}></div>
                                    </div>
                                )}

                                {/* Content Side (100% full width on mobile, 52% on desktop) */}
                                <div
                                    className="d-flex flex-column justify-content-between position-relative w-100 flex-grow-1 announcement-content-panel"
                                    style={{
                                        zIndex: 2,
                                        padding: isMobile ? '1.5rem 1.25rem' : '2.5rem',
                                        paddingLeft: isMobile ? '1.25rem' : (announcements.length > 1 ? '5.5rem' : '2.5rem')
                                    }}
                                >
                                    <div className="d-flex align-items-center justify-content-between mb-2">
                                        <span className="badge rounded-pill text-uppercase fw-bold px-2.5 py-1" style={{ backgroundColor: 'rgba(250, 204, 21, 0.18)', color: '#facc15', border: '1px solid rgba(250, 204, 21, 0.35)', fontSize: '0.72rem', letterSpacing: '0.05em' }}>
                                            <i className="bi bi-megaphone-fill me-2"></i>Official Announcement
                                        </span>
                                        {announcements.length > 1 && (
                                            <span className="text-white-50 small fw-semibold d-md-none">
                                                {currentAnnouncementIndex + 1} of {announcements.length}
                                            </span>
                                        )}
                                    </div>

                                    <h2
                                        className="fw-bold text-white mb-2 mb-md-3"
                                        style={{
                                            fontFamily: '"Playfair Display", serif',
                                            lineHeight: '1.25',
                                            fontSize: 'clamp(1.15rem, 3.8vw, 1.85rem)'
                                        }}
                                    >
                                        {currentAnn.title}
                                    </h2>

                                    {currentAnn.content && (
                                        <p
                                            className="text-white-50 small mb-3 mb-md-4"
                                            style={{
                                                lineHeight: '1.55',
                                                display: '-webkit-box',
                                                WebkitLineClamp: 2,
                                                WebkitBoxOrient: 'vertical',
                                                overflow: 'hidden'
                                            }}
                                        >
                                            {currentAnn.content}
                                        </p>
                                    )}

                                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2.5 mt-auto pt-2">
                                        <div className="d-flex align-items-center gap-2">
                                            <button
                                                className="btn btn-warning text-dark fw-bold px-3.5 py-1.5 rounded-pill text-uppercase d-inline-flex align-items-center gap-1.5 shadow-sm"
                                                style={{ fontSize: '0.78rem', letterSpacing: '0.05em' }}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedAnnouncement(currentAnn);
                                                }}
                                            >
                                                <span>Read Full Details</span>
                                                <i className="bi bi-arrow-right"></i>
                                            </button>
                                            <span className="text-white-50 small fst-italic d-none d-lg-inline">
                                                Tap card to expand
                                            </span>
                                        </div>

                                        {/* Mobile-Only Integrated Navigator (Zero Overlap) */}
                                        {announcements.length > 1 && (
                                            <div
                                                className="d-flex d-md-none align-items-center gap-1.5 px-2.5 py-1 rounded-pill"
                                                style={{ backgroundColor: 'rgba(0,0,0,0.32)', backdropFilter: 'blur(4px)', border: '1px solid rgba(255,255,255,0.12)' }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={prevAnnouncement}
                                                    className="btn btn-sm text-white p-0 border-0 d-flex align-items-center justify-content-center"
                                                    style={{ width: '26px', height: '26px' }}
                                                    aria-label="Previous announcement"
                                                >
                                                    <i className="bi bi-chevron-left" style={{ fontSize: '0.75rem' }}></i>
                                                </button>

                                                <div className="d-flex align-items-center gap-1 px-1">
                                                    {announcements.map((_, idx) => (
                                                        <div
                                                            key={idx}
                                                            style={{
                                                                width: idx === currentAnnouncementIndex ? '14px' : '5px',
                                                                height: '5px',
                                                                borderRadius: '3px',
                                                                backgroundColor: idx === currentAnnouncementIndex ? '#facc15' : 'rgba(255,255,255,0.4)',
                                                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                                                            }}
                                                        ></div>
                                                    ))}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={nextAnnouncement}
                                                    className="btn btn-sm text-white p-0 border-0 d-flex align-items-center justify-content-center"
                                                    style={{ width: '26px', height: '26px' }}
                                                    aria-label="Next announcement"
                                                >
                                                    <i className="bi bi-chevron-right" style={{ fontSize: '0.75rem' }}></i>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Desktop Right Side: Image Cover (if exists) */}
                                {currentAnn.imagePath ? (
                                    <div
                                        className="d-none d-md-block"
                                        style={{
                                            width: '48%',
                                            flexShrink: 0,
                                            backgroundImage: `url(${resolveFileUrl(currentAnn.imagePath)})`,
                                            backgroundSize: 'cover',
                                            backgroundPosition: 'center',
                                            backgroundColor: 'rgba(0,0,0,0.15)'
                                        }}
                                    ></div>
                                ) : (
                                    <div className="d-none d-md-flex align-items-center justify-content-center" style={{ width: '45%', flexShrink: 0, backgroundColor: 'rgba(0,0,0,0.1)' }}>
                                        <i className="bi bi-megaphone text-white" style={{ fontSize: '5rem', opacity: 0.25 }}></i>
                                    </div>
                                )}

                                {/* Desktop Navigation Arrows */}
                                {announcements.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); prevAnnouncement(); }}
                                            className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0 d-none d-md-flex align-items-center justify-content-center rounded-circle"
                                            style={{ width: '42px', height: '42px', backgroundColor: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(4px)', margin: '0 12px', zIndex: 10 }}
                                            aria-label="Previous announcement"
                                        >
                                            <i className="bi bi-chevron-left fs-5"></i>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); nextAnnouncement(); }}
                                            className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0 d-none d-md-flex align-items-center justify-content-center rounded-circle"
                                            style={{ width: '42px', height: '42px', backgroundColor: 'rgba(0,0,0,0.35)', backdropFilter: 'blur(4px)', margin: '0 12px', zIndex: 10 }}
                                            aria-label="Next announcement"
                                        >
                                            <i className="bi bi-chevron-right fs-5"></i>
                                        </button>

                                        {/* Desktop Bottom Indicators */}
                                        <div
                                            className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-none d-md-flex align-items-center gap-1.5"
                                            style={{ zIndex: 10 }}
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {announcements.map((_, idx) => (
                                                <div
                                                    key={idx}
                                                    style={{
                                                        width: idx === currentAnnouncementIndex ? '20px' : '6px',
                                                        height: '6px',
                                                        borderRadius: '3px',
                                                        backgroundColor: idx === currentAnnouncementIndex ? '#facc15' : 'rgba(255,255,255,0.4)',
                                                        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                                                    }}
                                                ></div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })()}

                    {!isMinimized ? (
                        // ORIGINAL EDITORIAL LANDING VIEW WITH BRIEF DESCRIPTION
                        <div className="animate-fade-up">
                            <div className="mb-5">
                                <h4 className="fw-bold mb-3 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: 'rgba(255,255,255,0.7)' }}>About Us</h4>
                                <p className="lead fw-normal mb-4" style={{ lineHeight: '1.6', fontSize: '1.1rem', color: 'rgba(255,255,255,0.95)' }}>
                                    The <strong>Special Opportunity Program (SOP)</strong> was established by the Eulogio "Amang" Rodriguez Institute of Science and Technology (EARIST) in 1945 as a flagship extension and community development initiative.
                                </p>
                                <p className="mb-4" style={{ lineHeight: '1.7', color: 'rgba(255,255,255,0.85)' }}>
                                    Conceptualized in response to the increasing need for inclusive workforce development, it serves out-of-school youth, unemployed adults, persons with disabilities (PWDs), solo parents, and economically disadvantaged residents within the City of Manila.
                                </p>
                            </div>

                            <div className="row g-4 border-top pt-4 mb-4" style={{ borderColor: 'rgba(255,255,255,0.15) !important' }}>
                                <div className="col-md-6">
                                    <h4 className="fw-bold mb-2 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: '#ffc107' }}>Abstract of Program</h4>
                                    <p className="small mb-0" style={{ lineHeight: '1.6', color: 'rgba(255,255,255,0.8)' }}>
                                        A high-impact social innovation initiative implemented in partnership with the City Government of Manila. Delivering free, TESDA-aligned skills training to directly address urban poverty and skills mismatch.
                                    </p>
                                </div>
                                <div className="col-md-6">
                                    <h4 className="fw-bold mb-2 text-uppercase tracking-wider" style={{ fontSize: '0.85rem', letterSpacing: '0.1em', color: '#ffc107' }}>Program Rationale</h4>
                                    <p className="small mb-0" style={{ lineHeight: '1.6', color: 'rgba(255,255,255,0.8)' }}>
                                        Anchored on the principle that skills development is the fastest pathway to social mobility. Converting marginalized citizens into productive economic actors, functioning as a high-return social investment.
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        // EXPANDED SCROLLING STORYTELLING VIEW
                        <div className="mt-4 animate-fade-up">
                            {/* Floating "Back to Overview" Header Bar */}
                            <div className="d-flex align-items-center justify-content-between p-3 px-4 mb-4 rounded-4 true-glass border border-warning border-opacity-25">
                                <div className="d-flex align-items-center gap-2 text-warning fw-bold">
                                    <i className="bi bi-journal-bookmark-fill fs-5"></i>
                                    <span>Institutional Showcase &bull; 25 Programs &amp; Leadership</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsMinimized(false)}
                                    className="btn btn-outline-warning btn-sm px-3 py-1.5 rounded-pill fw-semibold d-flex align-items-center gap-2"
                                >
                                    <i className="bi bi-arrow-left"></i>
                                    <span>Back to Overview</span>
                                </button>
                            </div>

                            {/* Section 1: The Mission & History */}
                            <div className="mb-5 p-4 p-md-5 true-glass" style={{ borderLeft: '6px solid #ffc107' }}>
                                <h2 className="fw-bold mb-3" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Our Roots &amp; Mission</h2>
                                <p className="fs-5" style={{ lineHeight: '1.8', color: 'rgba(255,255,255,0.95)' }}>
                                    The <strong>Eulogio “Amang” Rodriguez Institute of Science and Technology (EARIST)</strong> established the <strong>Special Opportunity Program (SOP)</strong> in 1945 as a flagship community development initiative.
                                </p>
                                <p className="fs-6 mb-0" style={{ lineHeight: '1.8', color: 'rgba(255,255,255,0.85)' }}>
                                    Recognizing the growing demand for industry-ready workers and the barriers that prevent individuals from accessing formal education, SOP was developed as an innovative mechanism for delivering free, competency-based vocational education aligned with TESDA standards.
                                </p>
                            </div>

                            {/* Section 2: The Blueprint */}
                            <div className="mb-5 row g-4">
                                <div className="col-lg-6">
                                    <div className="h-100 p-4 p-md-5 true-glass text-center">
                                        <div className="mb-3"><i className="bi bi-journal-text fs-1 text-warning"></i></div>
                                        <h4 className="fw-bold mb-3 text-white">The Abstract</h4>
                                        <p className="mb-0 small" style={{ color: 'rgba(255,255,255,0.75)', lineHeight: '1.7' }}>
                                            Designed as a scalable government-academe-industry partnership model, delivering free, TESDA-aligned skills training to out-of-school youth, unemployed adults, persons with disabilities (PWDs), and solo parents.
                                        </p>
                                    </div>
                                </div>
                                <div className="col-lg-6">
                                    <div className="h-100 p-4 p-md-5 true-glass text-center">
                                        <div className="mb-3"><i className="bi bi-lightning-charge-fill fs-1 text-warning"></i></div>
                                        <h4 className="fw-bold mb-3 text-white">The Rationale</h4>
                                        <p className="mb-0 small" style={{ color: 'rgba(255,255,255,0.75)', lineHeight: '1.7' }}>
                                            Skills development is the fastest pathway to social mobility. By addressing unemployment through competency-based training, SOP functions as a high-return social investment rather than mere welfare.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Vision & Goals */}
                            <div className="mb-5 p-4 p-md-5 true-glass position-relative overflow-hidden" style={{ zIndex: 1 }}>
                                <h2 className="fw-bold mb-4 text-center" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Vision &amp; Strategic Goals</h2>
                                <div className="row g-4">
                                    <div className="col-md-6">
                                        <h5 className="fw-bold text-white mb-3 d-flex align-items-center">
                                            <div className="bg-warning text-dark rounded-circle d-flex align-items-center justify-content-center me-3" style={{ width: '32px', height: '32px' }}><i className="bi bi-flag-fill"></i></div>
                                            Short-Term Goals
                                        </h5>
                                        <ul className="text-white-50 ps-3 small" style={{ lineHeight: '1.9' }}>
                                            <li className="mb-2">Train &amp; TESDA-certify at least 500 beneficiaries annually.</li>
                                            <li className="mb-2">Introduce market-responsive programs and upgraded lab tools every cycle.</li>
                                            <li className="mb-2">Achieve an 85%+ National Certification passing rate.</li>
                                            <li>Strengthen industry partnerships for employment linkage.</li>
                                        </ul>
                                    </div>
                                    <div className="col-md-6">
                                        <h5 className="fw-bold text-white mb-3 d-flex align-items-center">
                                            <div className="bg-warning text-dark rounded-circle d-flex align-items-center justify-content-center me-3" style={{ width: '32px', height: '32px' }}><i className="bi bi-globe-americas"></i></div>
                                            Long-Term Goals
                                        </h5>
                                        <ul className="text-white-50 ps-3 small" style={{ lineHeight: '1.9' }}>
                                            <li className="mb-2">Institutionalize SOP as a sustainable, permanent community anchor.</li>
                                            <li className="mb-2">Expand replicability across LGUs and partner institutions nationwide.</li>
                                            <li className="mb-2">Ensure 80%+ of graduates secure gainful employment or enterprise.</li>
                                            <li>Develop a future-ready workforce for emerging digital and technical fields.</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            {/* Section 4: Leadership */}
                            <h2 className="fw-bold mb-4 text-center mt-5" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>Program Leadership</h2>
                            <div className="row g-4 mb-5 pb-3 justify-content-center">
                                {[
                                    { id: 1, name: 'Engr. ROGELIO T. MAMARADLO', role: 'EARIST President', sub: 'SOP Administrator', img: leaderImg1 },
                                    { id: 2, name: 'Prof. RENZ ROBERT E. SALVADOR', role: 'Asst. Admin (Programs)', sub: 'Dir. - Institute Review & Training', img: leaderImg2 },
                                    { id: 3, name: 'Ms. DANA J. ROLDAN', role: 'Asst. Admin (Operations)', sub: '', img: leaderImg3 }
                                ].map(leader => (
                                    <div
                                        key={leader.id}
                                        className={`transition-all ${selectedLeader === leader.id ? 'col-lg-10 col-12' : (selectedLeader ? 'd-none' : 'col-lg-4 col-md-6')}`}
                                    >
                                        <div
                                            className={`true-glass text-center position-relative ${selectedLeader === leader.id ? '' : 'p-4'}`}
                                            style={{
                                                backgroundColor: selectedLeader === leader.id ? 'transparent' : '',
                                                cursor: 'pointer',
                                            }}
                                            onClick={() => setSelectedLeader(selectedLeader === leader.id ? null : leader.id)}
                                            onMouseOver={e => { if (selectedLeader !== leader.id) e.currentTarget.style.transform = 'translateY(-5px)' }}
                                            onMouseOut={e => { if (selectedLeader !== leader.id) e.currentTarget.style.transform = 'translateY(0)' }}
                                        >
                                            {selectedLeader === leader.id && (
                                                <div className="position-absolute top-0 end-0 p-3" style={{ zIndex: 10 }}>
                                                    <i className="bi bi-x-circle-fill text-danger fs-3 shadow-sm bg-white rounded-circle" style={{ cursor: 'pointer' }}></i>
                                                </div>
                                            )}

                                            {/* Normal View */}
                                            <div style={{ display: selectedLeader === leader.id ? 'none' : 'block' }}>
                                                <div className="bg-warning bg-opacity-10 rounded-circle d-inline-flex align-items-center justify-content-center mb-4" style={{ width: '80px', height: '80px', border: '2px solid #ffc107' }}>
                                                    <i className="bi bi-person-fill text-warning fs-1"></i>
                                                </div>
                                                <h5 className="fw-bold text-white mb-2" style={{ fontFamily: '"Playfair Display", serif' }}>{leader.name}</h5>
                                                <p className="text-warning small fw-bold mb-1 text-uppercase tracking-wider">{leader.role}</p>
                                                {leader.sub && <p className="text-white-50 small mb-0">{leader.sub}</p>}
                                            </div>

                                            {/* Expanded View with Provided Card */}
                                            <div className="overflow-hidden transition-all" style={{ maxHeight: selectedLeader === leader.id ? '2000px' : '0px', opacity: selectedLeader === leader.id ? 1 : 0 }}>
                                                <img src={leader.img} alt={leader.name} className="img-fluid rounded-4 shadow-lg w-100" style={{ objectFit: 'contain' }} />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Section 5: Programs Offered (Bento Grid with Workshop Photography & Infographics) */}
                            <div id="catalog-section" className="mt-5 pt-4 border-top border-warning border-opacity-25">
                                <div className="text-center mb-4">
                                    <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-warning bg-opacity-10 text-warning mb-3 border border-warning border-opacity-25 small fw-bold text-uppercase tracking-wider">
                                        <i className="bi bi-award-fill me-2"></i> TESDA-Aligned Curriculum
                                    </div>
                                    <h2 className="fw-bold display-6 mb-3" style={{ fontFamily: '"Playfair Display", serif', color: '#ffc107' }}>
                                        Vocational Programs &amp; Workshops
                                    </h2>
                                    <p className="text-white-50 mx-auto" style={{ maxWidth: '680px', lineHeight: '1.7', fontSize: '0.95rem' }}>
                                        Explore our 25 industry-grade vocational courses. Each program features hands-on laboratory workshops, real equipment training, and official TESDA National Certification.
                                    </p>
                                </div>

                                {/* Category Filter & Alphabetical / AI Sorting Bar */}
                                {/* Category Filter Pills - Balanced Centered Layout */}
                                <div className="d-flex flex-wrap gap-2 justify-content-center mb-3">
                                    {PROGRAM_CATEGORIES.map(cat => {
                                        const count = cat.id === 'all'
                                            ? displayPrograms.length
                                            : displayPrograms.filter(p => p.category === cat.id).length;
                                        return (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                className={`category-pill ${selectedCategory === cat.id ? 'active' : ''}`}
                                                onClick={() => setSelectedCategory(cat.id)}
                                            >
                                                <i className={`bi ${cat.icon} me-2`}></i>
                                                <span>{cat.label}</span>
                                                <span className={`badge ms-2 rounded-pill ${selectedCategory === cat.id ? 'bg-dark text-warning' : 'bg-warning text-dark'}`} style={{
                                                    fontSize: '0.72rem',
                                                    padding: '0.2rem 0.5rem'
                                                }}>
                                                    {count}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Clean & Sleek Program Search Bar */}
                                <div className="mx-auto mb-4 pb-1 w-100" style={{ maxWidth: '600px' }}>
                                    <div className="position-relative d-flex align-items-center">
                                        <i className="bi bi-search position-absolute text-white ps-3" style={{ fontSize: '1rem', pointerEvents: 'none', opacity: 0.85 }}></i>
                                        <input
                                            type="text"
                                            className="form-control rounded-pill text-white ps-5 pe-5 py-2.5 program-search-input"
                                            style={{
                                                backgroundColor: 'rgba(0, 0, 0, 0.45)',
                                                borderColor: 'rgba(255, 255, 255, 0.20)',
                                                backdropFilter: 'blur(10px)',
                                                fontSize: '0.92rem',
                                                letterSpacing: '0.01em',
                                                boxShadow: '0 4px 15px rgba(0, 0, 0, 0.25)',
                                                color: '#ffffff'
                                            }}
                                            id="mobile-catalog-search"
                                            placeholder="Search programs, skills, or equipment (e.g. coding, welding, baking)..."
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                className="btn btn-link position-absolute end-0 pe-3 text-white p-0 text-decoration-none"
                                                onClick={() => setSearchQuery('')}
                                                title="Clear search"
                                            >
                                                <i className="bi bi-x-circle-fill fs-5 text-white"></i>
                                            </button>
                                        )}
                                    </div>

                                    {/* Subtle Quick Suggestion for Returning Visitors */}
                                    {suggestedProgram && !searchQuery && (
                                        <div className="d-flex align-items-center justify-content-center gap-2 mt-2" style={{ fontSize: '0.8rem' }}>
                                            <span className="text-white-50">Recently viewed:</span>
                                            <button
                                                type="button"
                                                className="btn btn-sm rounded-pill text-white fw-bold d-inline-flex align-items-center gap-1 px-2.5 py-0.5 shadow-sm"
                                                style={{
                                                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                                                    border: '1px solid rgba(255, 255, 255, 0.35)',
                                                    fontSize: '0.78rem',
                                                    color: '#ffffff'
                                                }}
                                                onClick={() => setSearchQuery(suggestedProgram)}
                                            >
                                                <span className="text-white">{suggestedProgram}</span>
                                                <i className="bi bi-arrow-up-right-square-fill text-white ms-1" style={{ fontSize: '0.72rem' }}></i>
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Program Visual Cards Grid */}
                                <div className="row g-4 mb-5 pb-4">
                                    {filteredPrograms.map((prog, idx) => {
                                        const progId = prog._id || prog.name;
                                        const progImages = getProgramImages(prog);
                                        const activeImgIndex = (cardImageIndices[progId] || 0) % progImages.length;
                                        const activeImg = progImages[activeImgIndex] || progImages[0];

                                        return (
                                            <div className="col-12 col-md-6" key={progId || idx}>
                                                <div className="program-card-v2 true-glass h-100 d-flex flex-column">
                                                    {/* Workshop Photo / Infographic Banner */}
                                                    <div
                                                        className="poster-banner-wrap position-relative"
                                                        style={{ cursor: 'pointer' }}
                                                        onClick={() => handleInspectProgram(prog, activeImgIndex)}
                                                        title="Click to inspect official poster and syllabus"
                                                    >
                                                        <img
                                                            src={getPosterUrl(activeImg)}
                                                            alt={prog.name}
                                                            className="poster-banner-img"
                                                            loading="lazy"
                                                        />
                                                        <div className="poster-banner-overlay d-flex flex-column justify-content-between p-3">
                                                            <div className="d-flex justify-content-between align-items-start">
                                                                <span className="badge bg-dark bg-opacity-75 text-warning border border-warning border-opacity-25 px-2.5 py-1.5 rounded-pill small">
                                                                    <i className={`bi ${prog.icon || 'bi-gear-fill'} me-1`}></i> {prog.categoryLabel || 'SOP Vocational'}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    className="btn btn-sm btn-light bg-opacity-90 rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                                                                    style={{ width: '32px', height: '32px' }}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleInspectProgram(prog, activeImgIndex);
                                                                    }}
                                                                    title="Zoom Poster"
                                                                >
                                                                    <i className="bi bi-arrows-fullscreen text-dark small"></i>
                                                                </button>
                                                            </div>
                                                            <div>
                                                                <span className="badge bg-black bg-opacity-60 text-white border border-white border-opacity-10 small">
                                                                    <i className="bi bi-clock-history text-warning me-1"></i>
                                                                    {prog.trainingDuration || 'Competency-Based'}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {/* Chevrons & Pagination - ONLY if 2 or more pictures (like the announcement) */}
                                                        {progImages.length > 1 && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setCardImageIndices(prev => {
                                                                            const curr = prev[progId] || 0;
                                                                            return { ...prev, [progId]: (curr - 1 + progImages.length) % progImages.length };
                                                                        });
                                                                    }}
                                                                    className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0 p-0 ps-2"
                                                                    style={{ fontSize: '1.85rem', background: 'transparent', zIndex: 15 }}
                                                                    title="Previous Poster"
                                                                >
                                                                    <i className="bi bi-chevron-left text-shadow"></i>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setCardImageIndices(prev => {
                                                                            const curr = prev[progId] || 0;
                                                                            return { ...prev, [progId]: (curr + 1) % progImages.length };
                                                                        });
                                                                    }}
                                                                    className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0 p-0 pe-2"
                                                                    style={{ fontSize: '1.85rem', background: 'transparent', zIndex: 15 }}
                                                                    title="Next Poster"
                                                                >
                                                                    <i className="bi bi-chevron-right text-shadow"></i>
                                                                </button>

                                                                {/* Bottom Dots Indicator */}
                                                                <div
                                                                    className="position-absolute bottom-0 start-50 translate-middle-x mb-2 d-flex gap-2"
                                                                    style={{ zIndex: 15 }}
                                                                >
                                                                    {progImages.map((_, i) => (
                                                                        <div
                                                                            key={i}
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setCardImageIndices(prev => ({ ...prev, [progId]: i }));
                                                                            }}
                                                                            style={{
                                                                                width: '7px',
                                                                                height: '7px',
                                                                                borderRadius: '50%',
                                                                                backgroundColor: i === activeImgIndex ? '#ffffff' : 'rgba(255,255,255,0.4)',
                                                                                transition: 'background-color 0.3s ease',
                                                                                cursor: 'pointer'
                                                                            }}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* Card Body with Balanced Spacing */}
                                                    <div className="p-4 d-flex flex-column flex-grow-1 justify-content-between">
                                                        <div className="d-flex flex-column gap-3">
                                                            <div className="d-flex align-items-start justify-content-between gap-2">
                                                                <h5 className="fw-bold text-white mb-0" style={{ fontSize: '1.05rem', letterSpacing: '0.02em', lineHeight: '1.4' }}>
                                                                    {prog.name}
                                                                </h5>
                                                            </div>

                                                            {/* TESDA Badge */}
                                                            {prog.defaultTesdaCert && (
                                                                <div>
                                                                    <span className="d-inline-flex align-items-center px-3 py-1 rounded-pill badge-tesda-gold">
                                                                        <i className="bi bi-patch-check-fill me-2"></i>
                                                                        {prog.defaultTesdaCert}
                                                                    </span>
                                                                </div>
                                                            )}

                                                            <p className="text-white-50 small mb-0" style={{ lineHeight: '1.6', fontSize: '0.88rem' }}>
                                                                {prog.brief}
                                                            </p>

                                                            {/* What to Expect in this Workshop */}
                                                            {prog.whatToExpect && prog.whatToExpect.length > 0 && (
                                                                <div className="mt-1">
                                                                    <div className="text-warning small fw-bold text-uppercase mb-2 tracking-wider" style={{ fontSize: '0.74rem' }}>
                                                                        <i className="bi bi-mortarboard-fill me-1"></i> What You Learn &amp; Practice:
                                                                    </div>
                                                                    <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                                                                        {prog.whatToExpect.slice(0, 3).map((item, i) => (
                                                                            <li key={i} className="small text-white-50 d-flex align-items-start gap-2" style={{ lineHeight: '1.45' }}>
                                                                                <i className="bi bi-check-circle-fill text-warning flex-shrink-0 mt-0.5" style={{ fontSize: '0.82rem' }}></i>
                                                                                <span>{item}</span>
                                                                            </li>
                                                                        ))}
                                                                    </ul>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* Card Actions */}
                                                        <div className="pt-3 mt-auto border-top border-white border-opacity-10 d-flex gap-2">
                                                            <button
                                                                type="button"
                                                                className="btn btn-outline-warning btn-sm w-100 fw-semibold d-flex align-items-center justify-content-center gap-2 py-2 rounded-3"
                                                                onClick={() => handleInspectProgram(prog, activeImgIndex)}
                                                            >
                                                                <i className="bi bi-info-circle"></i>
                                                                <span>Inspect Poster &amp; Curriculum</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}

                                    {filteredPrograms.length === 0 && (
                                        <div className="col-12 text-center text-white-50 py-5">
                                            <i className="bi bi-search fs-1 d-block mb-3 text-warning"></i>
                                            <h5 className="text-white fw-bold">No matching programs found</h5>
                                            <p className="small mb-3">Try searching with a different keyword like "welding", "computer", "baking", or "electrical".</p>
                                            {searchQuery && (
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-light btn-sm rounded-pill px-3"
                                                    onClick={() => setSearchQuery('')}
                                                >
                                                    Clear Search
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                </div>
            </div>

            {/* RIGHT: Login Portal */}
            <div
                id="login-portal"
                className={`position-relative d-flex align-items-center justify-content-center bg-white ${isMinimized && !isMobile ? 'p-0 overflow-hidden' : (isMobile ? 'px-3 px-sm-4 py-5' : 'p-4 p-md-5')
                    }`}
                style={{
                    width: isMobile ? '100%' : (isMinimized ? '0%' : '30%'),
                    opacity: isMinimized && !isMobile ? 0 : 1,
                    pointerEvents: isMinimized && !isMobile ? 'none' : 'auto',
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.4s ease-in-out',
                    height: isMobile ? 'auto' : '100vh',
                    minHeight: isMobile ? 'calc(100vh - 60px)' : '100vh',
                    zIndex: 10,
                    borderLeft: 'none',
                    borderTopLeftRadius: isMobile ? '24px' : '0',
                    borderTopRightRadius: isMobile ? '24px' : '0',
                    marginTop: isMobile ? '-16px' : '0',
                    boxShadow: isMobile ? '0 -14px 40px rgba(0, 0, 0, 0.28)' : 'none',
                    scrollMarginTop: 'calc(60px + env(safe-area-inset-top, 0px))'
                }}
            >
                {/* Content container - responsive, zero blowout */}
                <div style={{ width: '100%', maxWidth: '420px', transition: 'opacity 0.3s' }}>
                    {/* Native mobile drag handle */}
                    {isMobile && (
                        <div className="d-flex justify-content-center mb-3">
                            <div style={{ width: '40px', height: '4px', backgroundColor: '#cbd5e1', borderRadius: '4px' }}></div>
                        </div>
                    )}

                    <div className="mb-4 text-center text-lg-start">
                        <h2 className="fw-bold text-dark mb-1" style={{ fontFamily: '"Playfair Display", serif', fontSize: isMobile ? '1.75rem' : '2rem', letterSpacing: '-0.01em' }}>Welcome Back</h2>
                        <p className="text-muted mb-0" style={{ fontSize: '0.94rem', lineHeight: '1.5' }}>Sign in to manage your institutional track records and ATS resume.</p>
                    </div>

                    {error && (
                        <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger rounded-3 p-3 mb-4 d-flex align-items-center">
                            <i className="bi bi-exclamation-triangle-fill me-3 fs-5"></i>
                            <div className="small fw-medium">{error}</div>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="d-flex flex-column gap-4">
                        <div>
                            <label className="form-label small fw-bold text-dark text-uppercase tracking-wider" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>Username or Email</label>
                            <input
                                type="text"
                                className="form-control form-control-lg input-editorial"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="Enter username or email address"
                                required
                                style={{ fontSize: '1.1rem' }}
                            />
                        </div>

                        <div>
                            <div className="d-flex justify-content-between align-items-center mb-1">
                                <label className="form-label small fw-bold text-dark text-uppercase tracking-wider m-0" style={{ letterSpacing: '0.04em', fontSize: '0.85rem' }}>
                                    Password
                                </label>
                                <button
                                    type="button"
                                    className="btn btn-link p-0 text-decoration-none text-muted small fw-medium"
                                    onClick={() => {
                                        setShowForgotModal(true);
                                        setForgotStep('email');
                                        setForgotError('');
                                        setForgotDevOtp('');
                                    }}
                                    style={{ fontSize: '0.82rem' }}
                                >
                                    Forgot password?
                                </button>
                            </div>
                            <div className="position-relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    className="form-control form-control-lg input-editorial pe-5"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    required
                                    style={{ fontSize: '1.1rem' }}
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
                                    <i className={`bi ${showPassword ? 'bi-eye-slash-fill' : 'bi-eye-fill'} fs-5`}></i>
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn btn-lg w-100 text-white fw-bold py-3 rounded-3 mt-2 transition-all"
                            style={{ backgroundColor: '#991b1b', border: 'none', boxShadow: '0 4px 14px rgba(153, 27, 27, 0.22)', fontSize: '1.05rem', letterSpacing: '0.02em' }}
                            disabled={loading}
                        >
                            {loading ? (
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                            ) : (
                                'Access Portal'
                            )}
                        </button>
                    </form>

                    <div className="mt-4 mt-lg-5 text-center text-muted" style={{ fontSize: '0.92rem' }}>
                        Don't have an account? <Link to="/register" className="fw-bold text-decoration-none ms-1" style={{ color: '#991b1b' }}>Register your Alumni Profile</Link>
                    </div>

                </div>
            </div>

            {/* Expanded Announcement Modal */}
            {selectedAnnouncement && (
                <div
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
                    style={{ zIndex: 9999, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)' }}
                    data-bs-backdrop="static"
                    data-bs-keyboard="false"
                >
                    <div
                        className="bg-white rounded-4 overflow-hidden shadow-lg mx-3 animate-fade-up"
                        style={{ maxWidth: '640px', width: 'calc(100% - 2rem)', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {selectedAnnouncement.imagePath && (
                            <img
                                src={resolveFileUrl(selectedAnnouncement.imagePath)}
                                alt={selectedAnnouncement.title}
                                className="w-100"
                                style={{ maxHeight: '220px', minHeight: '140px', objectFit: 'cover' }}
                            />
                        )}
                        <div className="p-4 p-md-5 overflow-auto custom-scroll" style={{ flex: 1, padding: isMobile ? '1.5rem 1.25rem' : undefined }}>
                            <div className="d-flex justify-content-between align-items-start mb-3 mb-md-4">
                                <h3 className="fw-bold text-dark m-0" style={{ fontSize: 'clamp(1.15rem, 3.5vw, 1.55rem)', lineHeight: '1.3' }}>
                                    {selectedAnnouncement.title}
                                </h3>
                                <button onClick={() => setSelectedAnnouncement(null)} className="btn-close ms-2" aria-label="Close"></button>
                            </div>
                            <div className="text-muted small mb-3 mb-md-4">
                                <i className="bi bi-calendar3 me-2"></i>
                                {new Date(selectedAnnouncement.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                            </div>
                            <div className="text-secondary" style={{ lineHeight: '1.75', fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>
                                {selectedAnnouncement.content}
                            </div>
                        </div>
                        <div className="p-3 bg-light border-top d-flex flex-column flex-sm-row justify-content-end gap-2">
                            {selectedAnnouncement.actionLink && (
                                <a
                                    href={selectedAnnouncement.actionLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-primary fw-semibold px-4 d-inline-flex align-items-center justify-content-center gap-2"
                                >
                                    <span>Visit Action Link</span>
                                    <i className="bi bi-box-arrow-up-right"></i>
                                </a>
                            )}
                            <button onClick={() => setSelectedAnnouncement(null)} className="btn btn-secondary px-4 fw-medium">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Interactive Program Infographic & Curriculum Modal */}
            {detailProgramModal && (() => {
                const modalImages = getProgramImages(detailProgramModal);
                const activeModalImgIndex = modalImageIndex % modalImages.length;
                const currentModalImg = modalImages[activeModalImgIndex] || modalImages[0];

                return (
                    <div
                        className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
                        style={{ zIndex: 9999, backgroundColor: 'rgba(15, 6, 8, 0.88)', backdropFilter: 'blur(10px)' }}
                        data-bs-backdrop="static"
                        data-bs-keyboard="false"
                    >
                        <div
                            className="text-white rounded-4 overflow-hidden shadow-2xl animate-fade-up"
                            style={{
                                maxWidth: '1020px',
                                width: '100%',
                                maxHeight: '92vh',
                                display: 'flex',
                                flexDirection: 'column',
                                backgroundColor: '#2c0e12',
                                backgroundImage: 'linear-gradient(145deg, #3a121a 0%, #2c0e12 50%, #20090d 100%)',
                                border: '1.5px solid rgba(250, 204, 21, 0.35)',
                                boxShadow: '0 25px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(153, 27, 27, 0.35)'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div
                                className="p-3 px-4 border-bottom d-flex justify-content-between align-items-center flex-shrink-0"
                                style={{
                                    background: 'linear-gradient(90deg, rgba(153, 27, 27, 0.55) 0%, rgba(44, 14, 18, 0.95) 100%)',
                                    borderColor: 'rgba(250, 204, 21, 0.25)'
                                }}
                            >
                                <div className="d-flex align-items-center gap-3">
                                    <div
                                        className="rounded-circle d-flex align-items-center justify-content-center text-dark fw-bold shadow-sm flex-shrink-0"
                                        style={{
                                            width: '40px',
                                            height: '40px',
                                            backgroundColor: '#facc15',
                                            boxShadow: '0 2px 10px rgba(250, 204, 21, 0.35)'
                                        }}
                                    >
                                        <i className={`bi ${detailProgramModal.icon || 'bi-award-fill'} fs-5`}></i>
                                    </div>
                                    <div>
                                        <h5 className="fw-bold mb-0 text-white" style={{ fontFamily: '"Playfair Display", serif', letterSpacing: '0.02em' }}>
                                            {detailProgramModal.name}
                                        </h5>
                                        <span className="text-warning small fw-medium">
                                            {detailProgramModal.categoryLabel} &bull; {detailProgramModal.trainingDuration || 'Competency-Based'}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setDetailProgramModal(null)}
                                    className="btn-close btn-close-white"
                                    aria-label="Close"
                                ></button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-3 p-md-4 overflow-hidden" style={{ flex: 1, minHeight: 0 }}>
                                <div className="row g-4 h-100 align-items-stretch">
                                    {/* Left Col: Infographic Poster High-Res */}
                                    <div className="col-lg-6 d-flex flex-column h-100">
                                        <div
                                            className="d-flex flex-column align-items-center justify-content-center rounded-3 p-3 position-relative flex-grow-1"
                                            style={{
                                                backgroundColor: 'rgba(0, 0, 0, 0.45)',
                                                border: '1px solid rgba(255, 255, 255, 0.1)',
                                                minHeight: '380px'
                                            }}
                                        >
                                            <div className="position-relative w-100 h-100 d-flex align-items-center justify-content-center">
                                                <img
                                                    src={getPosterUrl(currentModalImg)}
                                                    alt={detailProgramModal.name}
                                                    className="img-fluid rounded-3 shadow-lg"
                                                    style={{ maxHeight: '62vh', objectFit: 'contain' }}
                                                />

                                                {/* Chevrons & Pagination - ONLY if 2 or more pictures (like the announcement) */}
                                                {modalImages.length > 1 && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setModalImageIndex(prev => (prev - 1 + modalImages.length) % modalImages.length);
                                                            }}
                                                            className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0 p-0 ps-3"
                                                            style={{ fontSize: '2.5rem', background: 'transparent', zIndex: 15 }}
                                                            title="Previous Poster"
                                                        >
                                                            <i className="bi bi-chevron-left text-shadow"></i>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setModalImageIndex(prev => (prev + 1) % modalImages.length);
                                                            }}
                                                            className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0 p-0 pe-3"
                                                            style={{ fontSize: '2.5rem', background: 'transparent', zIndex: 15 }}
                                                            title="Next Poster"
                                                        >
                                                            <i className="bi bi-chevron-right text-shadow"></i>
                                                        </button>

                                                        {/* Bottom Dots Indicator */}
                                                        <div
                                                            className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-2"
                                                            style={{ zIndex: 15 }}
                                                        >
                                                            {modalImages.map((_, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setModalImageIndex(idx);
                                                                    }}
                                                                    style={{
                                                                        width: '8px',
                                                                        height: '8px',
                                                                        borderRadius: '50%',
                                                                        backgroundColor: idx === activeModalImgIndex ? '#ffffff' : 'rgba(255,255,255,0.4)',
                                                                        transition: 'background-color 0.3s ease',
                                                                        cursor: 'pointer'
                                                                    }}
                                                                    title={`Poster ${idx + 1}`}
                                                                />
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                        <div className="mt-2 text-center text-white-50 small" style={{ fontSize: '0.8rem' }}>
                                            <i className="bi bi-shield-check text-warning me-1"></i>
                                            {modalImages.length > 1 ? `Poster ${activeModalImgIndex + 1} of ${modalImages.length} • ` : ''}
                                            Official EARIST Special Opportunity Program Poster
                                        </div>
                                    </div>

                                    {/* Right Col: Curriculum Breakdown & Details with Balanced Spacing */}
                                    <div className="col-lg-6 d-flex flex-column h-100" style={{ minHeight: 0 }}>
                                        <div
                                            className="d-flex flex-column gap-3 pe-lg-2 overflow-y-auto custom-scroll flex-grow-1"
                                            style={{ minHeight: 0 }}
                                        >
                                            {/* Certification Standard */}
                                            {detailProgramModal.defaultTesdaCert && (
                                                <div>
                                                    <div className="d-flex align-items-center gap-2 text-warning fw-bold mb-1">
                                                        <i className="bi bi-patch-check-fill fs-5"></i>
                                                        <span style={{ letterSpacing: '0.03em', fontSize: '0.85rem' }}>National Certification Standard</span>
                                                    </div>
                                                    <div className="text-white fw-bold fs-6">
                                                        {detailProgramModal.defaultTesdaCert}
                                                    </div>
                                                    <div className="text-white-50 small mt-1" style={{ fontSize: '0.8rem' }}>
                                                        Accredited by the Technical Education and Skills Development Authority (TESDA).
                                                    </div>
                                                </div>
                                            )}

                                            <div style={{ borderBottom: '1.5px solid rgba(255, 193, 7, 0.45)', margin: '0.75rem 0' }}></div>

                                            {/* Program Description */}
                                            <div>
                                                <h6 className="text-warning fw-bold text-uppercase small tracking-wider mb-2 d-flex align-items-center gap-2">
                                                    <i className="bi bi-file-text-fill me-2"></i> Program Description
                                                </h6>
                                                <p className="text-white text-opacity-80 small mb-0" style={{ lineHeight: '1.65', fontSize: '0.88rem' }}>
                                                    {detailProgramModal.details || detailProgramModal.brief || 'Comprehensive competency-based vocational training program designed to deliver industry-relevant practical knowledge and technical proficiency.'}
                                                </p>
                                            </div>

                                            {/* Full Hands-On Competencies */}
                                            {detailProgramModal.whatToExpect && detailProgramModal.whatToExpect.length > 0 && (
                                                <>
                                                    <div style={{ borderBottom: '1.5px solid rgba(255, 193, 7, 0.45)', margin: '0.75rem 0' }}></div>
                                                    <div>
                                                        <h6 className="text-warning fw-bold text-uppercase small tracking-wider mb-2 d-flex align-items-center gap-2">
                                                            <i className="bi bi-mortarboard-fill me-2"></i> What You Master &amp; Practice:
                                                        </h6>
                                                        <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
                                                            {detailProgramModal.whatToExpect.map((exp, i) => (
                                                                <li key={i} className="small text-white-50 d-flex align-items-start gap-2">
                                                                    <i className="bi bi-check-circle-fill text-warning flex-shrink-0 mt-0.5" style={{ fontSize: '0.82rem' }}></i>
                                                                    <span className="text-white text-opacity-80" style={{ lineHeight: '1.5' }}>{exp}</span>
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                </>
                                            )}

                                            {/* Career Outcomes */}
                                            {detailProgramModal.careerOutcomes && detailProgramModal.careerOutcomes.length > 0 && (
                                                <>
                                                    <div style={{ borderBottom: '1.5px solid rgba(255, 193, 7, 0.45)', margin: '0.75rem 0' }}></div>
                                                    <div>
                                                        <h6 className="text-warning fw-bold text-uppercase small tracking-wider mb-2 d-flex align-items-center gap-2">
                                                            <i className="bi bi-briefcase-fill me-2"></i> Target Career Pathways:
                                                        </h6>
                                                        <div className="d-flex flex-wrap gap-2">
                                                            {detailProgramModal.careerOutcomes.map((career, idxC) => (
                                                                <span
                                                                    key={idxC}
                                                                    className="badge"
                                                                    style={{
                                                                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                                                        color: '#f8fafc',
                                                                        border: '1px solid rgba(255, 255, 255, 0.15)',
                                                                        padding: '0.4rem 0.75rem',
                                                                        fontSize: '0.78rem',
                                                                        fontWeight: '500',
                                                                        borderRadius: '6px'
                                                                    }}
                                                                >
                                                                    {career}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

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
                        {/* Header */}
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

                        {/* Modal Body */}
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
                                            Enter your registered email address or username. We'll send a secure 6-digit authorization code to verify your identity.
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
                                            disabled={forgotLoading}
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
                                            <div className="text-muted small">Verification code sent to:</div>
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

                                    {/* Password Criteria Checklist */}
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

            {/* Off-Canvas Institutional Drawer (Mobile - Stanford/Harvard Alumni Pattern) */}
            {mobileMenuOpen && (
                <>
                    {/* Dimmed Backdrop */}
                    <div
                        className="position-fixed top-0 start-0 w-100 h-100"
                        style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                            backdropFilter: 'blur(6px)',
                            zIndex: 1060
                        }}
                        onClick={() => setMobileMenuOpen(false)}
                    />

                    {/* Slide-in Drawer Container */}
                    <div
                        className="position-fixed top-0 end-0 h-100 d-flex flex-column"
                        style={{
                            width: '85%',
                            maxWidth: '340px',
                            background: 'linear-gradient(180deg, #7f1d1d 0%, #991b1b 60%, #450a0a 100%)',
                            boxShadow: '-8px 0 35px rgba(0, 0, 0, 0.65)',
                            zIndex: 1065,
                            color: '#ffffff'
                        }}
                    >
                        {/* Drawer Institutional Header */}
                        <div className="p-3 d-flex align-items-center justify-content-between border-bottom" style={{ borderColor: 'rgba(255, 193, 7, 0.25)' }}>
                            <div className="d-flex align-items-center gap-2">
                                <img src="/img/earist.png" alt="EARIST" style={{ height: '32px', width: 'auto' }} />
                                <img src="/img/sop.png" alt="SOP" style={{ height: '32px', width: 'auto' }} />
                                <div className="d-flex flex-column">
                                    <span className="fw-bold text-white small" style={{ fontFamily: '"Playfair Display", serif' }}>EARIST Manila</span>
                                    <span className="text-warning text-uppercase" style={{ fontSize: '0.62rem', letterSpacing: '0.05em' }}>Special Opportunity Program</span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="btn btn-link text-white-50 p-2 text-decoration-none"
                                onClick={() => setMobileMenuOpen(false)}
                                aria-label="Close Navigation Menu"
                                style={{ fontSize: '1.25rem' }}
                            >
                                <i className="bi bi-x-lg text-white"></i>
                            </button>
                        </div>

                        {/* Drawer Nav Items */}
                        <div className="p-3 flex-grow-1 overflow-y-auto custom-scroll d-flex flex-column gap-2">
                            <div className="text-warning fw-bold text-uppercase px-2 mb-1" style={{ fontSize: '0.7rem', letterSpacing: '0.1em' }}>
                                Portal Navigation
                            </div>

                            {/* 1. Alumni Tracer Portal */}
                            <button
                                type="button"
                                onClick={handleScrollToLogin}
                                className="d-flex align-items-center gap-3 p-2.5 rounded-3 text-decoration-none text-white border-0 text-start w-100"
                                style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.12)' }}
                            >
                                <div className="rounded-circle bg-warning text-dark p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                    <i className="bi bi-box-arrow-in-right fs-5"></i>
                                </div>
                                <div className="d-flex flex-column">
                                    <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Alumni Tracer Sign In</span>
                                    <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Log in to profile, ATS &amp; tracer records</span>
                                </div>
                            </button>

                            {/* 2. New Alumni Registration */}
                            <Link
                                to="/register"
                                onClick={() => setMobileMenuOpen(false)}
                                className="d-flex align-items-center gap-3 p-2.5 rounded-3 text-decoration-none text-white"
                                style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                            >
                                <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                    <i className="bi bi-person-plus-fill fs-5"></i>
                                </div>
                                <div className="d-flex flex-column">
                                    <span className="fw-bold" style={{ fontSize: '0.92rem' }}>New Alumni Registration</span>
                                    <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Submit graduate tracer &amp; credentials</span>
                                </div>
                            </Link>

                            <div className="text-warning fw-bold text-uppercase px-2 mt-3 mb-1" style={{ fontSize: '0.7rem', letterSpacing: '0.1em' }}>
                                Academic Directory
                            </div>

                            {/* 3. Explore 25 Programs */}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMinimized(true);
                                    setMobileMenuOpen(false);
                                    setTimeout(() => {
                                        const catalog = document.getElementById('catalog-section');
                                        if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });
                                    }, 100);
                                }}
                                className="d-flex align-items-center gap-3 p-2.5 rounded-3 text-start text-white border-0 w-100"
                                style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                            >
                                <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                    <i className="bi bi-mortarboard-fill fs-5"></i>
                                </div>
                                <div className="d-flex flex-column">
                                    <span className="fw-bold" style={{ fontSize: '0.92rem' }}>25 Vocational Programs</span>
                                    <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Curriculum, syllabus &amp; TESDA standards</span>
                                </div>
                            </button>

                            {/* 4. Announcements */}
                            {announcements.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsMinimized(true);
                                        setMobileMenuOpen(false);
                                        setTimeout(() => {
                                            const ann = document.getElementById('announcements-section');
                                            if (ann) ann.scrollIntoView({ behavior: 'smooth' });
                                        }, 100);
                                    }}
                                    className="d-flex align-items-center gap-3 p-2.5 rounded-3 text-start text-white border-0 w-100"
                                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                                >
                                    <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                        <i className="bi bi-megaphone-fill fs-5"></i>
                                    </div>
                                    <div className="d-flex flex-column">
                                        <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Official Announcements</span>
                                        <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Institutional bulletins &amp; updates</span>
                                    </div>
                                </button>
                            )}

                            {/* 5. Institutional Overview */}
                            <button
                                type="button"
                                onClick={() => {
                                    setIsMinimized(false);
                                    setMobileMenuOpen(false);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="d-flex align-items-center gap-3 p-2.5 rounded-3 text-start text-white border-0 w-100"
                                style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                            >
                                <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                                    <i className="bi bi-bank2 fs-5"></i>
                                </div>
                                <div className="d-flex flex-column">
                                    <span className="fw-bold" style={{ fontSize: '0.92rem' }}>About SOP &amp; Leadership</span>
                                    <span className="text-white-50" style={{ fontSize: '0.74rem' }}>University mission &amp; executive council</span>
                                </div>
                            </button>
                        </div>

                        {/* Drawer Institutional Footer */}
                        <div className="p-3 border-top mt-auto" style={{ borderColor: 'rgba(255, 193, 7, 0.25)', backgroundColor: 'rgba(0, 0, 0, 0.2)' }}>
                            <div className="small text-white-50 mb-1" style={{ fontSize: '0.72rem' }}>
                                <i className="bi bi-geo-alt-fill text-warning me-2"></i>
                                Nagtahan St., Sampaloc, Manila, Philippines
                            </div>
                            <div className="d-flex justify-content-between align-items-center text-white-50" style={{ fontSize: '0.7rem' }}>
                                <span>EARIST • CHED / TESDA</span>
                                <span className="badge bg-warning bg-opacity-25 text-warning">v2.4 Dual-Tracer</span>
                            </div>
                        </div>
                    </div>
                </>
            )}

        </div>
    );
};

export default Login;
