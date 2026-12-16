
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
      setError("Please enter a user story before generating criteria.");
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

  const progress =
    criteria.length > 0
      ? (completedCount / criteria.length) * 100
      : 0;

  const categoryLabel = (category: string) =>
    category.replace(/_/g, " ");

  return (
    <section className="pp-acceptance">
      <header className="pp-acceptance-header">
        <div>
          <span className="pp-acceptance-eyebrow">
            PRODUCT REQUIREMENTS · QUALITY ASSURANCE
          </span>
          <h2>Acceptance Criteria Generator</h2>
          <p>
            Convert user stories into clear, testable acceptance criteria.
            Define what successful product functionality looks like.
          </p>
        </div>
        <div className="pp-acceptance-header-icon">✓</div>
      </header>

      <div className="pp-acceptance-workspace">
        <div className="pp-acceptance-editor">
          <div className="pp-acceptance-section-title">
            <div>
              <span className="pp-acceptance-step">01</span>
              <div>
                <h3>Define your user story</h3>
                <p>Describe the functionality you want to validate.</p>
              </div>
            </div>
            <span className="pp-acceptance-ai-label">AI GENERATION</span>
          </div>

          <label
            className="pp-acceptance-input-label"
            htmlFor="pp-user-story"
          >
            USER STORY
          </label>

          <textarea
            id="pp-user-story"
            className="pp-acceptance-textarea"
            value={userStory}
            onChange={(event) => setUserStory(event.target.value)}
            placeholder="As a user, I want to export my dashboard as a PDF so that I can share product insights with my team..."
            rows={6}
          />

          <div className="pp-acceptance-editor-footer">
            <span>Write your story using the standard user story format.</span>
            <span>{userStory.length} characters</span>
          </div>

          <button
            className="pp-acceptance-generate"
            type="button"
            onClick={handleGenerate}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="pp-acceptance-spinner" />
                Generating criteria...
              </>
            ) : (
              <>
                <span>✦</span>
                Generate acceptance criteria
                <span className="pp-acceptance-button-arrow">→</span>
              </>
            )}
          </button>

          {error && (
            <div className="pp-acceptance-error" role="alert">
              <strong>Generation failed</strong>
              <p>{error}</p>
            </div>
          )}
        </div>

        <aside className="pp-acceptance-guide">
          <div className="pp-acceptance-guide-icon">✧</div>
          <h3>What makes a good user story?</h3>
          <p>Use this simple structure to get better acceptance criteria.</p>

          <div className="pp-acceptance-template">
            <span>AS A</span>
            <strong>Type of user</strong>
          </div>
          <div className="pp-acceptance-template">
            <span>I WANT TO</span>
            <strong>Desired functionality</strong>
          </div>
          <div className="pp-acceptance-template">
            <span>SO THAT</span>
            <strong>Expected benefit</strong>
          </div>

          <div className="pp-acceptance-guide-note">
            <strong>Pro tip</strong>
            <p>
              Be specific about user actions and expected outcomes. Clear
              stories help generate more useful, testable criteria.
            </p>
          </div>
        </aside>
      </div>

      {loading && (
        <div className="pp-acceptance-loading">
          <span className="pp-acceptance-spinner" />
          <div>
            <strong>Creating your acceptance criteria</strong>
            <p>Analyzing your user story and generating testable conditions.</p>
          </div>
        </div>
      )}

      {criteria.length > 0 && (
        <section className="pp-acceptance-results">
          <div className="pp-acceptance-results-header">
            <div>
              <span className="pp-acceptance-eyebrow">
                GENERATED OUTPUT · 02
              </span>
              <h3>Acceptance criteria checklist</h3>
              <p>
                Review the generated conditions and mark each one as completed.
              </p>
            </div>
            <span className="pp-acceptance-result-count">
              {criteria.length} criteria
            </span>
          </div>

          <div className="pp-acceptance-progress-card">
            <div className="pp-acceptance-progress-top">
              <div>
                <span>Implementation progress</span>
                <strong>{Math.round(progress)}%</strong>
              </div>
              <span>
                {completedCount} of {criteria.length} completed
              </span>
            </div>
            <div
              className="pp-acceptance-progress-track"
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Acceptance criteria completion"
            >
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="pp-acceptance-checklist">
            {criteria.map((item, index) => (
              <label
                key={item.id}
                className={`pp-acceptance-item${item.completed ? " completed" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => toggleCriterion(item.id)}
                />

                <span className="pp-acceptance-custom-check">
                  {item.completed ? "✓" : ""}
                </span>

                <span className="pp-acceptance-item-number">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <span className="pp-acceptance-item-content">
                  <strong>{item.criterion}</strong>
                  <small>{categoryLabel(item.category)}</small>
                </span>

                <span className="pp-acceptance-item-status">
                  {item.completed ? "Completed" : "Pending"}
                </span>
              </label>
            ))}
          </div>

          {completedCount === criteria.length && (
            <div className="pp-acceptance-complete">
              <span>✓</span>
              All acceptance criteria have been completed.
            </div>
          )}
        </section>
      )}
    </section>
  );
}
