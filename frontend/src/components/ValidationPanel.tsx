
import type { ErrorSample, Validation } from "../types";

const pct = (value: number) => `${Math.round(value * 100)}%`;

function Metric({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  const percentage = Math.max(0, Math.min(100, value * 100));

  return (
    <article className="pp-validation-metric">
      <span className="pp-validation-metric-icon">◈</span>
      <div className="pp-validation-metric-label">{label}</div>
      <strong>{pct(value)}</strong>
      <div
        className="pp-validation-progress"
        role="img"
        aria-label={`${label}: ${pct(value)}`}
      >
        <span style={{ width: `${percentage}%` }} />
      </div>
      <small>Model evaluation score</small>
    </article>
  );
}

function Errors({
  title,
  rows,
}: {
  title: string;
  rows?: ErrorSample[];
}) {
  if (!rows?.length) return null;

  return (
    <section className="pp-validation-card">
      <div className="pp-validation-section-heading">
        <div>
          <span className="pp-validation-eyebrow">ERROR ANALYSIS</span>
          <h3>{title}</h3>
          <p>Where the predicted results differ from hand-labelled data.</p>
        </div>
        <span className="pp-validation-error-count">
          {rows.length} errors
        </span>
      </div>

      <div className="pp-validation-table-wrap">
        <table className="pp-validation-table">
          <thead>
            <tr>
              <th>Customer feedback</th>
              <th>Expected label</th>
              <th>Predicted label</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.text}-${index}`}>
                <td>{row.text}</td>
                <td>
                  <span className="pp-validation-label expected">
                    {row.expected}
                  </span>
                </td>
                <td>
                  <span className="pp-validation-label predicted">
                    {row.got}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function ValidationPanel({
  v,
}: {
  v: Validation | null;
}) {
  if (!v) {
    return (
      <section className="pp-validation-empty">
        <div className="pp-validation-empty-icon">◎</div>
        <span className="pp-validation-eyebrow">MODEL EVALUATION</span>
        <h2>No hand-labelled data available</h2>
        <p>
          Accuracy can only be measured when your imported file contains a
          <code> label_type </code>
          column filled in manually with labels such as pain_point,
          feature_request, praise or neutral.
        </p>
        <div className="pp-validation-info">
          <strong>How to view this dashboard</strong>
          <span>
            Import your team's labelled.csv file, upload
            backend/data/heldout_eval.csv, or click Load demo data.
          </span>
        </div>
      </section>
    );
  }

  const grouping = v.feature_grouping;

  return (
    <section className="pp-validation">
      <header className="pp-validation-header">
        <div>
          <span className="pp-validation-eyebrow">
            MODEL QUALITY & PERFORMANCE
          </span>
          <h2>Validation dashboard</h2>
          <p>
            Evaluate how accurately the system identifies pain points,
            classifies feedback and groups related feature requests.
          </p>
        </div>
        <div className="pp-validation-header-icon">✓</div>
      </header>

      <div className="pp-validation-overview">
        <div>
          <span>Evaluation dataset</span>
          <strong>{v.labelled_rows.toLocaleString()}</strong>
          <small>Hand-labelled feedback rows</small>
        </div>
        <div>
          <span>Evaluation status</span>
          <strong className="pp-validation-status">
            <i /> Evaluated
          </strong>
          <small>Based on labelled records</small>
        </div>
      </div>

      <section className="pp-validation-section">
        <div className="pp-validation-section-heading">
          <div>
            <span className="pp-validation-eyebrow">DETECTION PERFORMANCE</span>
            <h3>Pain-point detection</h3>
            <p>How effectively the model identifies customer pain points.</p>
          </div>
        </div>

        <div className="pp-validation-metrics">
          <Metric
            label="Precision"
            value={v.pain_point_detection.precision}
          />
          <Metric
            label="Recall"
            value={v.pain_point_detection.recall}
          />
          <Metric
            label="F1 score"
            value={v.pain_point_detection.f1}
          />
        </div>
      </section>

      <section className="pp-validation-section">
        <div className="pp-validation-section-heading">
          <div>
            <span className="pp-validation-eyebrow">CLASSIFICATION QUALITY</span>
            <h3>Classification and themes</h3>
            <p>Performance across feedback types and detected themes.</p>
          </div>
        </div>

        <div className="pp-validation-metrics">
          <Metric
            label="Feedback-type accuracy"
            value={v.type_accuracy}
          />
          {v.theme_accuracy !== undefined && (
            <Metric
              label="Theme accuracy"
              value={v.theme_accuracy}
            />
          )}
        </div>
      </section>

      {grouping && (
        <section className="pp-validation-section">
          <div className="pp-validation-section-heading">
            <div>
              <span className="pp-validation-eyebrow">CLUSTERING QUALITY</span>
              <h3>Feature grouping</h3>
              <p>
                Measure how accurately related feature requests are grouped.
              </p>
            </div>
          </div>

          <div className="pp-validation-metrics">
            <Metric
              label="Pairwise precision"
              value={grouping.pairwise_precision}
            />
            <Metric
              label="Pairwise recall"
              value={grouping.pairwise_recall}
            />
            <Metric
              label="Adjusted Rand index"
              value={grouping.adjusted_rand_index}
            />
          </div>

          <div className="pp-validation-group-summary">
            <div>
              <span>Groups identified</span>
              <strong>{grouping.found_groups}</strong>
            </div>
            <div>
              <span>Actual labelled groups</span>
              <strong>{grouping.true_groups}</strong>
            </div>
          </div>
          <p className="pp-validation-note">
            Compares the groups discovered by the model with the groups
            represented in the hand-labelled dataset.
          </p>
        </section>
      )}

      <div className="pp-validation-errors">
        <Errors
          title="Misclassified feedback"
          rows={v.type_errors}
        />
        <Errors
          title="Incorrect theme predictions"
          rows={v.theme_errors}
        />
        {!v.type_errors?.length && !v.theme_errors?.length && (
          <div className="pp-validation-no-errors">
            <span>✓</span>
            No classification or theme errors were returned in this evaluation.
          </div>
        )}
      </div>

      <div className="pp-validation-footnote">
        <strong>Understanding these metrics</strong>
        <p>
          Precision measures how many predicted positives were correct.
          Recall measures how many actual positives were identified.
          F1 score balances precision and recall. Higher scores generally
          indicate better performance, but should be interpreted alongside
          the dataset size and label quality.
        </p>
      </div>
    </section>
  );
}
