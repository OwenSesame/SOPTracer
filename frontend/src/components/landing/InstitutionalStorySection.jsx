import { ScrollReveal, CountUpNumber } from './ScrollMotion';

const InstitutionalStorySection = ({ programCount = 25 }) => {
    return (
        <section id="roots-section" className="editorial-band-ivory preview-band-story">
            <div className="preview-shell-container preview-story-stack">
                {/* Narrative + Abstract / Rationale Columns */}
                <ScrollReveal>
                    <div className="row preview-grid-32 align-items-start">
                        <div className="col-lg-5 d-flex flex-column" style={{ gap: '12px' }}>
                            <div className="rounded-pill" style={{ width: '40px', height: '4px', backgroundColor: '#881313' }} />
                            <h2 className="font-editorial fw-bold text-dark mb-0 preview-heading-h2">
                                Our Roots &amp; Public Mandate
                            </h2>
                            <p className="mb-0" style={{ fontSize: '15px', lineHeight: '1.65', color: '#374151' }}>
                                Established by EARIST in 1945 in alliance with the City Government of Manila, the Special Opportunity Program delivers tuition-free vocational education where barriers to formal schooling exist.
                            </p>
                            <p className="mb-0" style={{ fontSize: '14px', lineHeight: '1.65', color: '#4b5563' }}>
                                It prioritizes out-of-school youth, displaced workers, solo parents, and persons with disabilities through practical shop hours and real industry equipment.
                            </p>
                        </div>

                        <div className="col-lg-7">
                            <div className="row preview-grid-24 pt-2 pt-lg-0">
                                <div className="col-md-6">
                                    <div className="d-flex flex-column" style={{ borderTop: '2px solid #881313', paddingTop: '16px', gap: '8px' }}>
                                        <h3 className="font-editorial fw-bold text-dark mb-0" style={{ fontSize: '18px' }}>
                                            The Abstract
                                        </h3>
                                        <p className="mb-0" style={{ fontSize: '14px', lineHeight: '1.65', color: '#4b5563' }}>
                                            A scalable government-academe-industry partnership pairing community-based vocational instruction with graduate employment telemetry and competency matching.
                                        </p>
                                    </div>
                                </div>
                                <div className="col-md-6">
                                    <div className="d-flex flex-column" style={{ borderTop: '2px solid #eab308', paddingTop: '16px', gap: '8px' }}>
                                        <h3 className="font-editorial fw-bold text-dark mb-0" style={{ fontSize: '18px' }}>
                                            The Rationale
                                        </h3>
                                        <p className="mb-0" style={{ fontSize: '14px', lineHeight: '1.65', color: '#4b5563' }}>
                                            Skills mastery is the fastest lever for economic mobility&mdash;converting marginalized residents into TESDA-certified professionals rather than treating support as welfare.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </ScrollReveal>

                {/* Institutional Scale Metrics Strip (Animated Moving Numbers on Viewport Entry) */}
                <ScrollReveal delay={60}>
                    <div className="preview-kpi-strip">
                        <div>
                            <CountUpNumber
                                target={1945}
                                start={1900}
                                duration={850}
                                className="preview-kpi-value"
                            />
                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginTop: '4px' }}>
                                Heritage Founded at EARIST
                            </div>
                        </div>
                        <div>
                            <CountUpNumber
                                target={programCount}
                                start={0}
                                duration={850}
                                className="preview-kpi-value"
                            />
                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginTop: '4px' }}>
                                Accredited Vocational Clusters
                            </div>
                        </div>
                        <div>
                            <CountUpNumber
                                target={500}
                                start={0}
                                suffix="+"
                                duration={950}
                                className="preview-kpi-value"
                            />
                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginTop: '4px' }}>
                                Target Scholars Yearly
                            </div>
                        </div>
                        <div>
                            <CountUpNumber
                                target={85}
                                start={0}
                                suffix="%+"
                                duration={950}
                                className="preview-kpi-value"
                            />
                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginTop: '4px' }}>
                                TESDA NC Passing Goal
                            </div>
                        </div>
                    </div>
                </ScrollReveal>

                {/* Short-Term & Long-Term Goals */}
                <div className="row preview-grid-32">
                    <div className="col-md-6">
                        <ScrollReveal className="h-100" delay={40}>
                            <div className="goal-card-editorial">
                                <div className="d-flex align-items-center" style={{ gap: '12px' }}>
                                    <span
                                        className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: '36px', height: '36px', backgroundColor: '#fef3c7', color: '#92400e', fontSize: '15px' }}
                                    >
                                        <i className="bi bi-flag-fill"></i>
                                    </span>
                                    <h3 className="font-editorial fw-bold text-dark mb-0" style={{ fontSize: '20px' }}>
                                        Short-Term Objectives
                                    </h3>
                                </div>
                                <ul className="list-unstyled mb-0 d-flex flex-column" style={{ gap: '8px', fontSize: '14px', color: '#374151', lineHeight: '1.6', paddingLeft: '4px' }}>
                                    <li>&bull; Train &amp; TESDA-certify at least 500 beneficiaries annually.</li>
                                    <li>&bull; Achieve an 85%+ National Certification passing rate per batch.</li>
                                    <li>&bull; Upgrade workshop tools and expand industry hiring pipelines.</li>
                                </ul>
                            </div>
                        </ScrollReveal>
                    </div>

                    <div className="col-md-6">
                        <ScrollReveal className="h-100" delay={110}>
                            <div className="goal-card-editorial" style={{ borderColor: '#e2e8f0' }}>
                                <div className="d-flex align-items-center" style={{ gap: '12px' }}>
                                    <span
                                        className="rounded-circle d-inline-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{ width: '36px', height: '36px', backgroundColor: '#fee2e2', color: '#881313', fontSize: '15px' }}
                                    >
                                        <i className="bi bi-globe-americas"></i>
                                    </span>
                                    <h3 className="font-editorial fw-bold text-dark mb-0" style={{ fontSize: '20px' }}>
                                        Long-Term Vision
                                    </h3>
                                </div>
                                <ul className="list-unstyled mb-0 d-flex flex-column" style={{ gap: '8px', fontSize: '14px', color: '#374151', lineHeight: '1.6', paddingLeft: '4px' }}>
                                    <li>&bull; Sustain SOP as a permanent Manila workforce anchor institution.</li>
                                    <li>&bull; Maintain 80%+ graduate placement in gainful jobs or enterprise.</li>
                                    <li>&bull; Replicate the tracer-backed curriculum across partner LGUs.</li>
                                </ul>
                            </div>
                        </ScrollReveal>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default InstitutionalStorySection;
