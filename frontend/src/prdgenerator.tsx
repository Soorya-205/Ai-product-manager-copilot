
import { useState } from "react";
import { generatePRD } from "./api";
import type { PRD } from "./api";

export default function PRDGenerator() {
  const [form, setForm] = useState({
    product_name: "",
    problem_statement: "",
    target_users: "",
    goals: "",
    key_features: "",
    constraints: "",
  });

  const [prd, setPrd] = useState<PRD | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(
    field: keyof typeof form,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleGenerate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setPrd(null);

    try {
      const response = await generatePRD(form);
      setPrd(response.prd);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate PRD."
      );
    } finally {
      setLoading(false);
    }
  }

  const sectionStyle: React.CSSProperties = {
    background: "var(--panel, #ffffff)",
    border: "1px solid var(--border, #e2e8f0)",
    borderRadius: "12px",
    padding: "20px",
    marginTop: "18px",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "11px 12px",
    marginTop: "7px",
    marginBottom: "16px",
    border: "1px solid #cbd5e1",
    borderRadius: "7px",
    fontSize: "14px",
    boxSizing: "border-box",
    fontFamily: "inherit",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontWeight: 600,
    fontSize: "14px",
  };

  return (
    <div>
      <section style={sectionStyle}>
        <h2>Generate Product Requirements Document</h2>
        <p>
          Describe your product idea. AI will turn your inputs into a
          structured Product Requirements Document.
        </p>

        <form onSubmit={handleGenerate}>
          <label style={labelStyle}>
            Product Name *
            <input
              style={inputStyle}
              value={form.product_name}
              onChange={(e) => updateField("product_name", e.target.value)}
              placeholder="e.g. AI Product Manager Copilot"
              required
            />
          </label>

          <label style={labelStyle}>
            Problem Statement *
            <textarea
              style={inputStyle}
              rows={3}
              value={form.problem_statement}
              onChange={(e) =>
                updateField("problem_statement", e.target.value)
              }
              placeholder="What problem does your product solve?"
              required
            />
          </label>

          <label style={labelStyle}>
            Target Users *
            <textarea
              style={inputStyle}
              rows={2}
              value={form.target_users}
              onChange={(e) => updateField("target_users", e.target.value)}
              placeholder="Who will use this product?"
              required
            />
          </label>

          <label style={labelStyle}>
            Product Goals *
            <textarea
              style={inputStyle}
              rows={3}
              value={form.goals}
              onChange={(e) => updateField("goals", e.target.value)}
              placeholder="What should the product achieve?"
              required
            />
          </label>

          <label style={labelStyle}>
            Key Features *
            <textarea
              style={inputStyle}
              rows={3}
              value={form.key_features}
              onChange={(e) => updateField("key_features", e.target.value)}
              placeholder="List the main features you want."
              required
            />
          </label>

          <label style={labelStyle}>
            Constraints (Optional)
            <textarea
              style={inputStyle}
              rows={2}
              value={form.constraints}
              onChange={(e) => updateField("constraints", e.target.value)}
              placeholder="Technology, budget, timeline, or other limitations."
            />
          </label>

          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn primary"
            disabled={loading}
          >
            {loading ? "Generating PRD..." : "Generate PRD"}
          </button>
        </form>
      </section>

      {prd && (
        <section style={sectionStyle}>
          <h2>{prd.title}</h2>
          <p>{prd.overview}</p>

          <PRDList title="Problem Statement" items={[prd.problem_statement]} />
          <PRDList title="Goals" items={prd.goals} />
          <PRDList title="Target Users" items={prd.target_users} />

          <div style={sectionStyle}>
            <h3>Functional Requirements</h3>
            {prd.functional_requirements.map((item) => (
              <div key={item.id}>
                <strong>{item.id}</strong> — {item.requirement}
                <p>Priority: {item.priority}</p>
              </div>
            ))}
          </div>

          <div style={sectionStyle}>
            <h3>Non-Functional Requirements</h3>
            {prd.non_functional_requirements.map((item) => (
              <p key={item.id}>
                <strong>{item.id}</strong> — {item.requirement}
              </p>
            ))}
          </div>

          <div style={sectionStyle}>
            <h3>User Stories and Acceptance Criteria</h3>
            {prd.user_stories.map((story) => (
              <div key={story.id} style={{ marginBottom: "18px" }}>
                <strong>{story.id}</strong>
                <p>{story.story}</p>
                <strong>Acceptance Criteria:</strong>
                <ul>
                  {story.acceptance_criteria.map((criterion, index) => (
                    <li key={index}>{criterion}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <PRDList title="Success Metrics" items={prd.success_metrics} />
          <PRDList title="Assumptions" items={prd.assumptions} />
          <PRDList title="Dependencies" items={prd.dependencies} />
          <PRDList title="Risks" items={prd.risks} />
          <PRDList title="Out of Scope" items={prd.out_of_scope} />
        </section>
      )}
    </div>
  );
}

function PRDList({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <div style={{ marginTop: "20px" }}>
      <h3>{title}</h3>
      <ul>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
