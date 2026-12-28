import { useEffect, useState } from "react";
import {
  fetchTokenUsage,
  resetTokenUsage,
  type TokenUsageSummary,
} from "../api";

const FEATURE_LABELS: Record<string, string> = {
  chat: "Chat Assistant",
  prd: "PRD Generator",
  acceptance_criteria: "Acceptance Criteria",
};

interface Props {
  onUpdate?: (totalTokens: number) => void;
}

export default function TokenUsage({ onUpdate }: Props) {
  const [usage, setUsage] = useState<TokenUsageSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchTokenUsage();
      setUsage(res);
      onUpdate?.(res.total_tokens);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load token usage.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleReset = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await resetTokenUsage();
      setUsage(res);
      onUpdate?.(res.total_tokens);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset token usage.");
    } finally {
      setLoading(false);
    }
  };

  const features = usage ? Object.entries(usage.by_feature) : [];

  return (
    <div className="stack">
      <div className="pain-section-heading">
        <div>
          <h3 style={{ margin: 0 }}>LLM Token Usage</h3>
          <p style={{ margin: "4px 0 0" }}>
            Tracks prompt, completion, and total tokens consumed across Chat,
            PRD Generation, and Acceptance Criteria.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button className="btn secondary" onClick={load} disabled={loading}>
            Refresh
          </button>
          <button className="btn secondary" onClick={handleReset} disabled={loading}>
            Reset Counter
          </button>
        </div>
      </div>

      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}

      {usage && (
        <>
          <div className="pain-metrics">
            <div className="panel">
              <small>Total tokens used</small>
              <strong style={{ display: "block", fontSize: "24px", marginTop: "4px" }}>
                {usage.total_tokens.toLocaleString()}
              </strong>
            </div>
            <div className="panel">
              <small>Prompt tokens</small>
              <strong style={{ display: "block", fontSize: "24px", marginTop: "4px" }}>
                {usage.prompt_tokens.toLocaleString()}
              </strong>
            </div>
            <div className="panel">
              <small>Completion tokens</small>
              <strong style={{ display: "block", fontSize: "24px", marginTop: "4px" }}>
                {usage.completion_tokens.toLocaleString()}
              </strong>
            </div>
            <div className="panel">
              <small>API / Local calls</small>
              <strong style={{ display: "block", fontSize: "24px", marginTop: "4px" }}>
                {usage.llm_calls} / {usage.local_calls}
              </strong>
            </div>
          </div>

          <section className="panel" style={{ display: "grid", gap: "12px" }}>
            <h3 style={{ margin: 0 }}>Usage by Feature</h3>
            {features.length === 0 ? (
              <p className="sub" style={{ margin: 0 }}>
                No AI calls recorded yet. Run Chat, PRD Generator, or Acceptance
                Criteria to see token usage here.
              </p>
            ) : (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Calls</th>
                    <th>Prompt Tokens</th>
                    <th>Completion Tokens</th>
                    <th>Total Tokens</th>
                  </tr>
                </thead>
                <tbody>
                  {features.map(([key, bucket]) => (
                    <tr key={key}>
                      <td>{FEATURE_LABELS[key] ?? key}</td>
                      <td>{bucket.calls}</td>
                      <td>{bucket.prompt_tokens.toLocaleString()}</td>
                      <td>{bucket.completion_tokens.toLocaleString()}</td>
                      <td>
                        <strong>{bucket.total_tokens.toLocaleString()}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {usage.recent_calls.length > 0 && (
            <section className="panel" style={{ display: "grid", gap: "12px" }}>
              <h3 style={{ margin: 0 }}>Recent Calls</h3>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Model</th>
                    <th>Mode</th>
                    <th>Prompt</th>
                    <th>Completion</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.recent_calls.map((c, idx) => (
                    <tr key={`${c.timestamp}-${idx}`}>
                      <td>{FEATURE_LABELS[c.feature] ?? c.feature}</td>
                      <td>{c.model}</td>
                      <td>
                        <span className="pill">{c.mode}</span>
                      </td>
                      <td>{c.prompt_tokens.toLocaleString()}</td>
                      <td>{c.completion_tokens.toLocaleString()}</td>
                      <td>
                        <strong>{c.total_tokens.toLocaleString()}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
    </div>
  );
}
