import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, LogIn } from 'lucide-react';
import axios from 'axios';
import { PROGRAM_CATEGORIES, SOP_PROGRAMS_METADATA } from '../data/programsData';
import {
    getExploredPrograms,
    recordProgramExploration,
    searchProgramsWithRelevance
} from '../utils/cosineRelevance';
import { API_BASE_URL, resolveFileUrl } from '../utils/api';
import AnnouncementHeroCard from '../components/landing/AnnouncementHeroCard';
import InstitutionalStorySection from '../components/landing/InstitutionalStorySection';
import LeadershipSection from '../components/landing/LeadershipSection';
import ProgramCatalogSection from '../components/landing/ProgramCatalogSection';
import LandingModals from '../components/landing/LandingModals';
import LandingDrawer from '../components/landing/LandingDrawer';
import ArchitecturalLinesSvg from '../components/landing/ArchitecturalLinesSvg';

const Landing = () => {
    const navigate = useNavigate();

    const [announcements, setAnnouncements] = useState([]);
    const [activePrograms, setActivePrograms] = useState([]);
    const [currentAnnouncementIndex, setCurrentAnnouncementIndex] = useState(0);
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);

    const [selectedCategory, setSelectedCategory] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [detailProgramModal, setDetailProgramModal] = useState(null);
    const [suggestedProgram, setSuggestedProgram] = useState(null);

    const [isEnteringPortal, setIsEnteringPortal] = useState(false);
    const portalTimerRef = useRef(null);
    const progressBarRef = useRef(null);

    const [activeSection, setActiveSection] = useState('hero');
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 992 : false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [cardImageIndices, setCardImageIndices] = useState({});
    const [modalImageIndex, setModalImageIndex] = useState(0);
    const [selectedLeader, setSelectedLeader] = useState(null);

    const leaderImg1 = new URL('../assets/leaders/leader1.png', import.meta.url).href;
    const leaderImg2 = new URL('../assets/leaders/leader2.png', import.meta.url).href;
    const leaderImg3 = new URL('../assets/leaders/leader3.png', import.meta.url).href;

    const leaders = useMemo(() => [
        { id: 1, name: 'Engr. ROGELIO T. MAMARADLO', role: 'EARIST President', sub: 'SOP Administrator', img: leaderImg1 },
        { id: 2, name: 'Prof. RENZ ROBERT E. SALVADOR', role: 'Asst. Admin (Programs)', sub: 'Dir. \u2013 Institute Review & Training', img: leaderImg2 },
        { id: 3, name: 'Ms. DANA J. ROLDAN', role: 'Asst. Admin (Operations)', sub: 'Civic Enrollment & Workshop Lead', img: leaderImg3 }
    ], [leaderImg1, leaderImg2, leaderImg3]);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 992);
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    useEffect(() => {
        document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
        return () => {
            document.body.style.overflow = '';
        };
    }, [mobileMenuOpen]);

    useEffect(() => {
        const explored = getExploredPrograms();
        if (explored.length > 0) {
            setSuggestedProgram(explored[0].name);
        }
        return () => {
            if (portalTimerRef.current) clearTimeout(portalTimerRef.current);
        };
    }, []);

    useEffect(() => {
        let rafId = null;

        const updateScrollTelemetry = () => {
            rafId = null;
            const doc = document.documentElement;
            const y = window.scrollY || 0;
            const scrollable = doc.scrollHeight - window.innerHeight;
            const ratio = scrollable > 0 ? Math.min(1, Math.max(0, y / scrollable)) : 0;

            if (progressBarRef.current) {
                progressBarRef.current.style.transform = `scaleX(${ratio})`;
            }

            setIsScrolled((prev) => {
                const next = y > 36;
                return prev === next ? prev : next;
            });

            // Deterministic scroll-spy across landmarks
            const triggerLine = Math.max(120, window.innerHeight * 0.34);
            let nextSection = 'hero';

            if (scrollable > 0 && y >= scrollable - 48) {
                nextSection = 'catalog-section';
            } else {
                const sectionIds = ['roots-section', 'leadership-section', 'catalog-section'];
                for (let i = 0; i < sectionIds.length; i += 1) {
                    const el = document.getElementById(sectionIds[i]);
                    if (el && el.getBoundingClientRect().top <= triggerLine) {
                        nextSection = sectionIds[i];
                    }
                }
            }

            setActiveSection((prev) => (prev === nextSection ? prev : nextSection));
        };

        const handleScroll = () => {
            if (rafId === null) {
                rafId = requestAnimationFrame(updateScrollTelemetry);
            }
        };

        updateScrollTelemetry();
        window.addEventListener('scroll', handleScroll, { passive: true });
        window.addEventListener('resize', handleScroll, { passive: true });

        return () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', handleScroll);
            if (rafId !== null) cancelAnimationFrame(rafId);
        };
    }, []);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            try {
                const res = await axios.get(`${API_BASE_URL}/api/auth/announcements`);
                setAnnouncements(Array.isArray(res.data) ? res.data : []);
            } catch (err) {
                console.error('Failed to load announcements', err);
            }
        };
        const fetchPrograms = async () => {
            try {
                const res = await axios.get(`${API_BASE_URL}/api/auth/public-programs`);
                setActivePrograms(Array.isArray(res.data) ? res.data : []);
            } catch (err) {
                console.error('Failed to load programs', err);
            }
        };

        fetchAnnouncements();
        fetchPrograms();

        const handleFocus = () => {
            fetchPrograms();
            fetchAnnouncements();
        };
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') handleFocus();
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    const handleGoToLogin = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        if (isEnteringPortal) return;
        setMobileMenuOpen(false);

        const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
        const role = typeof window !== 'undefined' ? localStorage.getItem('role') : null;

        if (token && role === 'admin') {
            navigate('/admin');
            return;
        }
        if (token && role === 'alumni') {
            navigate('/profile');
            return;
        }

        const prefersReducedMotion = typeof window !== 'undefined'
            && window.matchMedia
            && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        if (prefersReducedMotion) {
            navigate('/login', { state: { fromLanding: true } });
            return;
        }

        setIsEnteringPortal(true);
        portalTimerRef.current = setTimeout(() => {
            navigate('/login', { state: { fromLanding: true } });
        }, 420);
    };

    const scrollToSection = (sectionId) => {
        setMobileMenuOpen(false);
        setTimeout(() => {
            const el = document.getElementById(sectionId);
            if (el) {
                const headerOffset = isMobile ? 72 : 76;
                const offsetPosition = el.getBoundingClientRect().top + window.pageYOffset - headerOffset;
                window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
            }
        }, 60);
    };

    const handleInspectProgram = (prog, initialImgIndex = 0) => {
        setDetailProgramModal(prog);
        setModalImageIndex(initialImgIndex);
        const updated = recordProgramExploration(prog.name);
        if (updated.length > 0) {
            setSuggestedProgram(updated[0].name);
        }
    };

    const getProgramImages = (prog) => {
        if (!prog) return ['/assets/sop_infographics/35.png'];
        let list = [];
        if (Array.isArray(prog.images) && prog.images.length > 0) {
            list = [...prog.images.filter(Boolean)];
        } else if (Array.isArray(prog.infographics) && prog.infographics.length > 0) {
            list = [...prog.infographics.filter(Boolean)];
        } else if (typeof prog.imagesText === 'string' && prog.imagesText.trim()) {
            list = prog.imagesText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
        } else if (typeof prog.infographic === 'string') {
            if (prog.infographic.includes(',') || prog.infographic.includes('\n')) {
                list = prog.infographic.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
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

    const getPosterUrl = (url) => {
        if (!url) return '/assets/sop_infographics/35.png';
        return resolveFileUrl(url);
    };

    const displayPrograms = useMemo(() => {
        const programsArray = Array.isArray(activePrograms) ? activePrograms : [];
        const result = SOP_PROGRAMS_METADATA.map((meta) => {
            const dbMatch = programsArray.find((p) => p.name?.trim().toUpperCase() === meta.name.trim().toUpperCase());
            const resolvedCategory = (dbMatch?.category && dbMatch.category !== 'services') ? dbMatch.category : meta.category;
            const resolvedCategoryLabel = (dbMatch?.categoryLabel && dbMatch.categoryLabel.trim()) ? dbMatch.categoryLabel : meta.categoryLabel;

            let dbImages = [];
            if (Array.isArray(dbMatch?.images) && dbMatch.images.length > 0) {
                dbImages = dbMatch.images.filter(Boolean);
            } else if (typeof dbMatch?.imagesText === 'string') {
                dbImages = dbMatch.imagesText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
            }

            const metaImages = (Array.isArray(meta.images) && meta.images.length > 0)
                ? meta.images.filter(Boolean)
                : (meta.infographic ? [meta.infographic] : []);

            const effectiveInfographic = dbMatch?.infographic || meta.infographic;
            let resolvedImages = dbImages.length > 0 ? [...dbImages] : [...metaImages];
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
                details: dbMatch?.details || meta.details
            };
        });

        programsArray.forEach((dbProg) => {
            if (!result.some((dp) => dp.name.trim().toUpperCase() === dbProg.name?.trim().toUpperCase())) {
                let progImgs = Array.isArray(dbProg.images) && dbProg.images.length > 0
                    ? [...dbProg.images.filter(Boolean)]
                    : [];
                if (dbProg.infographic && !progImgs.includes(dbProg.infographic)) {
                    progImgs.unshift(dbProg.infographic);
                }
                progImgs = [...new Set(progImgs)];
                if (progImgs.length === 0) progImgs = ['/assets/sop_infographics/35.png'];

                result.push({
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
                    icon: dbProg.icon || 'bi-gear-fill'
                });
            }
        });

        return result;
    }, [activePrograms]);

    const categoryFiltered = useMemo(() => {
        return selectedCategory === 'all'
            ? displayPrograms
            : displayPrograms.filter((prog) => prog.category === selectedCategory);
    }, [displayPrograms, selectedCategory]);

    const filteredPrograms = useMemo(() => {
        if (searchQuery.trim()) {
            const catResults = searchProgramsWithRelevance(categoryFiltered, searchQuery);
            return catResults.length > 0 ? catResults : searchProgramsWithRelevance(displayPrograms, searchQuery);
        }
        return [...categoryFiltered].sort((a, b) => a.name.trim().localeCompare(b.name.trim()));
    }, [displayPrograms, categoryFiltered, searchQuery]);

    const nextAnnouncement = () => {
        if (announcements.length === 0) return;
        setCurrentAnnouncementIndex((prev) => (prev + 1) % announcements.length);
    };

    const prevAnnouncement = () => {
        if (announcements.length === 0) return;
        setCurrentAnnouncementIndex((prev) => (prev - 1 + announcements.length) % announcements.length);
    };

    return (
        <div className="min-vh-100 d-flex flex-column position-relative bg-white" style={{ overflowX: 'clip' }}>
            {/* GPU Scroll Progress Hairline */}
            <div ref={progressBarRef} className="reading-progress-bar" aria-hidden="true" />

            {/* Mobile Fixed Header */}
            <header
                className="d-lg-none position-fixed top-0 start-0 w-100 d-flex align-items-center justify-content-between px-3 py-2 shadow-sm sticky-header-institutional"
                style={{
                    backgroundColor: 'rgba(127, 29, 29, 0.96)',
                    backdropFilter: 'blur(12px)',
                    WebkitBackdropFilter: 'blur(12px)',
                    borderBottom: '1px solid rgba(255, 193, 7, 0.3)',
                    zIndex: 1050,
                    minHeight: '60px'
                }}
            >
                <div className="d-flex align-items-center gap-2 overflow-hidden me-2" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-1 flex-shrink-0">
                        <img src="/img/earist.png" alt="EARIST" style={{ height: '32px', width: 'auto' }} />
                        <img src="/img/sop.png" alt="SOP" style={{ height: '32px', width: 'auto' }} />
                    </div>
                    <div className="d-flex flex-column text-truncate" style={{ minWidth: 0 }}>
                        <span className="font-editorial fw-bold text-white text-truncate" style={{ fontSize: '0.92rem', lineHeight: 1.15 }}>
                            EARIST SOPTracer
                        </span>
                        <span className="text-warning fw-semibold text-truncate" style={{ fontSize: '0.6rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                            Civic TVET Extension
                        </span>
                    </div>
                </div>

                <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <button
                        type="button"
                        onClick={handleGoToLogin}
                        className="btn btn-warning text-dark fw-bold rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1 shadow-sm"
                        style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                    >
                        <LogIn size={14} strokeWidth={2.2} />
                        <span>Sign In</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(true)}
                        className="btn btn-link text-white p-1 d-flex align-items-center justify-content-center text-decoration-none"
                        aria-label="Open Navigation Menu"
                        style={{ width: '40px', height: '40px' }}
                    >
                        <Menu size={22} strokeWidth={2.2} />
                    </button>
                </div>
            </header>

            {/* Desktop Fixed Navbar (Transparent at top -> Frosted Crimson on scroll for live Scroll-Spy) */}
            <header className={`d-none d-lg-block desktop-header-landing ${isScrolled ? 'is-scrolled' : ''}`}>
                <div className="preview-shell-container preview-header-inner">
                    <div className="d-flex align-items-center gap-3">
                        <div className="d-flex align-items-center gap-2 flex-shrink-0">
                            <img src="/img/earist.png" alt="EARIST Logo" style={{ height: '36px', width: 'auto', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.28))' }} />
                            <img src="/img/sop.png" alt="SOP Logo" style={{ height: '36px', width: 'auto', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.28))' }} />
                        </div>
                        <div className="d-flex flex-column" style={{ lineHeight: 1.25 }}>
                            <span className="fw-semibold text-white" style={{ fontSize: '14px' }}>
                                Special Opportunity Program
                            </span>
                            <span style={{ fontSize: '12px', color: '#fde047' }}>
                                EARIST &bull; City Government of Manila
                            </span>
                        </div>
                    </div>

                    <nav className="preview-nav-links">
                        <button
                            type="button"
                            onClick={() => scrollToSection('roots-section')}
                            className={`btn btn-link p-0 text-decoration-none preview-nav-link ${activeSection === 'roots-section' ? 'is-active' : ''}`}
                        >
                            Mandate &amp; Story
                        </button>
                        <button
                            type="button"
                            onClick={() => scrollToSection('leadership-section')}
                            className={`btn btn-link p-0 text-decoration-none preview-nav-link ${activeSection === 'leadership-section' ? 'is-active' : ''}`}
                        >
                            Leadership
                        </button>
                        <button
                            type="button"
                            onClick={() => scrollToSection('catalog-section')}
                            className={`btn btn-link p-0 text-decoration-none preview-nav-link ${activeSection === 'catalog-section' ? 'is-active' : ''}`}
                        >
                            {displayPrograms.length} Programs
                        </button>

                        {(() => {
                            const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                            const role = typeof window !== 'undefined' ? localStorage.getItem('role') : null;
                            if (token && role === 'admin') {
                                return (
                                    <Link
                                        to="/admin"
                                        className="btn btn-gold-preview fw-bold rounded-pill d-inline-flex align-items-center gap-2 shadow-sm text-decoration-none"
                                        style={{ fontSize: '12px', padding: '8px 16px', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}
                                    >
                                        <span>Admin Console</span>
                                        <i className="bi bi-shield-lock-fill"></i>
                                    </Link>
                                );
                            }
                            if (token && role === 'alumni') {
                                return (
                                    <Link
                                        to="/profile"
                                        className="btn btn-gold-preview fw-bold rounded-pill d-inline-flex align-items-center gap-2 shadow-sm text-decoration-none"
                                        style={{ fontSize: '12px', padding: '8px 16px', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}
                                    >
                                        <span>My Profile</span>
                                        <LogIn size={14} strokeWidth={2.3} />
                                    </Link>
                                );
                            }
                            return (
                                <button
                                    type="button"
                                    onClick={handleGoToLogin}
                                    className="btn btn-gold-preview fw-bold rounded-pill d-inline-flex align-items-center gap-2 shadow-sm"
                                    style={{ fontSize: '12px', padding: '8px 16px', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}
                                >
                                    <span>Sign In Portal</span>
                                    <LogIn size={14} strokeWidth={2.3} />
                                </button>
                            );
                        })()}
                    </nav>
                </div>
            </header>

            {/* BAND 1: CRIMSON INSTITUTIONAL HERO + ANNOUNCEMENT SPOTLIGHT */}
            <section className="editorial-hero-band preview-hero-band-padded position-relative overflow-hidden">
                <ArchitecturalLinesSvg variant="landing" />

                {/* Hero Copy + Bulletin Showcase Split */}
                <div
                    className="preview-shell-container position-relative z-1 preview-hero-wrap"
                    style={isMobile ? { paddingTop: 'calc(76px + env(safe-area-inset-top, 0px))' } : undefined}
                >
                    <div className="w-100">
                    <div className="row preview-grid-32 preview-hero-grid align-items-center">
                        <div className="col-lg-6 hero-stagger-2">
                            <div className="preview-hero-copy">
                                <p
                                    className="fw-semibold text-uppercase mb-0"
                                    style={{ fontSize: 'clamp(12px, 0.8vw, 14px)', letterSpacing: '0.06em', color: '#fde047' }}
                                >
                                    Established 1945 &bull; Civic TVET Extension
                                </p>

                                <h1 className="font-editorial fw-bold text-white preview-hero-h1">
                                    Empowering the Marginalized Through Vocational Excellence.
                                </h1>

                                <p className="preview-hero-lead">
                                    Free, competency-based technical training aligned with TESDA standards for out-of-school youth, solo parents, persons with disabilities, and Manila workers ready for skilled careers.
                                </p>

                                <div className="d-flex flex-wrap align-items-center" style={{ gap: '12px', paddingTop: '4px' }}>
                                    <button
                                        type="button"
                                        onClick={() => scrollToSection('catalog-section')}
                                        className="btn btn-gold-preview fw-bold rounded-pill shadow"
                                        style={{ fontSize: 'clamp(14px, 0.92vw, 16px)', padding: 'clamp(12px, 0.85vw, 15px) clamp(20px, 1.5vw, 28px)' }}
                                    >
                                        Explore {displayPrograms.length} Vocational Courses
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleGoToLogin}
                                        className="btn btn-ghost-hero rounded-pill fw-semibold"
                                        style={{
                                            fontSize: 'clamp(14px, 0.92vw, 16px)',
                                            padding: 'clamp(12px, 0.85vw, 15px) clamp(20px, 1.5vw, 28px)'
                                        }}
                                    >
                                        Alumni &amp; Admin Portal
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="col-lg-6">
                            <AnnouncementHeroCard
                                announcements={announcements}
                                currentIndex={currentAnnouncementIndex}
                                onPrev={prevAnnouncement}
                                onNext={nextAnnouncement}
                                onSelectIndex={setCurrentAnnouncementIndex}
                                onOpenDetail={setSelectedAnnouncement}
                                onExploreCatalog={() => scrollToSection('catalog-section')}
                            />
                        </div>
                    </div>
                    </div>
                </div>
            </section>

            {/* BAND 2: WARM ALABASTER PAPER (#faf8f5) — ROOTS, ABSTRACT, RATIONALE & GOALS */}
            <InstitutionalStorySection programCount={displayPrograms.length} />

            {/* BAND 3: SOFT STONE (#f1f5f9) — PROGRAM LEADERSHIP DIRECTORY */}
            <LeadershipSection leaders={leaders} onSelectLeader={setSelectedLeader} />

            {/* BAND 4: CRISP WHITE STUDIO (#ffffff) — STICKY FILTER + 25 VOCATIONAL PROGRAMS */}
            <ProgramCatalogSection
                categories={PROGRAM_CATEGORIES}
                displayPrograms={displayPrograms}
                filteredPrograms={filteredPrograms}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                suggestedProgram={suggestedProgram}
                cardImageIndices={cardImageIndices}
                setCardImageIndices={setCardImageIndices}
                getProgramImages={getProgramImages}
                getPosterUrl={getPosterUrl}
                onInspectProgram={handleInspectProgram}
            />

            {/* BAND 5: INSTITUTIONAL CRIMSON FOOTER */}
            <footer className="editorial-band-footer preview-band-footer mt-auto">
                <div className="preview-shell-container">
                    <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between" style={{ gap: '24px' }}>
                        <div>
                            <div className="font-editorial fw-bold" style={{ fontSize: '18px', color: '#fde047' }}>
                                EARIST Special Opportunity Program
                            </div>
                            <div style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.75)', marginTop: '4px' }}>
                                Nagtahan St., Sampaloc, Manila &bull; Civic TVET Extension &amp; Alumni Tracer
                            </div>
                        </div>

                        <div className="d-flex flex-wrap align-items-center" style={{ gap: '12px' }}>
                            <button
                                type="button"
                                onClick={handleGoToLogin}
                                className="btn btn-gold-preview fw-bold rounded-pill"
                                style={{ fontSize: '12px', padding: '8px 16px' }}
                            >
                                Alumni Sign In
                            </button>
                            <Link
                                to="/register"
                                className="btn btn-outline-light rounded-pill fw-semibold"
                                style={{ fontSize: '12px', padding: '8px 16px' }}
                            >
                                Register Alumni Profile
                            </Link>
                            <Link
                                to="/admin"
                                className="btn btn-outline-warning rounded-pill fw-semibold d-inline-flex align-items-center gap-1.5"
                                style={{ fontSize: '12px', padding: '8px 16px' }}
                                title="Restricted to authorized administrators"
                            >
                                <i className="bi bi-shield-lock-fill"></i>
                                <span>Admin Portal</span>
                            </Link>
                        </div>
                    </div>
                </div>
            </footer>

            {/* Modals & Directory Drawer */}
            <LandingModals
                selectedAnnouncement={selectedAnnouncement}
                onCloseAnnouncement={() => setSelectedAnnouncement(null)}
                detailProgramModal={detailProgramModal}
                onCloseProgram={() => setDetailProgramModal(null)}
                modalImageIndex={modalImageIndex}
                setModalImageIndex={setModalImageIndex}
                getProgramImages={getProgramImages}
                getPosterUrl={getPosterUrl}
                selectedLeader={selectedLeader}
                onCloseLeader={() => setSelectedLeader(null)}
            />

            <LandingDrawer
                isOpen={mobileMenuOpen}
                onClose={() => setMobileMenuOpen(false)}
                onGoToLogin={handleGoToLogin}
                onNavigateSection={scrollToSection}
                programCount={displayPrograms.length}
                hasAnnouncements={announcements.length > 0}
            />

            {/* Smooth GPU Route Transition Overlay */}
            {isEnteringPortal && <div className="portal-curtain-to-login" aria-hidden="true" />}
        </div>
    );
};

export default Landing;
