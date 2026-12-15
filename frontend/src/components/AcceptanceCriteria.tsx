
import { useState } from "react";
import {
  generateAcceptanceCriteria,
  type AcceptanceCriterion,
} from "../api";

export default function AcceptanceCriteria() {
  const [userStory, setUserStory] = useState("");
  const [criteria, setCriteria] = useState<AcceptanceCriterion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGenerate = async () => {
    if (!userStory.trim()) {
      setError("Please enter a user story.");
      return;
    }

    setLoading(true);
    setError("");
    setCriteria([]);

    try {
      const result = await generateAcceptanceCriteria(userStory);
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

  const completedCount = criteria.filter(
    (item) => item.completed
  ).length;

  return (
    <section>
      <h2>Acceptance Criteria Generator</h2>

      <p>Enter a user story to generate testable acceptance criteria.</p>

      <textarea
        value={userStory}
        onChange={(event) => setUserStory(event.target.value)}
        placeholder="As a user, I want to export my dashboard as a PDF..."
        rows={4}
      />

      <button onClick={handleGenerate} disabled={loading}>
        {loading ? "Generating..." : "Generate Criteria"}
      </button>

      {error && <p role="alert">{error}</p>}

      {criteria.length > 0 && (
        <div>
          <h3>Generated Checklist</h3>

          <p>
            Completed: {completedCount} / {criteria.length}
          </p>

          {criteria.map((item) => (
            <label key={item.id} style={{ display: "block", margin: "12px 0" }}>
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => toggleCriterion(item.id)}
              />
              {" "}
              {item.criterion}
              <small> ({item.category})</small>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
