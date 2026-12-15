
import type { PainPoint } from "../types";

interface Props {
  items: PainPoint[];
}

export default function PainPoints({ items }: Props) {
  if (!items.length) {
    return (
      <div className="panel empty">
        <h3>No pain points found</h3>
        <p>Import more customer feedback to identify recurring problems.</p>
      </div>
    );
  }

  const highPriority = items.filter(
    (item) => item.priority_label === "high"
  ).length;

  const totalMentions = items.reduce(
    (sum, item) => sum + item.mentions,
    0
  );

  return (
    <div className="pain-intelligence">
      <div className="pain-intro">
        <div>
          <span className="eyebrow">PRODUCT INTELLIGENCE</span>
          <h2>Customer pain-point analysis</h2>
          <p>
            Discover recurring customer problems and identify
            which ones deserve attention first.
          </p>
        </div>
      </div>

      <div className="pain-summary">
        <div className="pain-summary-card">
          <small>Identified problems</small>
          <strong>{items.length}</strong>
        </div>

        <div className="pain-summary-card">
          <small>Total pain-point mentions</small>
          <strong>{totalMentions.toLocaleString()}</strong>
        </div>

        <div className="pain-summary-card">
          <small>High-priority problems</small>
          <strong>{highPriority}</strong>
        </div>
      </div>

      <div className="pain-section-heading">
        <div>
          <h3>Prioritized customer problems</h3>
          <p>Ranked by frequency, source diversity and recency.</p>
        </div>
        <span className="pill">{items.length} problems</span>
      </div>

      <div className="stack">
        {items.map((item, index) => {
          const score = item.priority_score ?? 0;

          const priority =
            item.priority_label ?? item.severity;

          return (
            <article className="panel pain-card" key={item.theme}>
              <div className="pain-card-header">
                <div className="pain-title">
                  <span className="pain-rank">
                    #{index + 1}
                  </span>
                  <h3>{item.theme}</h3>
                </div>

                <span className={`tag priority-${priority}`}>
                  {priority} priority
                </span>
              </div>

              <div className="priority-score-section">
                <div>
                  <small>Attention score</small>
                  <strong>{score.toFixed(1)}<span>/100</span></strong>
                </div>

                <div
                  className="priority-track"
                  role="progressbar"
                  aria-label={`${item.theme} attention score`}
                  aria-valuenow={score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className={`priority-fill priority-fill-${priority}`}
                    style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                  />
                </div>
              </div>

              <div className="pain-metrics">
                <div>
                  <small>Mentions</small>
                  <strong>{item.mentions}</strong>
                </div>

                <div>
                  <small>Share of pain points</small>
                  <strong>{item.share_of_pain_points}%</strong>
                </div>

                <div>
                  <small>Sources</small>
                  <strong>
                    {item.source_count ?? item.sources.length}
                  </strong>
                </div>

                <div>
                  <small>Last 30 days*</small>
                  <strong>{item.recent_mentions ?? "—"}</strong>
                </div>
              </div>

              <div className="pain-sources">
                <span>Feedback sources:</span>
                {item.sources.length ? (
                  item.sources.map((source) => (
                    <span className="source-chip" key={source}>
                      {source}
                    </span>
                  ))
                ) : (
                  <span className="source-chip">Unknown</span>
                )}
              </div>

              {item.example_quotes.length > 0 && (
                <div className="pain-evidence">
                  <h4>Customer evidence</h4>

                  {item.example_quotes.map((quote, quoteIndex) => (
                    <blockquote key={`${item.theme}-${quoteIndex}`}>
                      “{quote}”
                    </blockquote>
                  ))}
                </div>
              )}

              <div className="pain-card-footer">
                <span>
                  {item.evidence_ids.length} evidence records shown
                </span>
                <span>
                  {item.evidence_ids.length
                    ? `IDs: ${item.evidence_ids.join(", ")}`
                    : "No evidence IDs"}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <p className="hint">
        *The 30-day window is calculated relative to the latest
        feedback date in the uploaded dataset. Attention scores
        are relative ranking signals, not measures of business impact.
      </p>
    </div>
  );
}
