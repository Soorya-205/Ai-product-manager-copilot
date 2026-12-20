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
  defaultConfidence: number;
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

function buildRankReason(params: {
  demand: number;
  maxDemand: number;
  impact: number;
  confidence: number;
  effort: number;
  wReach: number;
  wImpact: number;
  wConfidence: number;
  wEffort: number;
}): string {
  const parts: string[] = [];
  const demandRatio = params.demand / Math.max(1, params.maxDemand);

  if (demandRatio >= 0.6) {
    parts.push(`many requests (${params.demand})`);
  } else if (demandRatio >= 0.3) {
    parts.push(`moderate requests (${params.demand})`);
  } else {
    parts.push(`fewer requests (${params.demand})`);
  }

  if (params.impact >= 4) {
    parts.push(`high impact (${params.impact}/5)`);
  } else if (params.impact <= 2) {
    parts.push(`low impact (${params.impact}/5)`);
  }

  if (params.effort <= 2) {
    parts.push(`small effort (${params.effort}/5)`);
  } else if (params.effort >= 4) {
    parts.push(`large effort (${params.effort}/5)`);
  }

  if (params.confidence >= 0.9) {
    parts.push(`high confidence (${Math.round(params.confidence * 100)}%)`);
  } else if (params.confidence <= 0.6) {
    parts.push(`low confidence (${Math.round(params.confidence * 100)}%)`);
  }

  const emphasized: string[] = [];
  if (params.wReach > 1.2) emphasized.push("reach");
  if (params.wImpact > 1.2) emphasized.push("impact");
  if (params.wConfidence > 1.2) emphasized.push("confidence");
  if (params.wEffort > 1.2) emphasized.push("effort");
  if (emphasized.length > 0) {
    parts.push(`${emphasized.join("/")} weighted higher`);
  }

  return parts.join(", ");
}

