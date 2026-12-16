
import type { PainPoint } from "../types";

interface Props {
  items: PainPoint[];
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value ?? 0);
}

export default function PainPoints({ items }: Props) {
  if (!items.length) {
    return (
      <div className="pp-pain-empty">
        <div className="pp-pain-empty-icon">◈</div>
        <h3>No pain points identified yet</h3>
        <p>
          Import more customer feedback to discover recurring
          problems and prioritize product improvements.
        </p>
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

  const averageScore =
    items.reduce((sum, item) => sum + (item.priority_score ?? 0), 0) /
    items.length;

  return (
    <div className="pain-intelligence pp-pain">
      <section className="pp-pain-heading">
        <div>
          <span className="pp-pain-eyebrow">CUSTOMER INTELLIGENCE / PROBLEM ANALYSIS</span>
          <h2>Understand your customers' biggest problems</h2>
          <p>
            Discover recurring customer frustrations, examine real
            feedback and identify which problems deserve attention first.
          </p>
        </div>

        <div className="pp-pain-heading-icon">◈</div>
      </section>

      <section className="pp-pain-summary">
        <article className="pp-pain-stat">
          <div className="pp-pain-stat-top">
            <span>Identified problems</span>
            <span className="pp-pain-stat-icon purple">◈</span>
          </div>
          <strong>{formatNumber(items.length)}</strong>
          <small>Distinct customer problem areas</small>
        </article>

        <article className="pp-pain-stat">
          <div className="pp-pain-stat-top">
            <span>Total mentions</span>
            <span className="pp-pain-stat-icon blue">▤</span>
          </div>
          <strong>{formatNumber(totalMentions)}</strong>
          <small>Customer problem mentions</small>
        </article>

        <article className="pp-pain-stat">
          <div className="pp-pain-stat-top">
            <span>High-priority problems</span>
            <span className="pp-pain-stat-icon red">⚑</span>
          </div>
          <strong>{formatNumber(highPriority)}</strong>
          <small>Problems requiring attention</small>
        </article>

        <article className="pp-pain-stat">
          <div className="pp-pain-stat-top">
            <span>Average attention score</span>
            <span className="pp-pain-stat-icon green">◎</span>
          </div>
          <strong>{averageScore.toFixed(1)}</strong>
          <small>Average score out of 100</small>
        </article>
      </section>

      <section className="pp-pain-list-section">
        <div className="pp-pain-list-heading">
          <div>
            <span className="pp-pain-eyebrow">PRIORITIZATION</span>
            <h3>Problems that need attention</h3>
            <p>
              Ranked by frequency, source diversity and recency.
            </p>
          </div>

          <span className="pp-pain-count">
            {items.length} problems
          </span>
        </div>

        <div className="pp-pain-list">
          {items.map((item, index) => {
            const score = Math.min(
              100,
              Math.max(0, item.priority_score ?? 0)
            );

            const priority = item.priority_label ?? item.severity;

            const priorityClass =
              priority === "high"
                ? "high"
                : priority === "medium"
                  ? "medium"
                  : "low";

            const sourceCount =
              item.source_count ?? item.sources.length;

            return (
              <article className="pp-pain-card" key={item.theme}>
                <div className="pp-pain-card-header">
                  <div className="pp-pain-title">
                    <span className="pp-pain-rank">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div>
                      <span className="pp-pain-card-label">
                        CUSTOMER PROBLEM
                      </span>
                      <h3>{item.theme}</h3>
                    </div>
                  </div>

                  <span className={`pp-pain-priority ${priorityClass}`}>
                    <i />
                    {priority} priority
                  </span>
                </div>

                <div className="pp-pain-score">
                  <div className="pp-pain-score-heading">
                    <div>
                      <span>Attention score</span>
                      <strong>
                        {score.toFixed(1)}
                        <small> / 100</small>
                      </strong>
                    </div>

                    <span className="pp-pain-score-description">
                      Relative ranking signal
                    </span>
                  </div>

                  <div
                    className="pp-pain-progress"
                    role="progressbar"
                    aria-label={`${item.theme} attention score`}
                    aria-valuenow={score}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`pp-pain-progress-fill ${priorityClass}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>
                </div>

                <div className="pp-pain-metrics">
                  <div>
                    <span>Mentions</span>
                    <strong>{formatNumber(item.mentions)}</strong>
                  </div>

                  <div>
                    <span>Share of pain points</span>
                    <strong>{item.share_of_pain_points}%</strong>
                  </div>

                  <div>
                    <span>Feedback sources</span>
                    <strong>{formatNumber(sourceCount)}</strong>
                  </div>

                  <div>
                    <span>Recent mentions</span>
                    <strong>{item.recent_mentions ?? "—"}</strong>
                  </div>
                </div>

                <div className="pp-pain-sources">
                  <span className="pp-pain-section-label">
                    FEEDBACK SOURCES
                  </span>

                  <div className="pp-pain-chips">
                    {item.sources.length > 0 ? (
                      item.sources.map((source) => (
                        <span className="pp-pain-chip" key={source}>
                          {source}
                        </span>
                      ))
                    ) : (
                      <span className="pp-pain-chip">Unknown</span>
                    )}
                  </div>
                </div>

                {item.example_quotes.length > 0 && (
                  <div className="pp-pain-evidence">
                    <div className="pp-pain-evidence-heading">
                      <span>“</span>
                      <div>
                        <strong>Voice of the customer</strong>
                        <small>Real customer feedback evidence</small>
                      </div>
                    </div>

                    {item.example_quotes.map((quote, quoteIndex) => (
                      <blockquote key={`${item.theme}-${quoteIndex}`}>
                        {quote}
                      </blockquote>
                    ))}
                  </div>
                )}

                <div className="pp-pain-footer">
                  <span>
                    {item.evidence_ids.length} evidence records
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
      </section>

      <p className="pp-pain-disclaimer">
        The 30-day window is calculated relative to the latest feedback
        date in the uploaded dataset. Attention scores are relative
        ranking signals, not measures of business impact.
      </p>
    </div>
  );
}
