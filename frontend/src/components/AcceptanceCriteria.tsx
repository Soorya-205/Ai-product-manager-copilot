import { useState } from "react";
import {
  generateAcceptanceCriteria,
  type AcceptanceCriterion,
} from "../api";

type Category = AcceptanceCriterion["category"];
type FilterCategory = "all" | Category;

const CATEGORY_LABELS: Record<Category, string> = {
  functional: "Functional",
  validation: "Validation",
  error_handling: "Error Handling",
};

export default function AcceptanceCriteria() {
  const [userStory, setUserStory] = useState("");
  const [context, setContext] = useState("");
  const [useInsights, setUseInsights] = useState(true);
  const [criteria, setCriteria] = useState<AcceptanceCriterion[]>([]);
  const [filter, setFilter] = useState<FilterCategory>("all");
  const [customText, setCustomText] = useState("");
  const [customCategory, setCustomCategory] = useState<Category>("functional");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!userStory.trim()) {
      setError("Please enter a user story.");
      return;
    }

    setLoading(true);
    setError("");
    setCopied(false);
    setCriteria([]);
    setFilter("all");

    try {
      const result = await generateAcceptanceCriteria(
        userStory,
        context,
        useInsights
      );
      setCriteria(result.acceptance_criteria);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleCriterion = (id: number) => {
    setCriteria((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  };

  const removeCriterion = (id: number) => {
    setCriteria((previous) => previous.filter((item) => item.id !== id));
  };

  const handleAddCustom = () => {
    const trimmed = customText.trim();
    if (!trimmed) return;
    const nextId =
      criteria.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    setCriteria((previous) => [
      ...previous,
      {
        id: nextId,
        criterion: trimmed,
        category: customCategory,
        completed: false,
      },
    ]);
    setCustomText("");
  };

  const toMarkdown = () => {
    const lines = [
      `# Acceptance Criteria`,
      "",
      `**User Story:** ${userStory.trim()}`,
      ...(context.trim() ? [`**Constraints:** ${context.trim()}`] : []),
      "",
      ...criteria.map(
        (item) =>
          `- [${item.completed ? "x" : " "}] **[${CATEGORY_LABELS[item.category]}]** ${item.criterion}`
      ),
    ];
    return lines.join("\n");
  };

  const handleCopyChecklist = async () => {
    if (criteria.length === 0) return;
    await navigator.clipboard.writeText(toMarkdown());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMarkdown = () => {
    if (criteria.length === 0) return;
    const blob = new Blob([toMarkdown()], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "acceptance-criteria.md";
    link.click();
    URL.revokeObjectURL(url);
  };

  const completedCount = criteria.filter((item) => item.completed).length;
  const progressPct =
    criteria.length > 0
      ? Math.round((completedCount / criteria.length) * 100)
      : 0;

  const filteredCriteria =
    filter === "all"
      ? criteria
      : criteria.filter((item) => item.category === filter);

  const countByCategory = (cat: Category) =>
    criteria.filter((item) => item.category === cat).length;

  return (
    <section className="panel" style={{ display: "grid", gap: "16px" }}>
      <div>
        <h2>Acceptance Criteria Generator</h2>
        <p>Enter a user story to generate testable acceptance criteria.</p>
      </div>

      <label style={{ display: "grid", gap: "6px" }}>
        <span>User story *</span>
        <textarea
          value={userStory}
          onChange={(event) => setUserStory(event.target.value)}
          placeholder="As a user, I want to export my dashboard as a PDF..."
          rows={3}
        />
      </label>

      <label style={{ display: "grid", gap: "6px" }}>
        <span>Constraints or edge cases (optional)</span>
        <input
          type="text"
          value={context}
          onChange={(event) => setContext(event.target.value)}
          placeholder="e.g., Max file size 10MB, must work offline"
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <input
          type="checkbox"
          checked={useInsights}
          onChange={(event) => setUseInsights(event.target.checked)}
        />
        <span>Include analyzed customer feedback context (when loaded)</span>
      </label>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <button className="btn primary" onClick={handleGenerate} disabled={loading}>
          {loading ? "Generating..." : "Generate Criteria"}
        </button>

        {criteria.length > 0 && (
          <>
            <button className="btn secondary" onClick={handleCopyChecklist}>
              {copied ? "Copied Checklist" : "Copy Checklist"}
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

      {criteria.length > 0 && (
        <div style={{ display: "grid", gap: "12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <h3 style={{ margin: 0 }}>Generated Checklist</h3>
            <span>
              Completed: {completedCount} / {criteria.length} ({progressPct}%)
            </span>
          </div>

          <div
            style={{
              height: "8px",
              borderRadius: "999px",
              background: "rgba(128, 128, 128, 0.2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: "100%",
                background: "currentColor",
                transition: "width 0.2s ease",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              className={`btn ${filter === "all" ? "primary" : "secondary"}`}
              onClick={() => setFilter("all")}
            >
              All ({criteria.length})
            </button>
            {(["functional", "validation", "error_handling"] as Category[]).map(
              (cat) => (
                <button
                  key={cat}
                  className={`btn ${filter === cat ? "primary" : "secondary"}`}
                  onClick={() => setFilter(cat)}
                >
                  {CATEGORY_LABELS[cat]} ({countByCategory(cat)})
                </button>
              )
            )}
          </div>

          <div>
            {filteredCriteria.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  margin: "10px 0",
                }}
              >
                <label style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleCriterion(item.id)}
                  />
                  <span
                    style={{
                      textDecoration: item.completed ? "line-through" : "none",
                      opacity: item.completed ? 0.65 : 1,
                    }}
                  >
                    {item.criterion}
                    <small> ({CATEGORY_LABELS[item.category]})</small>
                  </span>
                </label>
                <button
                  className="btn secondary"
                  onClick={() => removeCriterion(item.id)}
                  aria-label={`Remove criterion ${item.id}`}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Add custom acceptance criterion..."
              style={{ flex: 1, minWidth: "220px" }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddCustom();
              }}
            />
            <select
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as Category)}
            >
              <option value="functional">Functional</option>
              <option value="validation">Validation</option>
              <option value="error_handling">Error Handling</option>
            </select>
            <button className="btn secondary" onClick={handleAddCustom}>
              Add Criterion
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
