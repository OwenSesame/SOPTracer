const percent = value => value == null ? '—' : `${value}%`;
const decimal = value => value == null ? '—' : value.toFixed(3);

export default function ModelDiagnostics({ diagnostics, refreshing, retraining, onRefresh, onRetrain }) {
  const evaluated = diagnostics?.status === 'evaluated';
  const insufficient = diagnostics?.status === 'insufficient_data';
  const historicalCount = diagnostics?.real_samples;
  const hasDataDetails = historicalCount != null;
  const outcomes = diagnostics?.outcome_counts;
  const minimum = diagnostics?.minimum_records_per_outcome;
  const baseline = diagnostics?.holdout_baseline;
  const difference = baseline?.model_difference_pp;
  const metrics = evaluated ? [
    ['Cross-validation accuracy', percent(diagnostics.cross_validated_accuracy)],
    ['Holdout accuracy', percent(diagnostics.test_accuracy)],
    ...(baseline ? [['Majority baseline', percent(baseline.accuracy)]] : []),
    ['Holdout F1', decimal(diagnostics.f1_score)],
    ['Holdout precision', decimal(diagnostics.precision)],
    ['Holdout recall', decimal(diagnostics.recall)]
  ] : [];

  return (
    <section className="card bg-white p-3 p-sm-4 shadow-sm" aria-labelledby="model-diagnostics-title">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
        <div>
          <h4 id="model-diagnostics-title" className="h5 fw-bold mb-2">Model evaluation</h4>
          <p role="status" className="mb-0 fw-semibold">
            {retraining ? 'Evaluating model…' : refreshing ? 'Loading model evaluation…' :
              insufficient ? 'Not enough data to evaluate' :
              evaluated ? 'Evaluation available' : 'Model evaluation unavailable'}
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-secondary" disabled={refreshing || retraining} onClick={onRefresh}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <button type="button" className={`btn ${evaluated ? 'btn-primary' : 'btn-outline-secondary'}`}
            disabled={refreshing || retraining} onClick={onRetrain}>
            {retraining ? 'Evaluating…' : 'Retrain model'}
          </button>
        </div>
      </div>
      {insufficient && (
        <div className="rounded-3 bg-light p-3">
          {hasDataDetails && (
            <p className="mb-1 fw-semibold">{historicalCount} eligible historical {historicalCount === 1 ? 'record' : 'records'}</p>
          )}
          <p className="small text-body-secondary mb-0">
            {minimum != null ? `Evaluation requires at least ${minimum} eligible records in each outcome group.` : diagnostics.reason}
          </p>
          {outcomes && minimum != null && (
            <dl className="row g-2 mt-1 mb-0">
              {[
                ['In-field employment', outcomes.in_field],
                ['Other employment outcomes', outcomes.other]
              ].map(([label, count]) => (
                <div key={label} className="col-12 col-sm-6">
                  <div className="h-100 rounded-2 border bg-white p-2">
                    <dt className="small fw-semibold">{label}</dt>
                    <dd className="mb-0">{count} eligible <span className="text-body-secondary">· {minimum} required</span></dd>
                  </div>
                </div>
              ))}
            </dl>
          )}
          <p className="small text-body-secondary mt-2 mb-0">After adding tracer records, use Retrain model to check again.</p>
        </div>
      )}
      {evaluated && (
        <>
          <p className="small text-body-secondary">Trained {new Date(diagnostics.last_trained_at).toLocaleString()}</p>
          <dl className="row g-2 mb-0">
            {metrics.map(([label, value]) => (
              <div key={label} className="col-6 col-lg">
                <div className="h-100 rounded-2 border bg-light p-2 p-sm-3">
                  <dt className="small">{label}</dt>
                  {label === 'Holdout accuracy' && diagnostics.test_correct != null && (
                    <dd className="small text-body-secondary mb-0">{diagnostics.test_correct} of {diagnostics.test_samples} correct</dd>
                  )}
                  {label === 'Majority baseline' && (
                    <dd className="small text-body-secondary mb-0">{baseline.correct} of {diagnostics.test_samples} correct</dd>
                  )}
                  <dd className="fs-4 fw-semibold mb-0">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
          {difference != null && (
            <p className="small text-body-secondary mt-2 mb-0">
              {difference === 0 ? 'The model matched the majority baseline.' :
                `The model scored ${Math.abs(difference)} percentage points ${difference > 0 ? 'above' : 'below'} the majority baseline.`}
              {' '}The baseline predicts the most common training outcome for every holdout record.
            </p>
          )}
        </>
      )}
      {(hasDataDetails || evaluated) && (
        <details className="mt-3 border-top pt-2">
          <summary className="py-2 fw-semibold">Evaluation details</summary>
          {hasDataDetails && (
            <p className="small text-body-secondary mb-2">
              {diagnostics.data_provenance} · {historicalCount} historical · {diagnostics.synthetic_samples} synthetic
            </p>
          )}
          {diagnostics.target_kpi && <p className="small mb-2">Outcome measured: {diagnostics.target_kpi}</p>}
          {diagnostics.registry_samples != null && (
            <p className="small mb-2">At evaluation: {diagnostics.registry_samples} approved registry records · {historicalCount} eligible model records
              {evaluated && ` · ${diagnostics.test_samples} holdout records`}</p>
          )}
          {evaluated && (
            <>
              <p className="small mb-2">
                {diagnostics.validation_method} · {diagnostics.train_samples} training records · {diagnostics.test_samples} holdout records
              </p>
              <div className="table-responsive">
                <table className="table table-sm w-auto mb-0">
                  <caption>Holdout confusion matrix</caption>
                  <thead><tr><th scope="col">Actual</th><th scope="col">Predicted negative</th><th scope="col">Predicted positive</th></tr></thead>
                  <tbody>
                    {diagnostics.confusion_matrix.map((row, i) => (
                      <tr key={i}><th scope="row">{i ? 'Positive' : 'Negative'}</th><td>{row[0]}</td><td>{row[1]}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </details>
      )}
    </section>
  );
}