export default function FeaturePrioritization({ clusters, painPoints }: Props) {
  const [filter, setFilter] = useState<KindFilter>("all");
  const [wReach, setWReach] = useState(1.0);
  const [wImpact, setWImpact] = useState(1.0);
  const [wConfidence, setWConfidence] = useState(1.0);
  const [wEffort, setWEffort] = useState(1.0);

  const [impactById, setImpactById] = useState<Record<string, number>>({});
  const [confidenceById, setConfidenceById] = useState<Record<string, number>>({});
  const [effortById, setEffortById] = useState<Record<string, number>>({});

  const baseItems = useMemo<PriorityItem[]>(() => {
    const clusterItems: PriorityItem[] = clusters.map((c) => ({
      id: `cluster-${c.cluster_id}`,
      kind: "feature_request",
      title: c.title,
      demand: c.requests,
      sources: c.unique_sources,
      defaultConfidence: c.unique_sources >= 3 ? 1.0 : c.unique_sources === 2 ? 0.8 : 0.5,
      quotes: c.example_texts.slice(0, 2),
      meta: `${c.first_seen} → ${c.last_seen}`,
    }));

    const painItems: PriorityItem[] = painPoints.map((p) => {
      const sources = p.source_count ?? p.sources.length;
      return {
        id: `pain-${p.theme}`,
        kind: "pain_point",
        title: p.theme,
        demand: p.mentions,
        sources,
        defaultConfidence: sources >= 3 ? 1.0 : sources === 2 ? 0.8 : 0.5,
        quotes: p.example_quotes.slice(0, 2),
        meta: `${p.share_of_pain_points}% of pain points`,
      };
    });

    return [...clusterItems, ...painItems];
  }, [clusters, painPoints]);

  const maxDemand = useMemo(
    () => Math.max(1, ...baseItems.map((item) => item.demand)),
    [baseItems]
  );

  const rankedItems = useMemo(() => {
    return baseItems
      .filter((item) => filter === "all" || item.kind === filter)
      .map((item) => {
        const impact = impactById[item.id] ?? 3;
        const confidence = confidenceById[item.id] ?? item.defaultConfidence;
        const effort = effortById[item.id] ?? 3;

        // Weighted RICE: ((Reach * wReach) * (Impact * wImpact) * (Confidence * wConfidence)) / (Effort * wEffort)
        const reachNorm = (item.demand / maxDemand) * 10;
        const riceRaw =
          (reachNorm * wReach * (impact * wImpact) * (confidence * wConfidence)) /
          Math.max(0.25, effort * wEffort);
        const score = clamp(Math.round(riceRaw * 2.5), 0, 100);

        const reason = buildRankReason({
          demand: item.demand,
          maxDemand,
          impact,
          confidence,
          effort,
          wReach,
          wImpact,
          wConfidence,
          wEffort,
        });

        return {
          ...item,
          impact,
          confidence,
          effort,
          riceRaw: Number(riceRaw.toFixed(1)),
          score,
          level: priorityLevel(score),
          reason,
        };
      })
      .sort((a, b) => b.score - a.score || b.riceRaw - a.riceRaw || b.demand - a.demand);
  }, [
    baseItems,
    filter,
    maxDemand,
    impactById,
    confidenceById,
    effortById,
    wReach,
    wImpact,
    wConfidence,
    wEffort,
  ]);

  const resetWeights = () => {
    setWReach(1.0);
    setWImpact(1.0);
    setWConfidence(1.0);
    setWEffort(1.0);
  };

  if (!baseItems.length) {
    return (
      <div className="panel empty">
        <h3>No features or pain points to prioritize</h3>
        <p>
          Load demo data or import customer feedback to rank features and pain
          points using RICE scoring.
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
          <span className="eyebrow">RICE PRIORITIZATION</span>
          <h2>Feature prioritization</h2>
          <p>
            Ranks features using{" "}
            <code>(Reach × Impact × Confidence) / Effort</code>. Adjust the
            scoring weights or individual values to recalculate ranks and reasons.
          </p>
        </div>
      </div>

      <div className="panel" style={{ display: "grid", gap: "12px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
          <strong>Scoring weights</strong>
          <button className="btn secondary" onClick={resetWeights}>
            Reset weights
          </button>
        </div>

        <div className="pain-metrics">
          <label style={{ display: "grid", gap: "4px" }}>
            <small>Reach weight ({wReach.toFixed(1)}×)</small>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={wReach}
              onChange={(e) => setWReach(Number(e.target.value))}
            />
          </label>

          <label style={{ display: "grid", gap: "4px" }}>
            <small>Impact weight ({wImpact.toFixed(1)}×)</small>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={wImpact}
              onChange={(e) => setWImpact(Number(e.target.value))}
            />
          </label>

          <label style={{ display: "grid", gap: "4px" }}>
            <small>Confidence weight ({wConfidence.toFixed(1)}×)</small>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={wConfidence}
              onChange={(e) => setWConfidence(Number(e.target.value))}
            />
          </label>

          <label style={{ display: "grid", gap: "4px" }}>
            <small>Effort weight ({wEffort.toFixed(1)}×)</small>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.1"
              value={wEffort}
              onChange={(e) => setWEffort(Number(e.target.value))}
            />
          </label>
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
          <strong>{topItem ? `${topItem.title} (${topItem.score})` : "—"}</strong>
        </div>
      </div>

      <div className="pain-section-heading">
        <div>
          <h3>Ranked backlog</h3>
          <p>
            Every rank includes its calculated RICE score and the reason behind
            its position.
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

            <p style={{ margin: 0 }}>
              <strong>
                {index + 1}. {item.title} (score {item.score}):
              </strong>{" "}
              {item.reason}.
            </p>

            <div className="priority-score-section">
              <div>
                <small>RICE score</small>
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
                <small>Confidence</small>
                <select
                  aria-label={`Confidence for ${item.title}`}
                  value={item.confidence}
                  onChange={(e) =>
                    setConfidenceById((prev) => ({
                      ...prev,
                      [item.id]: Number(e.target.value),
                    }))
                  }
                >
                  <option value={0.5}>50%</option>
                  <option value={0.8}>80%</option>
                  <option value={1.0}>100%</option>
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
