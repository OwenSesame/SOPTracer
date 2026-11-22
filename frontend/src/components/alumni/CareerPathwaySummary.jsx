export default function CareerPathwaySummary({ pathway, isSelected, onSelect }) {
  const { role, evidence } = pathway;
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
      <dl className="small mb-0 mt-2">
        <dt className="text-dark">Why it matches</dt>
        <dd className="text-secondary mb-0">
          <span>{evidence.competency}</span>
          <span className="d-block">{evidence.label}</span>
        </dd>
      </dl>
    </section>
  );
}
