import type { FeaturePolarization as FeaturePolarizationItem } from "../types";

interface Props {
  items?: FeaturePolarizationItem[];
}

export default function FeaturePolarization({ items }: Props) {
  if (items === undefined) {
    return (
      <div className="panel empty">
        <h3>Backend update required</h3>
        <p>
          The running backend did not return <code>feature_polarization</code>.
          Restart <code>uvicorn</code> on port <code>8000</code> and reload your
          data.
        </p>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="panel empty">
        <h3>No polarized features detected</h3>
        <p>
          Import more feedback with both positive and negative mentions per
          theme to see where user opinions split.
        </p>
      </div>
    );
  }

  const highCount = items.filter(
    (item) => item.polarization_level === "high"
  ).length;
  const topTheme = items[0];

  return (
    <div className="pain-intelligence">
      <div className="pain-intro">
        <div>
          <span className="eyebrow">SENTIMENT SPLIT</span>
          <h2>Feature polarization</h2>
          <p>
            Themes that divide users between praise and complaints—so you know
            which features to improve carefully without breaking what users love.
          </p>
        </div>
      </div>

      <div className="pain-summary">
        <div className="pain-summary-card">
          <small>Themes analyzed</small>
          <strong>{items.length}</strong>
        </div>

        <div className="pain-summary-card">
          <small>Highly polarized themes</small>
          <strong>{highCount}</strong>
        </div>

        <div className="pain-summary-card">
          <small>Most divisive theme</small>
          <strong>{topTheme.theme}</strong>
        </div>
      </div>

      <div className="pain-section-heading">
        <div>
          <h3>Love vs. Hate breakdown</h3>
          <p>
            100% means an exact 50/50 split between positive and negative
            feedback.
          </p>
        </div>
        <span className="pill">{items.length} themes</span>
      </div>

      <div className="stack">
        {items.map((item, index) => (
          <article className="panel pain-card" key={item.theme}>
            <div className="pain-card-header">
              <div className="pain-title">
                <span className="pain-rank">#{index + 1}</span>
                <h3>{item.theme}</h3>
              </div>

              <span className={`tag priority-${item.polarization_level}`}>
                {item.polarization_level} polarization
              </span>
            </div>

            <div className="priority-score-section">
              <div>
                <small>Polarization score</small>
                <strong>
                  {item.polarization_score.toFixed(1)}
                  <span>/100</span>
                </strong>
              </div>

              <div
                className="polarization-split-track"
                role="img"
                aria-label={`${item.theme}: ${item.positive_pct}% positive, ${item.negative_pct}% negative`}
              >
                <div
                  className="polarization-split-pos"
                  style={{ width: `${item.positive_pct}%` }}
                />
                <div
                  className="polarization-split-neg"
                  style={{ width: `${item.negative_pct}%` }}
                />
              </div>
            </div>

            <div className="pain-metrics">
              <div>
                <small>Positive</small>
                <strong>
                  {item.positive_count} ({item.positive_pct}%)
                </strong>
              </div>
              <div>
                <small>Negative</small>
                <strong>
                  {item.negative_count} ({item.negative_pct}%)
                </strong>
              </div>
              <div>
                <small>Total mentions</small>
                <strong>{item.total_mentions}</strong>
              </div>
              <div>
                <small>Sources</small>
                <strong>{item.sources.length}</strong>
              </div>
            </div>

            {(item.positive_examples.length > 0 ||
              item.negative_examples.length > 0) && (
              <div className="polarization-quotes">
                <div className="pain-evidence">
                  <h4>What users love</h4>
                  {item.positive_examples.length ? (
                    item.positive_examples.map((q) => (
                      <blockquote className="quote-pos" key={q}>
                        “{q}”
                      </blockquote>
                    ))
                  ) : (
                    <p className="muted-note">No positive quotes captured.</p>
                  )}
                </div>

                <div className="pain-evidence">
                  <h4>What users dislike</h4>
                  {item.negative_examples.length ? (
                    item.negative_examples.map((q) => (
                      <blockquote className="quote-neg" key={q}>
                        “{q}”
                      </blockquote>
                    ))
                  ) : (
                    <p className="muted-note">No negative quotes captured.</p>
                  )}
                </div>
              </div>
            )}

            <div className="pain-card-footer">
              <span>Sources: {item.sources.join(", ")}</span>
              <span>Evidence IDs: {item.evidence_ids.join(", ")}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
