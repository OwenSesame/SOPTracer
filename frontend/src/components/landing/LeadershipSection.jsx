import { ScrollReveal } from './ScrollMotion';

const LeadershipSection = ({ leaders, onSelectLeader }) => {
    const getInitials = (name) => {
        const cleaned = name.replace(/^(Engr\.|Prof\.|Ms\.|Mr\.|Dr\.)\s*/i, '').trim();
        const parts = cleaned.split(/\s+/).filter(Boolean);
        if (parts.length === 0) return 'SOP';
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    };

    return (
        <section id="leadership-section" className="editorial-band-stone preview-band-leadership">
            <div className="preview-shell-container">
                <ScrollReveal>
                    <div style={{ marginBottom: '24px' }}>
                        <h2 className="font-editorial fw-bold text-dark mb-1 preview-heading-h2">
                            Program Leadership
                        </h2>
                        <p className="mb-0" style={{ fontSize: '14px', color: '#4b5563' }}>
                            Click an administrator to inspect their institutional profile poster instead of shifting page scroll.
                        </p>
                    </div>
                </ScrollReveal>

                <div className="row preview-grid-20">
                    {leaders.map((leader, idx) => (
                        <div key={leader.id} className="col-md-4">
                            <ScrollReveal className="h-100" delay={idx * 70}>
                                <button
                                    type="button"
                                    onClick={() => onSelectLeader(leader)}
                                    className="leader-card-studio h-100 d-flex flex-column justify-content-between"
                                >
                                    <div>
                                        <div className="leader-initials-badge" style={{ marginBottom: '12px' }}>
                                            {getInitials(leader.name)}
                                        </div>
                                        <div className="font-editorial fw-bold text-dark" style={{ fontSize: '16px', lineHeight: '1.35' }}>
                                            {leader.name}
                                        </div>
                                        <div className="fw-semibold" style={{ fontSize: '12px', color: '#881313', marginTop: '2px' }}>
                                            {leader.role}
                                        </div>
                                        {leader.sub && (
                                            <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                                                {leader.sub}
                                            </div>
                                        )}
                                    </div>
                                </button>
                            </ScrollReveal>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default LeadershipSection;
