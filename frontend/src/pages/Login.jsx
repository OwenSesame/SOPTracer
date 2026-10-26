import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { PROGRAM_CATEGORIES, SOP_PROGRAMS_METADATA } from '../data/programsData';
import {
    getExploredPrograms,
    recordProgramExploration,
    searchProgramsWithRelevance
} from '../utils/cosineRelevance';

const Login = () => {
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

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

    useEffect(() => {
        const explored = getExploredPrograms();
        if (explored.length > 0) {
            setSuggestedProgram(explored[0].name);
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
        if (url.startsWith('/uploads')) return `http://localhost:5000${url}`;
        return url;
    };

    // Merge active programs from DB with rich SOP metadata
    // DB overrides allow admin replaced infographics, categories, and syllabus to reflect immediately
    const displayPrograms = SOP_PROGRAMS_METADATA.map(meta => {
        const dbMatch = activePrograms.find(p => p.name?.trim().toUpperCase() === meta.name.trim().toUpperCase());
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
    activePrograms.forEach(dbProg => {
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
                const res = await axios.get('http://localhost:5000/api/auth/announcements');
                setAnnouncements(res.data);
            } catch (err) {
                console.error("Failed to load announcements", err);
            }
        };
        const fetchPrograms = async () => {
            try {
                const res = await axios.get('http://localhost:5000/api/auth/public-programs');
                setActivePrograms(res.data);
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

    const nextAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    };

    const prevAnnouncement = () => {
        setCurrentAnnouncementIndex((prev) => (prev - 1 + announcements.length) % announcements.length);
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const res = await axios.post('http://localhost:5000/api/auth/login', {
                username: username.trim(),
                password: password.trim()
            });

            localStorage.setItem('token', res.data.token);
            localStorage.setItem('role', res.data.role);
            localStorage.setItem('user', JSON.stringify(res.data.user));

            toast.success(`Welcome back, ${res.data.user?.firstName || 'Alumni'}!`, {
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
                    <div className="d-flex flex-column gap-1">
                        <span className="fw-bold"><i className="bi bi-x-circle-fill me-1 text-danger"></i> Application Not Approved</span>
                        <span className="small">{data.message}</span>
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
        <div className="d-flex min-vh-100 flex-column flex-lg-row overflow-hidden position-relative">

            {/* White Gooey Tab (Only visible when minimized) */}
            <div
                className="gooey-tab d-none d-lg-block"
                style={{
                    top: '50%', transform: 'translateY(-50%)',
                    left: isMinimized ? 'calc(100% - 90px)' : 'calc(70% - 45px)',
                    transition: 'left 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s',
                    opacity: isMinimized ? 1 : 0
                }}
            ></div>

            {/* Floating Toggle Button */}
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
                    boxShadow: '0 4px 15px rgba(0,0,0,0.3)' /* Full shadow to highlight the white border against both backgrounds */
                }}
                title={isMinimized ? "Expand Login" : "Minimize Login"}
            >
                <i className={`bi fs-3 text-dark ${isMinimized ? 'bi-chevron-left' : 'bi-chevron-right'}`}></i>
            </button>

            {/* LEFT: Infographic Panel */}
            <div
                className="d-flex flex-column p-4 p-md-5 position-relative overflow-auto custom-scroll"
                style={{
                    background: 'radial-gradient(circle at 10% 8%, rgba(250, 204, 21, 0.12) 0%, transparent 45%), radial-gradient(circle at 90% 80%, rgba(0, 0, 0, 0.35) 0%, transparent 55%), linear-gradient(rgba(153, 27, 27, 0.94), rgba(153, 27, 27, 0.94)), url("/img/bg-watermark.jpg") center top / cover no-repeat #991b1b',
                    color: '#ffffff',
                    width: window.innerWidth >= 992 ? (isMinimized ? '100%' : '70%') : '100%',
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1)',
                    height: '100vh'
                }}
            >
                <div className="position-relative z-1 w-100 mx-auto" style={{ maxWidth: isMinimized ? '1040px' : '760px', transition: 'max-width 0.6s' }}>

                    <div className="mb-4 d-flex gap-4 align-items-center">
                        <img src="/img/earist.png" alt="EARIST Logo" style={{ height: '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                        <img src="/img/sop.png" alt="SOP Logo" style={{ height: '70px', width: 'auto', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))' }} />
                    </div>

                    <h1 className="display-4 fw-bold mb-5" style={{ fontFamily: '"Playfair Display", serif', lineHeight: '1.2', color: '#ffc107' }}>
                        Empowering the Marginalized Through Vocational <em style={{ fontStyle: 'italic', fontWeight: '900' }}>Excellence.</em>
                    </h1>

                    {/* IMMERSIVE ANNOUNCEMENT CAROUSEL */}
                    {isMinimized && announcements.length > 0 && (
                        <div
                            className="mb-5 position-relative animate-fade-up shadow-lg overflow-hidden d-flex flex-column flex-md-row w-100"
                            style={{ borderRadius: '15px', backgroundColor: '#d32f2f', minHeight: '320px', cursor: 'pointer' }}
                            onClick={() => {
                                setSelectedAnnouncement(announcements[currentAnnouncementIndex]);
                            }}
                        >
                            {/* Left Side: Content */}
                            <div className="p-4 p-md-5 d-flex flex-column justify-content-center position-relative flex-grow-1" style={{ width: announcements[currentAnnouncementIndex].imagePath ? '45%' : '100%', zIndex: 2 }}>
                                <span className="text-white-50 small fw-bold text-uppercase tracking-wider mb-2 d-block"><i className="bi bi-bell-fill me-2 text-warning"></i>Official Announcement</span>
                                <h2 className="fw-bold text-white mb-4" style={{ fontFamily: '"Playfair Display", serif', textTransform: 'uppercase', lineHeight: '1.2' }}>
                                    {announcements[currentAnnouncementIndex].title}
                                </h2>

                                <div>
                                    <button
                                        className="btn btn-outline-light rounded-0 fw-bold px-4 py-2 text-uppercase"
                                        style={{ letterSpacing: '1px', border: '2px solid #fff' }}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedAnnouncement(announcements[currentAnnouncementIndex]);
                                        }}
                                    >
                                        Read Full Announcement
                                    </button>
                                </div>
                            </div>

                            {/* Right Side: Image (if exists) */}
                            {announcements[currentAnnouncementIndex].imagePath ? (
                                <div
                                    className="d-none d-md-block"
                                    style={{
                                        width: '55%',
                                        flexShrink: 0,
                                        backgroundImage: `url(${announcements[currentAnnouncementIndex].imagePath})`,
                                        backgroundSize: 'cover',
                                        backgroundPosition: 'center',
                                        backgroundColor: 'rgba(0,0,0,0.1)'
                                    }}
                                ></div>
                            ) : (
                                <div className="d-none d-md-flex align-items-center justify-content-center" style={{ width: '55%', flexShrink: 0, backgroundColor: 'rgba(0,0,0,0.1)' }}>
                                    <i className="bi bi-megaphone text-white" style={{ fontSize: '6rem', opacity: 0.3 }}></i>
                                </div>
                            )}

                            {/* Chevrons & Pagination */}
                            {announcements.length > 1 && (
                                <>
                                    <button onClick={(e) => { e.stopPropagation(); prevAnnouncement(); }} className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0" style={{ fontSize: '2rem', background: 'transparent', zIndex: 10 }}><i className="bi bi-chevron-left text-shadow"></i></button>
                                    <button onClick={(e) => { e.stopPropagation(); nextAnnouncement(); }} className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0" style={{ fontSize: '2rem', background: 'transparent', zIndex: 10 }}><i className="bi bi-chevron-right text-shadow"></i></button>

                                    <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-2" style={{ zIndex: 10 }}>
                                        {announcements.map((_, idx) => (
                                            <div key={idx} style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: idx === currentAnnouncementIndex ? '#fff' : 'rgba(255,255,255,0.4)', transition: 'background-color 0.3s' }}></div>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    )}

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
                            {/* Floating "Back to Login" Header Bar */}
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
                                    <span>Back to Login</span>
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
                            <div className="mt-5 pt-4 border-top border-warning border-opacity-25">
                                <div className="text-center mb-4">
                                    <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill bg-warning bg-opacity-10 text-warning mb-3 border border-warning border-opacity-25 small fw-bold text-uppercase tracking-wider">
                                        <i className="bi bi-award-fill"></i> TESDA-Aligned Curriculum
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
                className={`position-relative d-flex align-items-center justify-content-center bg-white overflow-hidden ${isMinimized ? 'p-0' : 'p-4 p-md-5'}`}
                style={{
                    width: window.innerWidth >= 992 ? (isMinimized ? '0%' : '30%') : '100%',
                    opacity: isMinimized ? 0 : 1,
                    pointerEvents: isMinimized ? 'none' : 'auto',
                    transition: 'width 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.4s ease-in-out',
                    height: '100vh',
                    zIndex: 5,
                    borderLeft: 'none' /* Removed limit to let the button blend seamlessly */
                }}
            >
                {/* We wrap the content in a fixed width div so it doesn't squish during the sliding animation */}
                <div style={{ width: '100%', minWidth: '350px', maxWidth: '420px', transition: 'opacity 0.3s' }}>

                    <div className="mb-5 text-center text-lg-start">
                        <h2 className="fw-bold text-dark mb-2" style={{ fontFamily: '"Playfair Display", serif' }}>Welcome Back</h2>
                        <p className="text-muted">Sign in to the Alumni Tracer Portal to manage your institutional track records.</p>
                    </div>

                    {error && (
                        <div className="alert alert-danger border-0 bg-danger bg-opacity-10 text-danger rounded-3 p-3 mb-4 d-flex align-items-center">
                            <i className="bi bi-exclamation-triangle-fill me-3 fs-5"></i>
                            <div className="small fw-medium">{error}</div>
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="d-flex flex-column gap-4">
                        <div>
                            <label className="form-label small fw-bold text-dark text-uppercase tracking-wider" style={{ letterSpacing: '0.05em' }}>Username or Email</label>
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
                            <label className="form-label small fw-bold text-dark text-uppercase tracking-wider d-flex justify-content-between" style={{ letterSpacing: '0.05em' }}>
                                <span>Password</span>
                            </label>
                            <input
                                type="password"
                                className="form-control form-control-lg input-editorial"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                                style={{ fontSize: '1.1rem' }}
                            />
                        </div>

                        <button
                            type="submit"
                            className="btn btn-lg w-100 text-white fw-bold py-3 rounded-3 mt-2 transition-all"
                            style={{ backgroundColor: '#991b1b', border: 'none', boxShadow: '0 4px 14px rgba(153, 27, 27, 0.2)' }}
                            disabled={loading}
                        >
                            {loading ? (
                                <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                            ) : (
                                'Access Portal'
                            )}
                        </button>
                    </form>

                    <div className="mt-5 text-center text-muted small">
                        Don't have an account? <Link to="/register" className="fw-bold text-decoration-none" style={{ color: '#991b1b' }}>Register your Alumni Profile</Link>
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
                        style={{ maxWidth: '600px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {selectedAnnouncement.imagePath && (
                            <img src={selectedAnnouncement.imagePath} alt={selectedAnnouncement.title} className="w-100" style={{ height: '250px', objectFit: 'cover' }} />
                        )}
                        <div className="p-4 p-md-5 overflow-auto custom-scroll" style={{ flex: 1 }}>
                            <div className="d-flex justify-content-between align-items-start mb-4">
                                <h3 className="fw-bold text-dark m-0">{selectedAnnouncement.title}</h3>
                                <button onClick={() => setSelectedAnnouncement(null)} className="btn-close ms-3"></button>
                            </div>
                            <div className="text-muted small mb-4">
                                <i className="bi bi-calendar3 me-2"></i>
                                {new Date(selectedAnnouncement.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                            </div>
                            <div className="text-secondary" style={{ lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
                                {selectedAnnouncement.content}
                            </div>
                        </div>
                        <div className="p-3 bg-light border-top d-flex justify-content-end gap-2">
                            {selectedAnnouncement.actionLink && (
                                <a href={selectedAnnouncement.actionLink} target="_blank" rel="noopener noreferrer" className="btn btn-primary fw-medium px-4">Visit Link <i className="bi bi-box-arrow-up-right ms-2"></i></a>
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
                                                    <i className="bi bi-file-text-fill"></i> Program Description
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
                                                            <i className="bi bi-mortarboard-fill"></i> What You Master &amp; Practice:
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
                                                            <i className="bi bi-briefcase-fill"></i> Target Career Pathways:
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

                                        {/* Action Footnotes */}
                                        <div className="pt-3 mt-3 border-top border-white border-opacity-10 d-flex gap-2 flex-shrink-0">
                                            <Link
                                                to="/register"
                                                className="btn fw-bold flex-grow-1 py-2.5 text-dark d-flex align-items-center justify-content-center gap-2 rounded-3 shadow-sm"
                                                style={{ backgroundColor: '#facc15', border: 'none' }}
                                                onClick={() => setDetailProgramModal(null)}
                                            >
                                                <i className="bi bi-person-plus-fill"></i>
                                                <span>Register as Alumni / Scholar</span>
                                            </Link>
                                            <button
                                                type="button"
                                                className="btn btn-outline-light px-4 rounded-3"
                                                onClick={() => setDetailProgramModal(null)}
                                            >
                                                Close
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default Login;
