export function ProgramImpactCohortBadge({ program }) {
  const count = program.evidence_counts?.certification_cohort;
  if (!Number.isInteger(count) || count < 0) return null;

  return (
    <span className="badge bg-light text-secondary border">
      {count} completed {count === 1 ? 'record' : 'records'}
    </span>
  );
}

export default function ProgramImpactEvidence({ program }) {
  const counts = program.evidence_counts;
  if (!counts) return null;

  const employed = program.employed_count ?? program.employedCount;
  const factors = [
    ['Employment status', counts.employment],
    ['Field relevance', counts.field_alignment],
    ['Certification cohort', counts.certification_cohort],
    ['Time to employment', counts.timeframe]
  ];

  return (
    <div className="bg-light rounded p-3 mb-3">
      <div className="small fw-bold text-dark mb-1">
        <i className="bi bi-clipboard2-data me-2 text-primary" aria-hidden="true"></i>Records behind this score
      </div>
      <p className="small text-secondary mb-2">
        {employed} of {counts.certification_cohort} completed program records report employment.
        Scores based on few responses can change substantially as more records are added.
      </p>
      <dl className="row g-2 mb-0 small">
        {factors.map(([label, count]) => (
          <div key={label} className="col-6">
            <dt className="fw-semibold">{label}</dt>
            <dd className="mb-0 text-secondary">{count} {count === 1 ? 'record' : 'records'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
