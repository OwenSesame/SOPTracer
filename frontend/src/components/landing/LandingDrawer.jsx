import { Link } from 'react-router-dom';

const LandingDrawer = ({
    isOpen,
    onClose,
    onGoToLogin,
    onNavigateSection,
    programCount,
    hasAnnouncements
}) => {
    if (!isOpen) return null;

    return (
        <>
            <div
                className="position-fixed top-0 start-0 w-100 h-100 drawer-backdrop-in"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)', zIndex: 1060 }}
                onClick={onClose}
            />

            <div
                className="position-fixed top-0 end-0 h-100 d-flex flex-column drawer-slide-in"
                style={{
                    width: '85%',
                    maxWidth: '340px',
                    background: 'linear-gradient(180deg, #7f1d1d 0%, #881313 60%, #450a0a 100%)',
                    boxShadow: '-8px 0 35px rgba(0, 0, 0, 0.65)',
                    zIndex: 1065,
                    color: '#ffffff'
                }}
            >
                <div className="p-3 d-flex align-items-center justify-content-between border-bottom" style={{ borderColor: 'rgba(255, 193, 7, 0.25)' }}>
                    <div className="d-flex align-items-center gap-2">
                        <img src="/img/earist.png" alt="EARIST" style={{ height: '32px', width: 'auto' }} />
                        <img src="/img/sop.png" alt="SOP" style={{ height: '32px', width: 'auto' }} />
                        <div className="d-flex flex-column">
                            <span className="font-editorial fw-bold text-white small">EARIST Manila</span>
                            <span className="text-warning text-uppercase" style={{ fontSize: '0.62rem', letterSpacing: '0.05em' }}>
                                Special Opportunity Program
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        className="btn btn-link text-white p-2 text-decoration-none"
                        onClick={onClose}
                        aria-label="Close Navigation Menu"
                        style={{ fontSize: '1.25rem' }}
                    >
                        <i className="bi bi-x-lg"></i>
                    </button>
                </div>

                <div className="p-3 flex-grow-1 overflow-y-auto custom-scroll d-flex flex-column gap-2">
                    <div className="text-warning fw-bold text-uppercase px-2 mb-1" style={{ fontSize: '0.7rem', letterSpacing: '0.1em' }}>
                        Portal Navigation
                    </div>

                    <button
                        type="button"
                        onClick={onGoToLogin}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-decoration-none text-white border-0 text-start w-100 drawer-nav-item"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.1)', border: '1px solid rgba(255, 255, 255, 0.16)' }}
                    >
                        <div className="rounded-circle bg-warning text-dark p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                            <i className="bi bi-box-arrow-in-right fs-5"></i>
                        </div>
                        <div className="d-flex flex-column">
                            <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Alumni Tracer Sign In</span>
                            <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Open portal for profile &amp; tracer records</span>
                        </div>
                    </button>

                    <Link
                        to="/register"
                        onClick={onClose}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-decoration-none text-white drawer-nav-item"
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

                    <Link
                        to="/admin"
                        onClick={onClose}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-decoration-none text-white drawer-nav-item"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                    >
                        <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                            <i className="bi bi-shield-lock-fill fs-5"></i>
                        </div>
                        <div className="d-flex flex-column">
                            <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Administrator Console</span>
                            <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Institutional management &amp; tracer analytics</span>
                        </div>
                    </Link>

                    <div className="text-warning fw-bold text-uppercase px-2 mt-3 mb-1" style={{ fontSize: '0.7rem', letterSpacing: '0.1em' }}>
                        Overview Directory
                    </div>

                    <button
                        type="button"
                        onClick={() => onNavigateSection('catalog-section')}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-start text-white border-0 w-100 drawer-nav-item"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                    >
                        <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                            <i className="bi bi-mortarboard-fill fs-5"></i>
                        </div>
                        <div className="d-flex flex-column">
                            <span className="fw-bold" style={{ fontSize: '0.92rem' }}>{programCount} Vocational Programs</span>
                            <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Curriculum, syllabus &amp; TESDA standards</span>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => onNavigateSection('leadership-section')}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-start text-white border-0 w-100 drawer-nav-item"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                    >
                        <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                            <i className="bi bi-people-fill fs-5"></i>
                        </div>
                        <div className="d-flex flex-column">
                            <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Program Leadership</span>
                            <span className="text-white-50" style={{ fontSize: '0.74rem' }}>Administration &amp; executive directory</span>
                        </div>
                    </button>

                    {hasAnnouncements && (
                        <button
                            type="button"
                            onClick={() => onNavigateSection('announcements-section')}
                            className="d-flex align-items-center gap-3 p-3 rounded-3 text-start text-white border-0 w-100 drawer-nav-item"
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

                    <button
                        type="button"
                        onClick={() => onNavigateSection('roots-section')}
                        className="d-flex align-items-center gap-3 p-3 rounded-3 text-start text-white border-0 w-100 drawer-nav-item"
                        style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.08)' }}
                    >
                        <div className="rounded-circle bg-white bg-opacity-15 text-warning p-2 d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '38px', height: '38px' }}>
                            <i className="bi bi-bank2 fs-5"></i>
                        </div>
                        <div className="d-flex flex-column">
                            <span className="fw-bold" style={{ fontSize: '0.92rem' }}>Roots, Abstract &amp; Rationale</span>
                            <span className="text-white-50" style={{ fontSize: '0.74rem' }}>University mission &amp; social impact</span>
                        </div>
                    </button>
                </div>

                <div className="p-3 border-top mt-auto" style={{ borderColor: 'rgba(255, 193, 7, 0.25)', backgroundColor: 'rgba(0, 0, 0, 0.2)' }}>
                    <div className="small text-white-50 mb-1" style={{ fontSize: '0.72rem' }}>
                        <i className="bi bi-geo-alt-fill text-warning me-2"></i>
                        Nagtahan St., Sampaloc, Manila, Philippines
                    </div>
                    <div className="d-flex justify-content-between align-items-center text-white-50" style={{ fontSize: '0.7rem' }}>
                        <span>EARIST &bull; CHED / TESDA</span>
                        <span className="badge bg-warning bg-opacity-25 text-warning">Dual-Tracer</span>
                    </div>
                </div>
            </div>
        </>
    );
};

export default LandingDrawer;

