
import type { FeaturePolarization as FeaturePolarizationItem } from "../types";

interface Props {
  items?: FeaturePolarizationItem[];
}

export default function FeaturePolarization({ items }: Props) {
  if (items === undefined) {
    return (
      <section className="pp-polar empty">
        <div className="pp-polar-empty-icon">!</div>
        <span className="pp-polar-eyebrow">DATA CONNECTION</span>
        <h2>Feature polarization unavailable</h2>
        <p>
          The backend did not return <code>feature_polarization</code>.
          Restart <code>uvicorn</code> on port <code>8000</code> and reload
          your feedback data.
        </p>
      </section>
    );
  }

  if (!items.length) {
    return (
      <section className="pp-polar empty">
        <div className="pp-polar-empty-icon">↗</div>
        <span className="pp-polar-eyebrow">CUSTOMER SENTIMENT</span>
        <h2>No polarized features detected</h2>
        <p>
          Import more feedback containing both positive and negative mentions
          of the same themes to identify divided customer opinions.
        </p>
      </section>
    );
  }

  const highCount = items.filter(
    (item) => item.polarization_level === "high"
  ).length;

  const topTheme = items[0];
  const totalMentions = items.reduce(
    (sum, item) => sum + item.total_mentions,
    0
  );

  return (
    <section className="pp-polar">
      <header className="pp-polar-header">
        <div>
          <span className="pp-polar-eyebrow">CUSTOMER SENTIMENT INTELLIGENCE</span>
          <h2>Feature polarization</h2>
          <p>
            Discover which product features customers love and which ones
            create frustration. Make improvements without losing what works.
          </p>
        </div>
        <div className="pp-polar-header-icon">◉</div>
      </header>

      <div className="pp-polar-summary">
        <article className="pp-polar-stat">
          <span className="pp-polar-stat-icon purple">◉</span>
          <div>
            <small>Themes analyzed</small>
            <strong>{items.length}</strong>
            <span className="pp-polar-stat-note">Polarized themes</span>
          </div>
        </article>

        <article className="pp-polar-stat">
          <span className="pp-polar-stat-icon rose">↔</span>
          <div>
            <small>Highly polarized</small>
            <strong>{highCount}</strong>
            <span className="pp-polar-stat-note">Needs closer attention</span>
          </div>
        </article>

        <article className="pp-polar-stat">
          <span className="pp-polar-stat-icon blue">▤</span>
          <div>
            <small>Total mentions</small>
            <strong>{totalMentions.toLocaleString()}</strong>
            <span className="pp-polar-stat-note">Across all themes</span>
          </div>
        </article>

        <article className="pp-polar-stat pp-polar-top-stat">
          <span className="pp-polar-stat-icon green">✦</span>
          <div>
            <small>Most divisive theme</small>
            <strong className="pp-polar-theme-name">{topTheme.theme}</strong>
            <span className="pp-polar-stat-note">
              Score: {topTheme.polarization_score.toFixed(1)}/100
            </span>
          </div>
        </article>
      </div>

      <div className="pp-polar-section-heading">
        <div>
          <span className="pp-polar-eyebrow">DETAILED ANALYSIS</span>
          <h3>Love vs. dislike breakdown</h3>
          <p>
            Compare positive and negative feedback for each product theme.
            A score of 100 indicates an exact 50/50 split.
          </p>
        </div>
        <span className="pp-polar-count">{items.length} themes</span>
      </div>

      <div className="pp-polar-list">
        {items.map((item, index) => (
          <article className="pp-polar-card" key={item.theme}>
            <div className="pp-polar-card-header">
              <div className="pp-polar-card-title">
                <span className="pp-polar-rank">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{item.theme}</h3>
                  <span className="pp-polar-card-subtitle">
                    Customer opinion analysis
                  </span>
                </div>
              </div>

              <span
                className={`pp-polar-badge ${item.polarization_level}`}
              >
                {item.polarization_level} polarization
              </span>
            </div>

            <div className="pp-polar-score-area">
              <div className="pp-polar-score-label">
                <div>
                  <small>Polarization score</small>
                  <strong>
                    {item.polarization_score.toFixed(1)}
                    <span>/100</span>
                  </strong>
                </div>
                <span className="pp-polar-score-caption">
                  Opinion split
                </span>
              </div>

              <div
                className="pp-polar-track"
                role="img"
                aria-label={`${item.theme}: ${item.positive_pct}% positive, ${item.negative_pct}% negative`}
              >
                <div
                  className="pp-polar-positive-bar"
                  style={{ width: `${item.positive_pct}%` }}
                />
                <div
                  className="pp-polar-negative-bar"
                  style={{ width: `${item.negative_pct}%` }}
                />
              </div>

              <div className="pp-polar-legend">
                <span>
                  <i className="pp-polar-dot positive" />
                  Positive {item.positive_pct}%
                </span>
                <span>
                  <i className="pp-polar-dot negative" />
                  Negative {item.negative_pct}%
                </span>
              </div>
            </div>

            <div className="pp-polar-metrics">
              <div>
                <small>Positive mentions</small>
                <strong className="pp-polar-positive-text">
                  {item.positive_count}
                </strong>
                <span>{item.positive_pct}% of feedback</span>
              </div>
              <div>
                <small>Negative mentions</small>
                <strong className="pp-polar-negative-text">
                  {item.negative_count}
                </strong>
                <span>{item.negative_pct}% of feedback</span>
              </div>
              <div>
                <small>Total mentions</small>
                <strong>{item.total_mentions}</strong>
                <span>Customer mentions</span>
              </div>
              <div>
                <small>Feedback sources</small>
                <strong>{item.sources.length}</strong>
                <span>Distinct sources</span>
              </div>
            </div>

            {(item.positive_examples.length > 0 ||
              item.negative_examples.length > 0) && (
              <div className="pp-polar-quotes">
                <div className="pp-polar-quote-group">
                  <h4>
                    <span className="pp-polar-quote-icon positive">+</span>
                    What users love
                  </h4>
                  {item.positive_examples.length ? (
                    item.positive_examples.map((quote, quoteIndex) => (
                      <blockquote
                        className="pp-polar-quote positive"
                        key={`${quote}-${quoteIndex}`}
                      >
                        “{quote}”
                      </blockquote>
                    ))
                  ) : (
                    <p className="pp-polar-muted">
                      No positive quotes captured.
                    </p>
                  )}
                </div>

                <div className="pp-polar-quote-group">
                  <h4>
                    <span className="pp-polar-quote-icon negative">−</span>
                    What users dislike
                  </h4>
                  {item.negative_examples.length ? (
                    item.negative_examples.map((quote, quoteIndex) => (
                      <blockquote
                        className="pp-polar-quote negative"
                        key={`${quote}-${quoteIndex}`}
                      >
                        “{quote}”
                      </blockquote>
                    ))
                  ) : (
                    <p className="pp-polar-muted">
                      No negative quotes captured.
                    </p>
                  )}
                </div>
              </div>
            )}

            <footer className="pp-polar-footer">
              <div>
                <span>Sources</span>
                <p>{item.sources.join(", ") || "Not available"}</p>
              </div>
              <div>
                <span>Evidence IDs</span>
                <p>{item.evidence_ids.join(", ") || "Not available"}</p>
              </div>
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}
  