export default function CareerPathwaySummary({ pathway, isSelected, onSelect }) {
  const { role, evidence, next_step: nextStep } = pathway;
  const isDirect = role.match_type === 'Direct Curricular Match';

  return (
    <section aria-labelledby="featured-career-heading" className="border-top py-3">
      <h5 id="featured-career-heading" className="small fw-bold text-secondary mb-2">
        {isDirect ? 'Top curriculum match' : 'Career to explore'}
      </h5>
      <button
        type="button"
        className={`btn btn-sm rounded-pill fw-semibold text-start d-inline-flex flex-wrap align-items-center gap-2 ${isSelected ? 'btn-danger' : 'btn-outline-danger'}`}
        aria-pressed={isSelected}
        onClick={onSelect}
      >
        <span>{role.title}</span>
        <span className="text-nowrap">{role.match_score} pts</span>
      </button>
      <dl className="row g-2 small mb-0 mt-2">
        <div className="col-12 col-md-6">
          <dt className="text-dark">Why it matches</dt>
          <dd className="text-secondary mb-0">
            <span>{evidence.competency}</span>
            <span className="d-block">{evidence.label}</span>
          </dd>
        </div>
        <div className="col-12 col-md-6">
          <dt className="text-dark">Next step</dt>
          <dd className="text-secondary mb-0">
            {nextStep.kind === 'build'
              ? <>Try a beginner exercise in <strong>{nextStep.competency}</strong>.</>
              : <>Create a small work sample that demonstrates <strong>{nextStep.competency}</strong>.</>}
          </dd>
        </div>
      </dl>
    </section>
  );
}
