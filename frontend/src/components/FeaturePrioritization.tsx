import { useMemo, useState } from "react";
import type { FeatureCluster, PainPoint } from "../types";

interface Props {
  clusters: FeatureCluster[];
  painPoints: PainPoint[];
}

type KindFilter = "all" | "feature_request" | "pain_point";

interface PriorityItem {
  id: string;
  kind: "feature_request" | "pain_point";
  title: string;
  demand: number;
  sources: number;
  baseScore: number;
  quotes: string[];
  meta: string;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function priorityLevel(score: number): "high" | "medium" | "low" {
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

export default function FeaturePrioritization({ clusters, painPoints }: Props) {
  const [filter, setFilter] = useState<KindFilter>("all");
  const [effortById, setEffortById] = useState<Record<string, number>>({});
  const [impactById, setImpactById] = useState<Record<string, number>>({});

  const baseItems = useMemo<PriorityItem[]>(() => {
    const maxRequests = Math.max(1, ...clusters.map((c) => c.requests));
    const maxMentions = Math.max(1, ...painPoints.map((p) => p.mentions));

    const clusterItems: PriorityItem[] = clusters.map((c) => {
      const demandScore = (c.requests / maxRequests) * 70;
      const reachScore = Math.min(30, c.unique_sources * 10);
      return {
        id: `cluster-${c.cluster_id}`,
        kind: "feature_request",
        title: c.title,
        demand: c.requests,
        sources: c.unique_sources,
        baseScore: Math.round(clamp(demandScore + reachScore, 0, 100)),
        quotes: c.example_texts.slice(0, 2),
        meta: `${c.first_seen} → ${c.last_seen}`,
      };
    });

    const painItems: PriorityItem[] = painPoints.map((p) => {
      const computed =
        p.priority_score ??
        Math.round(
          clamp(
            (p.mentions / maxMentions) * 70 +
              Math.min(30, (p.source_count ?? p.sources.length) * 10),
            0,
            100
          )
        );
      return {
        id: `pain-${p.theme}`,
        kind: "pain_point",
        title: p.theme,
        demand: p.mentions,
        sources: p.source_count ?? p.sources.length,
        baseScore: Math.round(clamp(computed, 0, 100)),
        quotes: p.example_quotes.slice(0, 2),
        meta: `${p.share_of_pain_points}% of pain points`,
      };
    });

    return [...clusterItems, ...painItems];
  }, [clusters, painPoints]);

  const rankedItems = useMemo(() => {
    return baseItems
      .filter((item) => filter === "all" || item.kind === filter)
      .map((item) => {
        const effort = effortById[item.id] ?? 3;
        const impact = impactById[item.id] ?? 3;
        // Adjust base demand score with PM Impact (1-5) and Effort (1-5)
        const adjusted = clamp(
          Math.round(item.baseScore * 0.7 + impact * 8 - effort * 3 + 5),
          0,
          100
        );
        return {
          ...item,
          effort,
          impact,
          score: adjusted,
          level: priorityLevel(adjusted),
        };
      })
      .sort((a, b) => b.score - a.score || b.demand - a.demand);
  }, [baseItems, filter, effortById, impactById]);

  if (!baseItems.length) {
    return (
      <div className="panel empty">
        <h3>No features or pain points to prioritize</h3>
        <p>
          Load demo data or import customer feedback to rank features and pain
          points by demand and impact.
        </p>
      </div>
    );
  }

  const highCount = rankedItems.filter((item) => item.level === "high").length;
  const topItem = rankedItems[0];

  return (
    <div className="pain-intelligence">
      <div className="pain-intro">
        <div>
          <span className="eyebrow">ROADMAP RANKING</span>
          <h2>Feature prioritization</h2>
          <p>
            Rank feature requests and customer pain themes by demand, reach,
            impact, and effort to decide what to build next.
          </p>
        </div>
      </div>

      <div className="pain-summary">
        <div className="pain-summary-card">
          <small>Items ranked</small>
          <strong>{rankedItems.length}</strong>
        </div>

        <div className="pain-summary-card">
          <small>High priority</small>
          <strong>{highCount}</strong>
        </div>

        <div className="pain-summary-card">
          <small>Top priority</small>
          <strong>{topItem ? topItem.title : "—"}</strong>
        </div>
      </div>

      <div className="pain-section-heading">
        <div>
          <h3>Prioritized backlog</h3>
          <p>
            Adjust Impact (1–5) and Effort (1–5) on any item to recalculate its
            priority score in real time.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            className={`btn ${filter === "all" ? "primary" : "secondary"}`}
            onClick={() => setFilter("all")}
          >
            All ({baseItems.length})
          </button>
          <button
            className={`btn ${filter === "feature_request" ? "primary" : "secondary"}`}
            onClick={() => setFilter("feature_request")}
          >
            Feature Requests ({clusters.length})
          </button>
          <button
            className={`btn ${filter === "pain_point" ? "primary" : "secondary"}`}
            onClick={() => setFilter("pain_point")}
          >
            Pain Themes ({painPoints.length})
          </button>
        </div>
      </div>

      <div className="stack">
        {rankedItems.map((item, index) => (
          <article className="panel pain-card" key={item.id}>
            <div className="pain-card-header">
              <div className="pain-title">
                <span className="pain-rank">#{index + 1}</span>
                <h3>{item.title}</h3>
              </div>

              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <span className="pill">
                  {item.kind === "feature_request"
                    ? "Feature Request"
                    : "Pain Theme"}
                </span>
                <span className={`tag priority-${item.level}`}>
                  {item.level} priority
                </span>
              </div>
            </div>

            <div className="priority-score-section">
              <div>
                <small>Priority score</small>
                <strong>
                  {item.score}
                  <span>/100</span>
                </strong>
              </div>

              <div className="priority-bar-track">
                <div
                  className={`priority-bar-fill priority-${item.level}`}
                  style={{ width: `${item.score}%` }}
                />
              </div>
            </div>

            <div className="pain-metrics">
              <div>
                <small>
                  {item.kind === "feature_request" ? "Requests" : "Mentions"}
                </small>
                <strong>{item.demand}</strong>
              </div>
              <div>
                <small>Sources</small>
                <strong>{item.sources}</strong>
              </div>
              <div>
                <small>Impact (1–5)</small>
                <select
                  aria-label={`Impact for ${item.title}`}
                  value={item.impact}
                  onChange={(e) =>
                    setImpactById((prev) => ({
                      ...prev,
                      [item.id]: Number(e.target.value),
                    }))
                  }
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <small>Effort (1–5)</small>
                <select
                  aria-label={`Effort for ${item.title}`}
                  value={item.effort}
                  onChange={(e) =>
                    setEffortById((prev) => ({
                      ...prev,
                      [item.id]: Number(e.target.value),
                    }))
                  }
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {item.quotes.length > 0 && (
              <div className="pain-evidence">
                <h4>Evidence ({item.meta})</h4>
                {item.quotes.map((q) => (
                  <blockquote key={q}>“{q}”</blockquote>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
