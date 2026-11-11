import { useRef } from 'react';
import { Bell, ChevronLeft, ChevronRight, ArrowRight, Award, GraduationCap } from 'lucide-react';
import { resolveFileUrl } from '../../utils/api';

const AnnouncementHeroCard = ({
    announcements,
    currentIndex,
    onPrev,
    onNext,
    onSelectIndex,
    onOpenDetail,
    onExploreCatalog
}) => {
    const touchStartXRef = useRef(0);

    const handleTouchStart = (e) => {
        touchStartXRef.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e) => {
        if (!touchStartXRef.current || announcements.length <= 1) return;
        const touchEndX = e.changedTouches[0].clientX;
        const diff = touchStartXRef.current - touchEndX;
        if (diff > 45) onNext();
        else if (diff < -45) onPrev();
        touchStartXRef.current = 0;
    };

    if (!announcements || announcements.length === 0) {
        return (
            <div className="announcement-hero-card text-white hero-stagger-3">
                <div className="d-flex align-items-center justify-content-between">
                    <span
                        className="badge rounded-pill px-3 py-1 fw-semibold d-inline-flex align-items-center gap-2"
                        style={{ backgroundColor: 'rgba(234, 179, 8, 0.2)', color: '#fde047', fontSize: '12px' }}
                    >
                        <Award size={13} strokeWidth={2.2} />
                        Civic TVET Mandate
                    </span>
                </div>

                <div className="announcement-hero-media d-flex align-items-end p-3">
                    <div className="position-relative z-1 d-flex justify-content-between align-items-center w-100">
                        <span className="fw-semibold" style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.9)' }}>
                            EARIST Manila &bull; Free Tuition Tracks
                        </span>
                        <GraduationCap size={20} className="text-warning opacity-75" />
                    </div>
                </div>

                <div className="d-flex flex-column" style={{ gap: '8px' }}>
                    <h2 className="font-editorial fw-bold text-white mb-0" style={{ fontSize: '22px', lineHeight: '1.32' }}>
                        Free TESDA Competency Training &amp; Alumni Career Tracing
                    </h2>
                    <p className="mb-0" style={{ fontSize: '14px', lineHeight: '1.6', color: 'rgba(255, 255, 255, 0.82)' }}>
                        Explore accredited trades across ICT, welding, electrical systems, automotive, culinary arts, and wellness services.
                    </p>
                </div>

                <div style={{ paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
                    <button
                        type="button"
                        onClick={onExploreCatalog}
                        className="btn btn-link p-0 text-decoration-none fw-bold text-warning d-inline-flex align-items-center gap-2"
                        style={{ fontSize: '12px', letterSpacing: '0.06em' }}
                    >
                        <span>BROWSE VOCATIONAL COURSES</span>
                        <ArrowRight size={14} strokeWidth={2.4} />
                    </button>
                </div>
            </div>
        );
    }

    const currentAnn = announcements[currentIndex % announcements.length];
    const safeIndex = currentIndex % announcements.length;

    return (
        <div
            id="announcements-section"
            className="announcement-hero-card text-white hero-stagger-3"
            onClick={() => onOpenDetail(currentAnn)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
        >
            {/* Header Row with Controls Safely Outside Text Flow */}
            <div className="d-flex align-items-center justify-content-between gap-2">
                <span
                    className="badge rounded-pill px-2.5 py-1 fw-semibold d-inline-flex align-items-center gap-1.5"
                    style={{ backgroundColor: 'rgba(234, 179, 8, 0.2)', color: '#fde047', fontSize: '12px' }}
                >
                    <Bell size={13} strokeWidth={2.2} />
                    Official Bulletin
                </span>

                {announcements.length > 1 && (
                    <div className="d-flex align-items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={onPrev}
                            aria-label="Previous announcement"
                            className="btn btn-sm rounded-circle d-flex align-items-center justify-content-center p-0 ann-nav-arrow-btn"
                        >
                            <ChevronLeft size={16} strokeWidth={2.2} />
                        </button>
                        <button
                            type="button"
                            onClick={onNext}
                            aria-label="Next announcement"
                            className="btn btn-sm rounded-circle d-flex align-items-center justify-content-center p-0 ann-nav-arrow-btn"
                        >
                            <ChevronRight size={16} strokeWidth={2.2} />
                        </button>
                    </div>
                )}
            </div>

            {/* Framed Visual Preview Banner */}
            <div key={`ann-media-${currentAnn._id || safeIndex}`} className="announcement-hero-media smooth-fade-in">
                {currentAnn.imagePath ? (
                    <img
                        src={resolveFileUrl(currentAnn.imagePath)}
                        alt={currentAnn.title}
                        fetchPriority="high"
                    />
                ) : (
                    <div className="w-100 h-100 d-flex align-items-center justify-content-center">
                        <Bell size={44} className="text-warning opacity-25" />
                    </div>
                )}
                <div
                    className="position-absolute bottom-0 start-0 end-0 px-3 py-2 d-flex align-items-center justify-content-between"
                    style={{ background: 'linear-gradient(to top, rgba(44, 10, 10, 0.88), transparent)' }}
                >
                    <span className="fw-semibold" style={{ fontSize: '12px', color: 'rgba(255, 255, 255, 0.9)' }}>
                        {currentAnn.createdAt
                            ? new Date(currentAnn.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : 'Office of the SOP Director'}
                    </span>
                    <span
                        className="rounded fw-semibold"
                        style={{
                            padding: '2px 8px',
                            backgroundColor: 'rgba(0, 0, 0, 0.35)',
                            color: '#fde047',
                            fontSize: '11px'
                        }}
                    >
                        Tap to expand
                    </span>
                </div>
            </div>

            {/* Editorial Bulletin Copy */}
            <div key={`ann-copy-${currentAnn._id || safeIndex}`} className="ann-slide-swap d-flex flex-column" style={{ gap: '8px' }}>
                <h2
                    className="font-editorial fw-bold text-white mb-0"
                    style={{ fontSize: 'clamp(20px, 1.55vw, 27px)', lineHeight: '1.3' }}
                >
                    {currentAnn.title}
                </h2>

                {currentAnn.content && (
                    <p
                        className="mb-0"
                        style={{
                            fontSize: 'clamp(14px, 0.92vw, 16px)',
                            lineHeight: '1.6',
                            color: 'rgba(255, 255, 255, 0.82)',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                        }}
                    >
                        {currentAnn.content}
                    </p>
                )}
            </div>

            {/* Footer Link & Slide Dots */}
            <div
                className="d-flex align-items-center justify-content-between"
                style={{ paddingTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}
            >
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onOpenDetail(currentAnn);
                    }}
                    className="btn btn-link p-0 text-decoration-none fw-bold text-uppercase d-inline-flex align-items-center gap-2"
                    style={{ color: '#fde047', fontSize: '12px', letterSpacing: '0.06em' }}
                >
                    <span>Read Full Details</span>
                    <ArrowRight size={14} strokeWidth={2.4} />
                </button>

                {announcements.length > 1 && (
                    <div className="d-flex align-items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {announcements.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => onSelectIndex(idx)}
                                aria-label={`View announcement ${idx + 1}`}
                                className="border-0 p-0 carousel-dot-compact"
                                style={{
                                    width: idx === safeIndex ? '20px' : '6px',
                                    height: '6px',
                                    borderRadius: '4px',
                                    backgroundColor: idx === safeIndex ? '#eab308' : 'rgba(255, 255, 255, 0.35)',
                                    transition: 'all 0.25s ease',
                                    cursor: 'pointer'
                                }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default AnnouncementHeroCard;

