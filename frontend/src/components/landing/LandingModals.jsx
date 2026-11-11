import { useEffect } from 'react';
import {
    Award,
    BookOpen,
    Briefcase,
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    GraduationCap,
    ShieldCheck,
    X
} from 'lucide-react';
import { resolveFileUrl } from '../../utils/api';

const LandingModals = ({
    selectedAnnouncement,
    onCloseAnnouncement,
    detailProgramModal,
    onCloseProgram,
    modalImageIndex,
    setModalImageIndex,
    getProgramImages,
    getPosterUrl,
    selectedLeader,
    onCloseLeader
}) => {
    useEffect(() => {
        if (!selectedAnnouncement && !detailProgramModal && !selectedLeader) return undefined;
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (detailProgramModal) onCloseProgram();
            else if (selectedLeader) onCloseLeader();
            else if (selectedAnnouncement) onCloseAnnouncement();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [detailProgramModal, onCloseAnnouncement, onCloseLeader, onCloseProgram, selectedAnnouncement, selectedLeader]);

    return (
        <>
            {/* Announcement Detail Modal */}
            {selectedAnnouncement && (
                <div
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
                    style={{ zIndex: 9999, backgroundColor: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)' }}
                    onClick={onCloseAnnouncement}
                >
                    <div
                        className="bg-white rounded-4 overflow-hidden shadow-lg animate-fade-up"
                        style={{
                            maxWidth: '640px',
                            width: '100%',
                            maxHeight: '88vh',
                            display: 'flex',
                            flexDirection: 'column',
                            border: '1px solid #e2e8f0'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {selectedAnnouncement.imagePath && (
                            <img
                                src={resolveFileUrl(selectedAnnouncement.imagePath)}
                                alt={selectedAnnouncement.title}
                                className="w-100 flex-shrink-0"
                                style={{ maxHeight: '220px', minHeight: '140px', objectFit: 'cover' }}
                            />
                        )}
                        <div className="p-4 overflow-y-auto custom-scroll" style={{ flex: '1 1 auto', minHeight: 0 }}>
                            <div className="d-flex justify-content-between align-items-start gap-3 mb-2">
                                <div>
                                    <div className="text-uppercase fw-bold" style={{ fontSize: '11px', letterSpacing: '0.06em', color: '#881313' }}>
                                        Official Announcement
                                    </div>
                                    <h3 className="font-editorial fw-bold text-dark mt-1 mb-0" style={{ fontSize: 'clamp(1.2rem, 3vw, 1.5rem)', lineHeight: '1.3' }}>
                                        {selectedAnnouncement.title}
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={onCloseAnnouncement}
                                    className="btn rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 p-0"
                                    style={{ width: '34px', height: '34px', backgroundColor: '#f1f5f9', color: '#334155' }}
                                    aria-label="Close"
                                >
                                    <X size={16} strokeWidth={2.2} />
                                </button>
                            </div>
                            <div className="d-flex align-items-center gap-2 mb-3" style={{ fontSize: '12px', color: '#64748b' }}>
                                <Calendar size={14} strokeWidth={2} />
                                <span>{new Date(selectedAnnouncement.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                            </div>
                            <div style={{ lineHeight: '1.7', fontSize: '14px', color: '#374151', whiteSpace: 'pre-wrap' }}>
                                {selectedAnnouncement.content}
                            </div>
                        </div>
                        <div className="px-4 py-3 d-flex flex-column flex-sm-row justify-content-end gap-2 flex-shrink-0" style={{ backgroundColor: '#f8fafc', borderTop: '1px solid #f1f5f9' }}>
                            {selectedAnnouncement.actionLink && (
                                <a
                                    href={selectedAnnouncement.actionLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn text-white fw-semibold px-4 d-inline-flex align-items-center justify-content-center gap-2 rounded-3"
                                    style={{ backgroundColor: '#881313', fontSize: '13px' }}
                                >
                                    <span>Visit Action Link</span>
                                    <ExternalLink size={14} strokeWidth={2.2} />
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={onCloseAnnouncement}
                                className="btn fw-semibold px-4 rounded-3"
                                style={{ backgroundColor: '#e2e8f0', color: '#1e293b', fontSize: '13px' }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Leadership Poster Modal (Prevents Inline Page Layout Shifts) */}
            {selectedLeader && (
                <div
                    className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
                    style={{ zIndex: 9999, backgroundColor: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)' }}
                    onClick={onCloseLeader}
                >
                    <div
                        className="bg-white rounded-4 overflow-hidden shadow-lg animate-fade-up"
                        style={{
                            maxWidth: '880px',
                            width: '100%',
                            maxHeight: '92vh',
                            display: 'flex',
                            flexDirection: 'column',
                            border: '1px solid #e2e8f0'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-4 py-3 text-white d-flex justify-content-between align-items-center flex-shrink-0" style={{ backgroundColor: '#881313' }}>
                            <div>
                                <div className="text-uppercase fw-semibold" style={{ fontSize: '11px', letterSpacing: '0.06em', color: '#fde047' }}>
                                    {selectedLeader.role}{selectedLeader.sub ? ` \u2022 ${selectedLeader.sub}` : ''}
                                </div>
                                <h5 className="font-editorial fw-bold m-0 text-white" style={{ fontSize: '1.15rem' }}>
                                    {selectedLeader.name}
                                </h5>
                            </div>
                            <button
                                type="button"
                                onClick={onCloseLeader}
                                className="btn rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 p-0 text-white"
                                style={{ width: '34px', height: '34px', backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
                                aria-label="Close"
                            >
                                <X size={16} strokeWidth={2.4} />
                            </button>
                        </div>
                        <div className="p-3 p-md-4 bg-light overflow-y-auto custom-scroll text-center" style={{ flex: '1 1 auto', minHeight: 0 }}>
                            <img
                                src={selectedLeader.img}
                                alt={selectedLeader.name}
                                className="img-fluid rounded-3 shadow-sm"
                                style={{ maxHeight: '72vh', objectFit: 'contain' }}
                            />
                        </div>
                    </div>
                </div>
            )}

            {/* Interactive Program Infographic & Curriculum Modal (View Syllabus — 1:1 Studio Design) */}
            {detailProgramModal && (() => {
                const modalImages = getProgramImages(detailProgramModal);
                const activeModalImgIndex = modalImageIndex % modalImages.length;
                const currentModalImg = modalImages[activeModalImgIndex] || modalImages[0];

                return (
                    <div
                        className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3 p-md-4 drawer-backdrop-in"
                        style={{ zIndex: 9999, backgroundColor: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)' }}
                        onClick={onCloseProgram}
                    >
                        <div
                            className="bg-white rounded-4 overflow-hidden shadow-lg animate-fade-up"
                            style={{
                                maxWidth: '1040px',
                                width: '100%',
                                maxHeight: '90vh',
                                display: 'flex',
                                flexDirection: 'column',
                                border: '1px solid #e2e8f0',
                                boxShadow: '0 24px 60px -12px rgba(15, 23, 42, 0.45)'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Crimson Studio Header */}
                            <div
                                className="px-4 py-3 text-white d-flex justify-content-between align-items-center gap-3 flex-shrink-0"
                                style={{ backgroundColor: '#881313' }}
                            >
                                <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
                                    <div
                                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: '40px', height: '40px', backgroundColor: '#eab308', color: '#111827' }}
                                    >
                                        <GraduationCap size={20} strokeWidth={2.2} />
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div
                                            className="text-uppercase fw-semibold text-truncate"
                                            style={{ fontSize: '11px', letterSpacing: '0.06em', color: '#fde047' }}
                                        >
                                            {detailProgramModal.categoryLabel} &bull; {detailProgramModal.trainingDuration || 'Competency-Based'}
                                        </div>
                                        <h5 className="font-editorial fw-bold m-0 text-white text-truncate" style={{ fontSize: '1.2rem' }}>
                                            {detailProgramModal.name}
                                        </h5>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={onCloseProgram}
                                    className="btn rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 p-0 text-white"
                                    style={{ width: '34px', height: '34px', backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
                                    aria-label="Close"
                                >
                                    <X size={16} strokeWidth={2.4} />
                                </button>
                            </div>

                            {/* Clean Scrollable Body (Prevents Bottom Overflow / Text Clipping) */}
                            <div className="p-4 overflow-y-auto custom-scroll" style={{ flex: '1 1 auto', minHeight: 0 }}>
                                <div className="row g-4 align-items-start">
                                    {/* Left Poster Showcase */}
                                    <div className="col-lg-5">
                                        <div
                                            className="rounded-3 p-3 d-flex align-items-center justify-content-center position-relative"
                                            style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0' }}
                                        >
                                            <img
                                                src={getPosterUrl(currentModalImg)}
                                                alt={detailProgramModal.name}
                                                className="img-fluid rounded-2 shadow-sm"
                                                style={{ maxHeight: '440px', width: '100%', objectFit: 'contain' }}
                                            />

                                            {modalImages.length > 1 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setModalImageIndex((prev) => (prev - 1 + modalImages.length) % modalImages.length);
                                                        }}
                                                        className="btn rounded-circle d-flex align-items-center justify-content-center position-absolute start-0 top-50 translate-middle-y ms-2 p-0 shadow-sm"
                                                        style={{
                                                            width: '32px',
                                                            height: '32px',
                                                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                                                            color: '#ffffff',
                                                            zIndex: 15
                                                        }}
                                                        title="Previous Poster"
                                                        aria-label="Previous Poster"
                                                    >
                                                        <ChevronLeft size={17} strokeWidth={2.2} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setModalImageIndex((prev) => (prev + 1) % modalImages.length);
                                                        }}
                                                        className="btn rounded-circle d-flex align-items-center justify-content-center position-absolute end-0 top-50 translate-middle-y me-2 p-0 shadow-sm"
                                                        style={{
                                                            width: '32px',
                                                            height: '32px',
                                                            backgroundColor: 'rgba(15, 23, 42, 0.72)',
                                                            color: '#ffffff',
                                                            zIndex: 15
                                                        }}
                                                        title="Next Poster"
                                                        aria-label="Next Poster"
                                                    >
                                                        <ChevronRight size={17} strokeWidth={2.2} />
                                                    </button>

                                                    <div className="position-absolute bottom-0 start-50 translate-middle-x mb-3 d-flex gap-1.5" style={{ zIndex: 15 }}>
                                                        {modalImages.map((_, idx) => (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                onClick={(e) => { e.stopPropagation(); setModalImageIndex(idx); }}
                                                                className="border-0 p-0 carousel-dot-compact"
                                                                style={{
                                                                    width: idx === activeModalImgIndex ? '18px' : '7px',
                                                                    height: '7px',
                                                                    borderRadius: '4px',
                                                                    backgroundColor: idx === activeModalImgIndex ? '#881313' : 'rgba(15, 23, 42, 0.35)',
                                                                    cursor: 'pointer'
                                                                }}
                                                                aria-label={`Poster ${idx + 1}`}
                                                            />
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                        </div>

                                        <div className="mt-2 d-flex align-items-center justify-content-center gap-1.5" style={{ fontSize: '12px', color: '#475569' }}>
                                            <ShieldCheck size={14} strokeWidth={2.2} style={{ color: '#881313' }} />
                                            <span>
                                                {modalImages.length > 1 ? `Poster ${activeModalImgIndex + 1} of ${modalImages.length} \u2022 ` : ''}
                                                Official EARIST Special Opportunity Program Poster
                                            </span>
                                        </div>
                                    </div>

                                    {/* Right Curriculum Details */}
                                    <div className="col-lg-7 d-flex flex-column" style={{ gap: '16px' }}>
                                        {detailProgramModal.defaultTesdaCert && (
                                            <div className="rounded-3 p-3" style={{ backgroundColor: '#faf8f5', border: '1px solid #e5e7eb' }}>
                                                <div className="d-flex align-items-center gap-2 fw-bold text-uppercase" style={{ fontSize: '11px', letterSpacing: '0.05em', color: '#881313' }}>
                                                    <Award size={15} strokeWidth={2.2} />
                                                    <span>National Certification Standard</span>
                                                </div>
                                                <div className="font-editorial fw-bold mt-1" style={{ fontSize: '17px', color: '#111827' }}>
                                                    {detailProgramModal.defaultTesdaCert}
                                                </div>
                                                <div className="mt-1" style={{ fontSize: '12.5px', color: '#475569' }}>
                                                    Accredited by the Technical Education and Skills Development Authority (TESDA).
                                                </div>
                                            </div>
                                        )}

                                        <div>
                                            <h6 className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-2" style={{ fontSize: '12px', letterSpacing: '0.05em', color: '#881313' }}>
                                                <BookOpen size={14} strokeWidth={2.2} />
                                                <span>Program Description</span>
                                            </h6>
                                            <p className="mb-0" style={{ lineHeight: '1.65', fontSize: '14px', color: '#374151' }}>
                                                {detailProgramModal.details || detailProgramModal.brief || 'Comprehensive competency-based vocational training program designed to deliver industry-relevant practical knowledge and technical proficiency.'}
                                            </p>
                                        </div>

                                        {detailProgramModal.whatToExpect && detailProgramModal.whatToExpect.length > 0 && (
                                            <div style={{ paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                                                <h6 className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-2" style={{ fontSize: '12px', letterSpacing: '0.05em', color: '#881313' }}>
                                                    <GraduationCap size={15} strokeWidth={2.2} />
                                                    <span>What You Master &amp; Practice</span>
                                                </h6>
                                                <ul className="list-unstyled mb-0 d-flex flex-column" style={{ gap: '8px' }}>
                                                    {detailProgramModal.whatToExpect.map((exp, i) => (
                                                        <li key={i} className="d-flex align-items-start gap-2" style={{ fontSize: '13.5px', lineHeight: '1.5', color: '#374151' }}>
                                                            <CheckCircle2 size={15} strokeWidth={2.2} className="flex-shrink-0" style={{ color: '#881313', marginTop: '2px' }} />
                                                            <span>{exp}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {detailProgramModal.careerOutcomes && detailProgramModal.careerOutcomes.length > 0 && (
                                            <div style={{ paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                                                <h6 className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-2" style={{ fontSize: '12px', letterSpacing: '0.05em', color: '#881313' }}>
                                                    <Briefcase size={14} strokeWidth={2.2} />
                                                    <span>Target Career Pathways</span>
                                                </h6>
                                                <div className="d-flex flex-wrap gap-2">
                                                    {detailProgramModal.careerOutcomes.map((career, idxC) => (
                                                        <span
                                                            key={idxC}
                                                            className="fw-medium"
                                                            style={{
                                                                backgroundColor: '#f8fafc',
                                                                color: '#1e293b',
                                                                border: '1px solid #cbd5e1',
                                                                padding: '6px 12px',
                                                                fontSize: '12.5px',
                                                                borderRadius: '8px'
                                                            }}
                                                        >
                                                            {career}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Crisp Footer Strip */}
                            <div
                                className="px-4 py-3 d-flex flex-wrap align-items-center justify-content-between gap-2 flex-shrink-0"
                                style={{ backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}
                            >
                                <span style={{ fontSize: '12.5px', color: '#475569' }}>
                                    <strong>Delivery Format:</strong> {detailProgramModal.workshopType || 'Competency-Based Laboratory & Workshop Training'} (Free Tuition)
                                </span>
                                <button
                                    type="button"
                                    onClick={onCloseProgram}
                                    className="btn text-white fw-semibold px-4 rounded-3"
                                    style={{ backgroundColor: '#881313', fontSize: '13px' }}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </>
    );
};

export default LandingModals;

