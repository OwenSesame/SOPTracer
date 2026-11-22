const percent = value => value == null ? '—' : `${value}%`;
const decimal = value => value == null ? '—' : value.toFixed(3);

const ILLUSTRATIVE_MATRIX = [[6, 2], [3, 9]];

function ConfusionMatrix({ caption, matrix }) {
  return (
    <div className="table-responsive">
      <table className="table table-sm w-auto mb-0">
        <caption className="caption-top">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Actual outcome</th>
            <th scope="col">Predicted other</th>
            <th scope="col">Predicted in-field</th>
          </tr>
        </thead>
        <tbody>
          <tr><th scope="row">Other outcome</th><td>{matrix[0][0]}</td><td>{matrix[0][1]}</td></tr>
          <tr><th scope="row">In-field employment</th><td>{matrix[1][0]}</td><td>{matrix[1][1]}</td></tr>
        </tbody>
      </table>
    </div>
  );
}

function TrainingDetails({ diagnostics, evaluated, outcomes }) {
  return (
    <details className="mt-3 border-top pt-2">
      <summary className="py-2 fw-semibold">How the model is trained</summary>
      <ol className="small ps-4 mb-0">
        <li className="mb-3">
          <h5 className="fs-6 fw-semibold mb-1">Choose eligible historical records</h5>
          <p className="mb-1">
            The pipeline checks approved alumni records in MongoDB for completed training and a usable tracer outcome.
            Employed alumni need a relevance rating from 1 to 5. Current takers and legacy batch outcomes without a recorded source are excluded.
          </p>
          {diagnostics?.real_samples != null && (
            <p className="mb-1">
              {diagnostics.registry_samples != null && <>{diagnostics.registry_samples} approved registry records · </>}
              {diagnostics.real_samples} eligible historical records
              {diagnostics.synthetic_samples != null && ` · ${diagnostics.synthetic_samples} synthetic records`}
            </p>
          )}
          {outcomes && (
            <p className="mb-0">Eligible outcomes: {outcomes.in_field} in-field employment · {outcomes.other} other outcomes.</p>
          )}
        </li>
        <li className="mb-3">
          <h5 className="fs-6 fw-semibold mb-1">Define the outcome and inputs</h5>
          <p className="mb-1">
            <strong>Positive outcome:</strong> Reported employment with field relevance of at least 3 out of 5.
            Other outcomes include unemployment and employment with a relevance rating below 3.
          </p>
          <p className="mb-0">
            <strong>Random Forest inputs:</strong> Program employment rate, average field relevance for the program,
            TESDA certification status, and completed-program count.
          </p>
        </li>
        <li className="mb-3">
          <h5 className="fs-6 fw-semibold mb-1">Train and validate</h5>
          <p className="mb-1">
            {diagnostics?.split_ratio ?? '80/20 stratified holdout'} ·{' '}
            {diagnostics?.validation_method ?? 'Five-fold stratified cross-validation on the training partition'}
          </p>
          <p className="mb-1">
            Stratification preserves the outcome mix. Program rates are recalculated inside each training fold.
            The holdout is reserved for final testing.
          </p>
          {evaluated && (
            <p className="mb-0">{diagnostics.train_samples} training records · {diagnostics.test_samples} holdout records</p>
          )}
        </li>
        <li>
          <h5 className="fs-6 fw-semibold mb-1">Calculate and compare scores</h5>
          <p className="mb-1">
            <strong>Accuracy</strong> is correct predictions divided by holdout records.
            {' '}<strong>F1</strong> combines precision and recall for the in-field employment outcome.
            The majority baseline predicts the most frequent training outcome for every record in the same holdout.
          </p>
          {evaluated && diagnostics.confusion_matrix && (
            <ConfusionMatrix caption="Measured holdout confusion matrix" matrix={diagnostics.confusion_matrix} />
          )}
        </li>
      </ol>
      <details className="rounded-3 border bg-light mt-3 px-3">
        <summary className="py-2 fw-semibold">Worked example (illustrative data)</summary>
        <div className="small pb-3">
          <p className="mb-1">These fabricated counts illustrate the calculations for a 20-record holdout.</p>
          <ConfusionMatrix caption="Illustrative confusion matrix" matrix={ILLUSTRATIVE_MATRIX} />
          <ul className="ps-3 mt-2 mb-0">
            <li><strong>Accuracy:</strong> (6 correct other + 9 correct in-field) ÷ 20 = 75%.</li>
            <li><strong>F1:</strong> (2 × 9) ÷ (2 × 9 + 2 false positives + 3 false negatives) ≈ 0.783.</li>
            <li><strong>Majority baseline:</strong> If in-field employment was most common in training, it would get 12 of these 20 records right (60%).</li>
          </ul>
        </div>
      </details>
    </details>
  );
}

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
                    <dd className="mb-0">
                      {count} eligible <span className="text-body-secondary">
                        · {count < minimum ? `${minimum - count} more needed` : 'minimum met'}
                      </span>
                    </dd>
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
      <TrainingDetails diagnostics={diagnostics} evaluated={evaluated} outcomes={outcomes} />
    </section>
  );
}
