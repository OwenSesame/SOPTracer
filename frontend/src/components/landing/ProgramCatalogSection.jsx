import { Search } from 'lucide-react';
import { ScrollReveal } from './ScrollMotion';

const ProgramCatalogSection = ({
    categories,
    displayPrograms,
    catalogStatus,
    filteredPrograms,
    selectedCategory,
    onSelectCategory,
    searchQuery,
    onSearchChange,
    suggestedProgram,
    cardImageIndices,
    setCardImageIndices,
    getProgramImages,
    getPosterUrl,
    onInspectProgram
}) => {
    return (
        <section id="catalog-section" className="editorial-band-white preview-band-catalog">
            <div className="preview-shell-container preview-catalog-stack">
                <ScrollReveal>
                    <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between" style={{ gap: '16px' }}>
                        <div>
                            <h2 className="font-editorial fw-bold text-dark mb-0 preview-heading-h2">
                                Vocational Programs &amp; Workshops
                            </h2>
                            <p className="mb-0" style={{ fontSize: '14px', color: '#4b5563', marginTop: '4px' }}>
                                {catalogStatus === 'ready' && `${displayPrograms.length} tuition-free competency clusters backed by TESDA National Certification.`}
                            </p>
                        </div>

                        <div className="w-100" style={{ maxWidth: '340px' }}>
                            <div className="position-relative d-flex align-items-center">
                                <Search
                                    size={15}
                                    strokeWidth={2}
                                    style={{ position: 'absolute', left: '12px', color: '#64748b', pointerEvents: 'none' }}
                                />
                                <input
                                    id="catalog-search-input"
                                    type="text"
                                    className="form-control program-search-studio"
                                    placeholder="Search programming, welding..."
                                    value={searchQuery}
                                    onChange={(e) => onSearchChange(e.target.value)}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        className="btn btn-link position-absolute end-0 pe-3 text-secondary p-0 text-decoration-none"
                                        onClick={() => onSearchChange('')}
                                        title="Clear search"
                                        aria-label="Clear search"
                                    >
                                        <i className="bi bi-x-circle-fill"></i>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </ScrollReveal>

                {/* Sticky Category Filter Bar */}
                <div className="sticky-catalog-bar">
                    <div className="d-flex flex-wrap" style={{ gap: '8px' }}>
                        {categories.map((cat) => {
                            const count = cat.id === 'all'
                                ? displayPrograms.length
                                : displayPrograms.filter((p) => p.category === cat.id).length;
                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    className={`cat-pill-studio ${selectedCategory === cat.id ? 'active' : ''}`}
                                    onClick={() => onSelectCategory(cat.id)}
                                >
                                    <i className={`bi ${cat.icon}`}></i>
                                    <span>{cat.label}</span>
                                    <span
                                        className="rounded-pill px-1.5"
                                        style={{
                                            fontSize: '11px',
                                            backgroundColor: selectedCategory === cat.id ? 'rgba(255, 255, 255, 0.22)' : '#e2e8f0',
                                            color: selectedCategory === cat.id ? '#ffffff' : '#334155'
                                        }}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {suggestedProgram && !searchQuery && (
                        <div className="d-flex align-items-center gap-2 pt-2" style={{ fontSize: '12px', color: '#64748b' }}>
                            <span>Recently inspected:</span>
                            <button
                                type="button"
                                className="btn btn-sm rounded-pill fw-semibold d-inline-flex align-items-center gap-1 px-2.5 py-0.5"
                                style={{
                                    backgroundColor: '#fef2f2',
                                    color: '#881313',
                                    border: '1px solid #fecaca',
                                    fontSize: '12px'
                                }}
                                onClick={() => onSearchChange(suggestedProgram)}
                            >
                                <span>{suggestedProgram}</span>
                                <i className="bi bi-arrow-up-right" style={{ fontSize: '11px' }}></i>
                            </button>
                        </div>
                    )}
                </div>

                {/* High-Contrast White Course Cards Grid */}
                <div className="catalog-responsive-grid">
                    {filteredPrograms.map((prog, idx) => {
                        const progId = prog._id || prog.name;
                        const progImages = getProgramImages(prog);
                        const activeImgIndex = (cardImageIndices[progId] || 0) % progImages.length;
                        const activeImg = progImages[activeImgIndex] || progImages[0];

                        return (
                            <div
                                key={progId || idx}
                                style={{
                                    contentVisibility: 'auto',
                                    containIntrinsicSize: 'auto 480px'
                                }}
                            >
                                <article className="program-card-studio">
                                    {/* Visual Poster Header */}
                                    <div
                                        className="poster-studio-wrap"
                                        onClick={() => onInspectProgram(prog, activeImgIndex)}
                                        title="Click to inspect official poster and syllabus"
                                    >
                                        <img
                                            src={getPosterUrl(activeImg)}
                                            alt={prog.name}
                                            className="poster-studio-img"
                                            loading="lazy"
                                            decoding="async"
                                        />
                                        <div className="poster-studio-overlay d-flex flex-column justify-content-between p-3">
                                            <div className="d-flex justify-content-between align-items-start gap-2">
                                                <span
                                                    className="badge rounded-pill px-2.5 py-1 fw-semibold"
                                                    style={{
                                                        backgroundColor: 'rgba(15, 23, 42, 0.78)',
                                                        color: '#fde047',
                                                        fontSize: '0.7rem'
                                                    }}
                                                >
                                                    <i className={`bi ${prog.icon || 'bi-gear-fill'} me-1`}></i>
                                                    {prog.categoryLabel || 'SOP Vocational'}
                                                </span>

                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-light rounded-circle d-flex align-items-center justify-content-center shadow-sm"
                                                    style={{ width: '30px', height: '30px', pointerEvents: 'auto' }}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onInspectProgram(prog, activeImgIndex);
                                                    }}
                                                    title="Zoom Poster"
                                                    aria-label={`Inspect ${prog.name} poster`}
                                                >
                                                    <i className="bi bi-arrows-fullscreen text-dark" style={{ fontSize: '0.75rem' }}></i>
                                                </button>
                                            </div>

                                            <div>
                                                <span
                                                    className="badge bg-dark bg-opacity-75 text-white"
                                                    style={{ fontSize: '0.7rem' }}
                                                >
                                                    <i className="bi bi-clock-history text-warning me-1"></i>
                                                    {prog.trainingDuration || 'Competency-Based'}
                                                </span>
                                            </div>
                                        </div>

                                        {progImages.length > 1 && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setCardImageIndices((prev) => {
                                                            const curr = prev[progId] || 0;
                                                            return { ...prev, [progId]: (curr - 1 + progImages.length) % progImages.length };
                                                        });
                                                    }}
                                                    className="btn position-absolute start-0 top-50 translate-middle-y text-white border-0 p-0 ps-2"
                                                    style={{ fontSize: '1.65rem', background: 'transparent', zIndex: 15 }}
                                                    title="Previous Poster"
                                                    aria-label="Previous poster"
                                                >
                                                    <i className="bi bi-chevron-left text-shadow"></i>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setCardImageIndices((prev) => {
                                                            const curr = prev[progId] || 0;
                                                            return { ...prev, [progId]: (curr + 1) % progImages.length };
                                                        });
                                                    }}
                                                    className="btn position-absolute end-0 top-50 translate-middle-y text-white border-0 p-0 pe-2"
                                                    style={{ fontSize: '1.65rem', background: 'transparent', zIndex: 15 }}
                                                    title="Next Poster"
                                                    aria-label="Next poster"
                                                >
                                                    <i className="bi bi-chevron-right text-shadow"></i>
                                                </button>
                                            </>
                                        )}
                                    </div>

                                    {/* High-Contrast Card Body */}
                                    <div className="program-card-body-preview">
                                        <div className="d-flex flex-column" style={{ gap: '8px' }}>
                                            <h3 className="font-editorial fw-bold text-dark mb-0" style={{ fontSize: '17px', lineHeight: '1.35' }}>
                                                {prog.name}
                                            </h3>

                                            {prog.defaultTesdaCert && (
                                                <div>
                                                    <span
                                                        className="badge rounded-pill d-inline-flex align-items-center gap-1 px-2.5 py-1 fw-semibold"
                                                        style={{
                                                            backgroundColor: '#fef3c7',
                                                            color: '#92400e',
                                                            border: '1px solid #fde68a',
                                                            fontSize: '11px'
                                                        }}
                                                    >
                                                        <i className="bi bi-patch-check-fill"></i>
                                                        <span>{prog.defaultTesdaCert}</span>
                                                    </span>
                                                </div>
                                            )}

                                            <p className="mb-1" style={{ fontSize: '13.5px', lineHeight: '1.58', color: '#4b5563' }}>
                                                {prog.brief}
                                            </p>

                                            {prog.whatToExpect && prog.whatToExpect.length > 0 && (
                                                <ul className="list-unstyled mb-0 d-flex flex-column" style={{ gap: '4px', paddingTop: '2px' }}>
                                                    {prog.whatToExpect.slice(0, 2).map((item, i) => (
                                                        <li key={i} className="d-flex align-items-start gap-2" style={{ fontSize: '12.5px', lineHeight: '1.45', color: '#374151' }}>
                                                            <i className="bi bi-check-circle-fill flex-shrink-0" style={{ color: '#881313', fontSize: '12px', marginTop: '2px' }}></i>
                                                            <span>{item}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    </div>

                                    {/* Edge-to-Edge Card Footer Action Strip (1:1 Preview Lining) */}
                                    <div className="program-card-footer-preview">
                                        <span className="fw-semibold text-truncate" style={{ fontSize: '12px', color: '#1e293b' }}>
                                            {prog.workshopType || 'Hands-On Workshop'}
                                        </span>
                                        <button
                                            type="button"
                                            className="btn btn-link p-0 text-decoration-none fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0"
                                            style={{ color: '#881313', fontSize: '12px', whiteSpace: 'nowrap' }}
                                            onClick={() => onInspectProgram(prog, activeImgIndex)}
                                        >
                                            <span>View Syllabus</span>
                                            <i className="bi bi-arrow-right"></i>
                                        </button>
                                    </div>
                                </article>
                            </div>
                        );
                    })}

                    {filteredPrograms.length === 0 && (
                        <div className="text-center py-5 border border-dashed rounded-4" style={{ gridColumn: '1 / -1', borderColor: '#cbd5e1', backgroundColor: '#f8fafc' }}>
                            <i className="bi bi-search fs-1 d-block mb-3" style={{ color: '#881313' }}></i>
                            {catalogStatus === 'loading' && <h5 className="text-dark fw-bold" role="status">Loading programs…</h5>}
                            {catalogStatus === 'error' && <h5 className="text-dark fw-bold" role="alert">The program catalog could not load. Refresh the page to try again.</h5>}
                            {catalogStatus === 'ready' && <h5 className="text-dark fw-bold">{displayPrograms.length ? 'No matching programs found' : 'No programs are currently offered'}</h5>}
                            {catalogStatus === 'ready' && displayPrograms.length > 0 && <p className="small text-secondary mb-3">
                                Try searching with another keyword like &ldquo;welding&rdquo;, &ldquo;computer&rdquo;, &ldquo;baking&rdquo;, or &ldquo;electrical&rdquo;.
                            </p>}
                            {catalogStatus === 'ready' && searchQuery && (
                                <button
                                    type="button"
                                    className="btn btn-sm rounded-pill px-3 fw-semibold text-white"
                                    style={{ backgroundColor: '#881313' }}
                                    onClick={() => onSearchChange('')}
                                >
                                    Clear Search
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};

export default ProgramCatalogSection;

