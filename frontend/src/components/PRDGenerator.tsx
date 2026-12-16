import { useState } from "react";
import { generatePRD, type PRDDocument } from "../api";

export default function PRDGenerator() {
  const [featureIdea, setFeatureIdea] = useState("");
  const [targetUsers, setTargetUsers] = useState("");
  const [context, setContext] = useState("");
  const [useInsights, setUseInsights] = useState(true);
  const [prd, setPrd] = useState<PRDDocument | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!featureIdea.trim()) {
      setError("Please enter a feature or product idea.");
      return;
    }

    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const result = await generatePRD({
        feature_idea: featureIdea,
        target_users: targetUsers,
        context,
        use_insights: useInsights,
      });
      setPrd(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PRD.");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!prd) return;
    await navigator.clipboard.writeText(prd.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    if (!prd) return;
    const blob = new Blob([prd.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = prd.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "prd";
    link.href = url;
    link.download = `${slug}-prd.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="panel" style={{ display: "grid", gap: "16px" }}>
      <div>
        <h2>PRD Generator</h2>
        <p>
          Describe a feature or product idea to generate a structured Product Requirements Document.
        </p>
      </div>

      <label style={{ display: "grid", gap: "6px" }}>
        <span>Feature or product idea *</span>
        <textarea
          value={featureIdea}
          onChange={(e) => setFeatureIdea(e.target.value)}
          placeholder="e.g., Exportable PDF dashboard reports with scheduled weekly email delivery"
          rows={3}
        />
      </label>

      <label style={{ display: "grid", gap: "6px" }}>
        <span>Target users (optional, comma-separated)</span>
        <input
          type="text"
          value={targetUsers}
          onChange={(e) => setTargetUsers(e.target.value)}
          placeholder="e.g., Product Managers, Engineering Leads"
        />
      </label>

      <label style={{ display: "grid", gap: "6px" }}>
        <span>Additional context or constraints (optional)</span>
        <textarea
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="e.g., Must support large workspaces without timing out"
          rows={2}
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <input
          type="checkbox"
          checked={useInsights}
          onChange={(e) => setUseInsights(e.target.checked)}
        />
        <span>Include analyzed customer feedback evidence (when loaded)</span>
      </label>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button className="btn primary" onClick={handleGenerate} disabled={loading}>
          {loading ? "Generating PRD..." : "Generate PRD"}
        </button>

        {prd && (
          <>
            <button className="btn secondary" onClick={handleCopyMarkdown}>
              {copied ? "Copied Markdown" : "Copy Markdown"}
            </button>
            <button className="btn secondary" onClick={handleDownloadMarkdown}>
              Download .md
            </button>
          </>
        )}
      </div>

      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}

      {prd && (
        <div style={{ display: "grid", gap: "16px", marginTop: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <h3 style={{ margin: 0 }}>{prd.title}</h3>
            <small>
              Generated via {prd.source === "groq" ? "Groq LLM" : "Structured Template"}
            </small>
          </div>

          <div>
            <h4>Overview</h4>
            <p>{prd.overview}</p>
          </div>

          <div>
            <h4>Problem Statement</h4>
            <p>{prd.problem_statement}</p>
          </div>

          <div>
            <h4>Target Users</h4>
            <ul>
              {prd.target_users.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Goals</h4>
            <ul>
              {prd.goals.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Non-Goals</h4>
            <ul>
              {prd.non_goals.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>User Stories</h4>
            <ul>
              {prd.user_stories.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Functional Requirements</h4>
            <ul>
              {prd.functional_requirements.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Non-Functional Requirements</h4>
            <ul>
              {prd.non_functional_requirements.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Success Metrics</h4>
            <ul>
              {prd.success_metrics.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Acceptance Criteria</h4>
            <ul>
              {prd.acceptance_criteria.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          <div>
            <h4>Risks & Mitigations</h4>
            <ul>
              {prd.risks_and_mitigations.map((rm, idx) => (
                <li key={idx}>
                  <strong>{rm.risk}</strong> — {rm.mitigation}
                </li>
              ))}
            </ul>
          </div>

          {prd.evidence_used.length > 0 && (
            <div>
              <h4>Supporting Feedback Evidence</h4>
              <ul>
                {prd.evidence_used.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
