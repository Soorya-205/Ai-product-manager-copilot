
import type { FeatureCluster } from "../types";

export default function FeatureClusters({
  items,
}: {
  items: FeatureCluster[];
}) {
  if (!items.length) {
    return (
      <section className="pp-clusters-empty">
        <div className="pp-clusters-empty-icon">✦</div>
        <span className="pp-clusters-eyebrow">FEATURE INTELLIGENCE</span>
        <h2>No feature requests found</h2>
        <p>
          Import customer feedback to discover recurring feature requests and
          understand what users want next.
        </p>
      </section>
    );
  }

  const maxRequests = Math.max(1, ...items.map((item) => item.requests));
  const totalRequests = items.reduce(
    (sum, item) => sum + item.requests,
    0
  );
  const totalSources = items.reduce(
    (sum, item) => sum + item.unique_sources,
    0
  );

  return (
    <section className="pp-clusters">
      <header className="pp-clusters-header">
        <div>
          <span className="pp-clusters-eyebrow">
            CUSTOMER VOICE · FEATURE DISCOVERY
          </span>
          <h2>Feature requests</h2>
          <p>
            See which product improvements customers are asking for most.
            Related feedback is grouped into feature request clusters.
          </p>
        </div>
        <div className="pp-clusters-header-icon">✧</div>
      </header>

      <div className="pp-clusters-summary">
        <article className="pp-clusters-stat">
          <span className="pp-clusters-stat-icon purple">✦</span>
          <div>
            <small>Feature ideas</small>
            <strong>{items.length}</strong>
            <span>Identified clusters</span>
          </div>
        </article>

        <article className="pp-clusters-stat">
          <span className="pp-clusters-stat-icon blue">▤</span>
          <div>
            <small>Total requests</small>
            <strong>{totalRequests.toLocaleString()}</strong>
            <span>Customer mentions</span>
          </div>
        </article>

        <article className="pp-clusters-stat">
          <span className="pp-clusters-stat-icon green">◎</span>
          <div>
            <small>Source count</small>
            <strong>{totalSources.toLocaleString()}</strong>
            <span>Across all clusters</span>
          </div>
        </article>
      </div>

      <div className="pp-clusters-section-heading">
        <div>
          <span className="pp-clusters-eyebrow">REQUEST BREAKDOWN</span>
          <h3>What customers are requesting</h3>
          <p>Ranked by the number of feedback requests in each cluster.</p>
        </div>
        <span className="pp-clusters-count">{items.length} clusters</span>
      </div>

      <div className="pp-clusters-list">
        {items.map((item, index) => {
          const percentage = (item.requests / maxRequests) * 100;

          return (
            <article className="pp-cluster-card" key={item.cluster_id}>
              <div className="pp-cluster-top">
                <div className="pp-cluster-title-group">
                  <span className="pp-cluster-rank">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3>{item.title}</h3>
                    <span className="pp-cluster-id">
                      Cluster #{item.cluster_id}
                    </span>
                  </div>
                </div>

                <div className="pp-cluster-request-count">
                  <strong>{item.requests.toLocaleString()}</strong>
                  <span>requests</span>
                </div>
              </div>

              <div className="pp-cluster-volume">
                <div className="pp-cluster-volume-label">
                  <span>Request volume</span>
                  <strong>{percentage.toFixed(0)}%</strong>
                </div>
                <div
                  className="pp-cluster-track"
                  role="img"
                  aria-label={`${item.title}: ${item.requests} requests`}
                >
                  <div
                    className="pp-cluster-fill"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>

              <div className="pp-cluster-meta">
                <div>
                  <span className="pp-cluster-meta-icon">◎</span>
                  <span>
                    <small>Unique sources</small>
                    <strong>{item.unique_sources}</strong>
                  </span>
                </div>
                <div>
                  <span className="pp-cluster-meta-icon">◷</span>
                  <span>
                    <small>First seen</small>
                    <strong>{item.first_seen}</strong>
                  </span>
                </div>
                <div>
                  <span className="pp-cluster-meta-icon">↻</span>
                  <span>
                    <small>Last seen</small>
                    <strong>{item.last_seen}</strong>
                  </span>
                </div>
              </div>

              {item.example_texts.length > 0 && (
                <div className="pp-cluster-examples">
                  <h4>
                    <span>“</span> Customer feedback examples
                  </h4>
                  <ul>
                    {item.example_texts.map((example, exampleIndex) => (
                      <li key={`${item.cluster_id}-${exampleIndex}`}>
                        {example}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
