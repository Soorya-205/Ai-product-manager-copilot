import { useMemo, useState } from "react";
import type {
  CleaningReport,
  ErrorSample,
  FeedbackRow,
  Validation,
} from "../types";

const pct = (v: number) => `${Math.round(v * 100)}%`;

const TYPES = ["pain_point", "feature_request", "praise", "neutral"] as const;

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <div className="top">{label}</div>
      <strong>{pct(value)}</strong>
    </div>
  );
}

function Errors({ title, rows }: { title: string; rows?: ErrorSample[] }) {
  if (!rows?.length) return null;
  return (
    <div className="panel">
      <h3>{title}</h3>
      <p className="sub">Where the rules disagreed with the hand labels</p>
      <table className="tbl">
        <thead>
          <tr>
            <th>Feedback</th>
            <th>Expected</th>
            <th>Got</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.text}>
              <td>{r.text}</td>
              <td>{r.expected}</td>
              <td>{r.got}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Props {
  v: Validation | null;
  cleaning?: CleaningReport;
  feedback?: FeedbackRow[];
}

export default function ValidationPanel({ v, cleaning, feedback = [] }: Props) {
  const [reviews, setReviews] = useState<
    Record<number, { status: "approved" | "corrected"; correctedType: string }>
  >({});
  const [signedOffAt, setSignedOffAt] = useState<string | null>(null);

  const sampleRows = useMemo(() => feedback.slice(0, 8), [feedback]);

  const reviewedCount = sampleRows.filter((r) => reviews[r.id]).length;
  const approvedCount = sampleRows.filter(
    (r) => reviews[r.id]?.status === "approved"
  ).length;
  const agreementPct =
    reviewedCount > 0 ? Math.round((approvedCount / reviewedCount) * 100) : null;

  const approveRow = (row: FeedbackRow) => {
    setReviews((prev) => ({
      ...prev,
      [row.id]: { status: "approved", correctedType: row.type },
    }));
  };

  const correctRow = (row: FeedbackRow, newType: string) => {
    setReviews((prev) => ({
      ...prev,
      [row.id]: {
        status: newType === row.type ? "approved" : "corrected",
        correctedType: newType,
      },
    }));
  };

  const g = v?.feature_grouping;

  return (
    <div className="stack">
      {/* 1. Data Cleaning & Ingestion Audit */}
      <section className="panel" style={{ display: "grid", gap: "14px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>1. Data Cleaning & Ingestion Audit</h3>
            <p className="sub" style={{ margin: "4px 0 0" }}>
              Automated quality checks run on the backend before analysis.
            </p>
          </div>
          {cleaning && (
            <span className="pill">{cleaning.retention_pct}% retained</span>
          )}
        </div>

        {!cleaning ? (
          <p className="sub" style={{ margin: 0 }}>
            Upload a file or load demo data to view the data cleaning report.
          </p>
        ) : (
          <>
            <div className="pain-metrics">
              <div>
                <small>Raw rows</small>
                <strong>{cleaning.raw_rows}</strong>
              </div>
              <div>
                <small>Usable rows kept</small>
                <strong>{cleaning.kept_rows}</strong>
              </div>
              <div>
                <small>Duplicates removed</small>
                <strong>{cleaning.dropped_duplicates}</strong>
              </div>
              <div>
                <small>Noise / short dropped</small>
                <strong>{cleaning.dropped_short}</strong>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
              <small style={{ color: "var(--muted)" }}>Column mapping:</small>
              {Object.entries(cleaning.column_mapping).map(([src, dst]) => (
                <span className="pill" key={src}>
                  {src} → {dst}
                </span>
              ))}
              {cleaning.whitespace_normalized > 0 && (
                <span className="pill">
                  {cleaning.whitespace_normalized} whitespace normalized
                </span>
              )}
              {cleaning.missing_dates_filled > 0 && (
                <span className="pill">
                  {cleaning.missing_dates_filled} missing dates defaulted to today
                </span>
              )}
            </div>

            {cleaning.dropped_samples.length > 0 && (
              <div>
                <h4 style={{ margin: "4px 0 8px" }}>
                  Dropped Row Samples (Spot-Check)
                </h4>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Original Text</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cleaning.dropped_samples.map((s, idx) => (
                      <tr key={idx}>
                        <td>{s.text || "(empty)"}</td>
                        <td>
                          <span className="pill">
                            {s.reason === "too_short"
                              ? "Too short (< 8 chars)"
                              : "Exact duplicate"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* 2. Interactive User Validation (PM Spot-Check) */}
      <section className="panel" style={{ display: "grid", gap: "14px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>2. PM User Validation (Spot-Check)</h3>
            <p className="sub" style={{ margin: "4px 0 0" }}>
              Verify or correct sample AI classifications before handing off
              insights and PRDs.
            </p>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <span className="pill">
              Reviewed: {reviewedCount} / {sampleRows.length}
              {agreementPct !== null ? ` · Agreement: ${agreementPct}%` : ""}
            </span>
            <button
              className="btn primary"
              disabled={sampleRows.length === 0}
              onClick={() =>
                setSignedOffAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
              }
            >
              {signedOffAt ? `Verified (${signedOffAt})` : "Mark Dataset Verified"}
            </button>
          </div>
        </div>

        {sampleRows.length === 0 ? (
          <p className="sub" style={{ margin: 0 }}>
            No feedback rows available to review yet.
          </p>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Feedback</th>
                <th>AI Type</th>
                <th>Theme</th>
                <th>PM Validation</th>
              </tr>
            </thead>
            <tbody>
              {sampleRows.map((row) => {
                const review = reviews[row.id];
                return (
                  <tr key={row.id}>
                    <td>{row.text}</td>
                    <td>
                      <span className="pill">{row.type}</span>
                    </td>
                    <td>{row.theme}</td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", alignItems: "center", flexWrap: "wrap" }}>
                        <button
                          className={`btn ${
                            review?.status === "approved" ? "primary" : "secondary"
                          }`}
                          onClick={() => approveRow(row)}
                        >
                          {review?.status === "approved" ? "✓ Approved" : "Approve"}
                        </button>
                        <select
                          aria-label={`Override type for row ${row.id}`}
                          value={review?.correctedType ?? row.type}
                          onChange={(e) => correctRow(row, e.target.value)}
                        >
                          {TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* 3. Automated Accuracy vs Hand Labels */}
      {!v ? (
        <div className="panel empty">
          <h3>3. Automated Benchmark Accuracy</h3>
          <p>
            No <code>label_type</code> column was found in this file. Use the{" "}
            <strong>PM User Validation</strong> table above to spot-check
            classifications manually, or load demo data to view benchmark metrics.
          </p>
        </div>
      ) : (
        <div className="stack">
          <div className="panel" style={{ display: "grid", gap: "12px" }}>
            <div>
              <h3 style={{ margin: 0 }}>3. Automated Benchmark Accuracy</h3>
              <p className="sub" style={{ margin: "4px 0 0" }}>
                Measured on {v.labelled_rows} hand-labelled rows.
              </p>
            </div>
            <h4 style={{ margin: "4px 0 0" }}>Pain-point detection</h4>
            <div className="stats three">
              <Metric label="Precision" value={v.pain_point_detection.precision} />
              <Metric label="Recall" value={v.pain_point_detection.recall} />
              <Metric label="F1 score" value={v.pain_point_detection.f1} />
            </div>
            <h4 style={{ margin: "4px 0 0" }}>Classification and themes</h4>
            <div className="stats three">
              <Metric label="Feedback-type accuracy" value={v.type_accuracy} />
              {v.theme_accuracy !== undefined && (
                <Metric label="Theme accuracy" value={v.theme_accuracy} />
              )}
            </div>
            {g && (
              <>
                <h4 style={{ margin: "4px 0 0" }}>Feature grouping</h4>
                <div className="stats three">
                  <Metric label="Pairwise precision" value={g.pairwise_precision} />
                  <Metric label="Pairwise recall" value={g.pairwise_recall} />
                  <Metric label="Adjusted Rand index" value={g.adjusted_rand_index} />
                </div>
                <p className="hint">
                  Found {g.found_groups} groups; the labels contain {g.true_groups}.
                </p>
              </>
            )}
          </div>
          <Errors title="Misclassified feedback" rows={v.type_errors} />
          <Errors title="Wrong themes" rows={v.theme_errors} />
        </div>
      )}
    </div>
  );
}
