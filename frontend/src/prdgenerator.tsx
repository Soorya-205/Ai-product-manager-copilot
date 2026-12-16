
import { useState, type FormEvent } from "react";
import { generatePRD } from "./api";
import type { PRD } from "./api";

const initialForm = {
  product_name: "",
  problem_statement: "",
  target_users: "",
  goals: "",
  key_features: "",
  constraints: "",
};

export default function PRDGenerator() {
  const [form, setForm] = useState(initialForm);
  const [prd, setPrd] = useState<PRD | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateField(field: keyof typeof form, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function handleGenerate(e: FormEvent<HTMLFormElement>) {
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

  return (
    <main className="pp-prd">
      <header className="pp-prd-header">
        <div>
          <span className="pp-prd-eyebrow">
            PRODUCT STRATEGY · DOCUMENTATION
          </span>
          <h2>PRD Generator</h2>
          <p>
            Turn your product idea into a structured Product Requirements
            Document with goals, requirements, user stories, and success
            metrics.
          </p>
        </div>
        <div className="pp-prd-header-icon">✦</div>
      </header>

      <div className="pp-prd-layout">
        <section className="pp-prd-form-card">
          <div className="pp-prd-section-heading">
            <div>
              <span className="pp-prd-step">01</span>
              <div>
                <h3>Product definition</h3>
                <p>Provide the context needed to create your PRD.</p>
              </div>
            </div>
            <span className="pp-prd-required">* Required fields</span>
          </div>

          <form onSubmit={handleGenerate}>
            <div className="pp-prd-field">
              <label htmlFor="prd-product-name">Product name *</label>
              <input
                id="prd-product-name"
                value={form.product_name}
                onChange={(e) => updateField("product_name", e.target.value)}
                placeholder="e.g. ProductPilot"
                required
              />
            </div>

            <div className="pp-prd-field">
              <label htmlFor="prd-problem">Problem statement *</label>
              <textarea
                id="prd-problem"
                rows={3}
                value={form.problem_statement}
                onChange={(e) =>
                  updateField("problem_statement", e.target.value)
                }
                placeholder="What problem are you solving? Why does it matter?"
                required
              />
              <small>Describe the user problem, its impact, and current limitations.</small>
            </div>

            <div className="pp-prd-field">
              <label htmlFor="prd-users">Target users *</label>
              <textarea
                id="prd-users"
                rows={2}
                value={form.target_users}
                onChange={(e) => updateField("target_users", e.target.value)}
                placeholder="Who will use this product?"
                required
              />
            </div>

            <div className="pp-prd-field">
              <label htmlFor="prd-goals">Product goals *</label>
              <textarea
                id="prd-goals"
                rows={3}
                value={form.goals}
                onChange={(e) => updateField("goals", e.target.value)}
                placeholder="What outcomes should the product achieve?"
                required
              />
            </div>

            <div className="pp-prd-field">
              <label htmlFor="prd-features">Key features *</label>
              <textarea
                id="prd-features"
                rows={3}
                value={form.key_features}
                onChange={(e) => updateField("key_features", e.target.value)}
                placeholder="List the main capabilities and functionality."
                required
              />
              <small>Separate multiple features with commas or new lines.</small>
            </div>

            <div className="pp-prd-field">
              <label htmlFor="prd-constraints">
                Constraints <span>(Optional)</span>
              </label>
              <textarea
                id="prd-constraints"
                rows={2}
                value={form.constraints}
                onChange={(e) => updateField("constraints", e.target.value)}
                placeholder="Technology, budget, timeline, integrations, or limitations."
              />
            </div>

            {error && (
              <div className="pp-prd-error" role="alert">
                <strong>Unable to generate PRD</strong>
                <p>{error}</p>
              </div>
            )}

            <button
              className="pp-prd-generate"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="pp-prd-spinner" />
                  Generating your PRD...
                </>
              ) : (
                <>
                  <span>✦</span>
                  Generate Product Requirements Document
                  <span className="pp-prd-arrow">→</span>
                </>
              )}
            </button>
          </form>
        </section>

        <aside className="pp-prd-guide">
          <div className="pp-prd-guide-icon">✧</div>
          <h3>What your PRD will include</h3>
          <p>
            Your generated document is organized into the following sections.
          </p>

          {[
            ["01", "Product overview", "Title and product summary"],
            ["02", "Goals & users", "Objectives and target audience"],
            ["03", "Requirements", "Functional and non-functional"],
            ["04", "User stories", "Stories with acceptance criteria"],
            ["05", "Success metrics", "Measures of product success"],
            ["06", "Risks & dependencies", "Assumptions and limitations"],
          ].map(([number, title, description]) => (
            <div className="pp-prd-guide-item" key={number}>
              <span>{number}</span>
              <div>
                <strong>{title}</strong>
                <small>{description}</small>
              </div>
            </div>
          ))}

          <div className="pp-prd-guide-note">
            <strong>Better input, better output</strong>
            <p>
              Specific product goals and clearly described features help
              produce a more useful requirements document.
            </p>
          </div>
        </aside>
      </div>

      {loading && (
        <div className="pp-prd-loading">
          <span className="pp-prd-spinner" />
          <div>
            <strong>Building your product requirements document</strong>
            <p>Organizing your product context into structured sections.</p>
          </div>
        </div>
      )}

      {prd && (
        <section className="pp-prd-output">
          <header className="pp-prd-output-header">
            <div>
              <span className="pp-prd-eyebrow">
                GENERATED DOCUMENT · PRODUCT REQUIREMENTS
              </span>
              <h2>{prd.title}</h2>
              <p>{prd.overview}</p>
            </div>
            <span className="pp-prd-generated-label">
              <span /> Generated
            </span>
          </header>

          <div className="pp-prd-document">
            <PRDList
              title="Problem Statement"
              items={[prd.problem_statement]}
            />
            <PRDList title="Goals" items={prd.goals} />
            <PRDList title="Target Users" items={prd.target_users} />

            <section className="pp-prd-document-section">
              <SectionHeading
                number="04"
                title="Functional Requirements"
                count={prd.functional_requirements.length}
              />
              <div className="pp-prd-requirements">
                {prd.functional_requirements.map((item) => (
                  <article className="pp-prd-requirement" key={item.id}>
                    <div className="pp-prd-requirement-top">
                      <strong>{item.id}</strong>
                      <span className={`pp-prd-priority ${item.priority.toLowerCase()}`}>
                        {item.priority}
                      </span>
                    </div>
                    <p>{item.requirement}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="pp-prd-document-section">
              <SectionHeading
                number="05"
                title="Non-Functional Requirements"
                count={prd.non_functional_requirements.length}
              />
              <div className="pp-prd-requirements">
                {prd.non_functional_requirements.map((item) => (
                  <article className="pp-prd-requirement" key={item.id}>
                    <strong>{item.id}</strong>
                    <p>{item.requirement}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="pp-prd-document-section">
              <SectionHeading
                number="06"
                title="User Stories & Acceptance Criteria"
                count={prd.user_stories.length}
              />
              <div className="pp-prd-stories">
                {prd.user_stories.map((story) => (
                  <article className="pp-prd-story" key={story.id}>
                    <span className="pp-prd-story-id">{story.id}</span>
                    <p>{story.story}</p>
                    <strong>Acceptance Criteria</strong>
                    <ul>
                      {story.acceptance_criteria.map((criterion, index) => (
                        <li key={index}>{criterion}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </section>

            <PRDList title="Success Metrics" items={prd.success_metrics} />
            <PRDList title="Assumptions" items={prd.assumptions} />
            <PRDList title="Dependencies" items={prd.dependencies} />
            <PRDList title="Risks" items={prd.risks} />
            <PRDList title="Out of Scope" items={prd.out_of_scope} />
          </div>
        </section>
      )}
    </main>
  );
}

function SectionHeading({
  number,
  title,
  count,
}: {
  number: string;
  title: string;
  count: number;
}) {
  return (
    <div className="pp-prd-document-heading">
      <div>
        <span>{number}</span>
        <h3>{title}</h3>
      </div>
      <small>{count} items</small>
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
  if (!items?.length) return null;

  return (
    <section className="pp-prd-document-section">
      <SectionHeading number="—" title={title} count={items.length} />
      <ul className="pp-prd-list">
        {items.map((item, index) => (
          <li key={`${title}-${index}`}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
