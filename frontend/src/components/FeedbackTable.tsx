
import { useMemo, useState } from "react";
import type { FeedbackRow } from "../types";

const TYPES = [
  "all",
  "pain_point",
  "feature_request",
  "praise",
  "neutral",
];

export default function FeedbackTable({
  rows,
}: {
  rows: FeedbackRow[];
}) {
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();

    return rows.filter(
      (row) =>
        (type === "all" || row.type === type) &&
        `${row.text} ${row.theme} ${row.id} ${row.date}`
          .toLowerCase()
          .includes(query)
    );
  }, [rows, type, q]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      pain_point: rows.filter((r) => r.type === "pain_point").length,
      feature_request: rows.filter((r) => r.type === "feature_request").length,
      praise: rows.filter((r) => r.type === "praise").length,
      neutral: rows.filter((r) => r.type === "neutral").length,
    }),
    [rows]
  );

  return (
    <section className="pp-feedback">
      <header className="pp-feedback-header">
        <div>
          <span className="pp-feedback-eyebrow">
            CUSTOMER VOICE · DATA EXPLORER
          </span>
          <h2>Customer feedback</h2>
          <p>
            Explore imported customer feedback, search individual records,
            and filter feedback by its classification.
          </p>
        </div>
        <div className="pp-feedback-header-icon">▤</div>
      </header>

      <div className="pp-feedback-summary">
        <article>
          <span className="pp-feedback-summary-icon purple">▤</span>
          <div>
            <small>Total records</small>
            <strong>{counts.all.toLocaleString()}</strong>
          </div>
        </article>
        <article>
          <span className="pp-feedback-summary-icon rose">!</span>
          <div>
            <small>Pain points</small>
            <strong>{counts.pain_point.toLocaleString()}</strong>
          </div>
        </article>
        <article>
          <span className="pp-feedback-summary-icon blue">✦</span>
          <div>
            <small>Feature requests</small>
            <strong>{counts.feature_request.toLocaleString()}</strong>
          </div>
        </article>
        <article>
          <span className="pp-feedback-summary-icon green">♡</span>
          <div>
            <small>Praise</small>
            <strong>{counts.praise.toLocaleString()}</strong>
          </div>
        </article>
      </div>

      <div className="pp-feedback-card">
        <div className="pp-feedback-toolbar">
          <div>
            <span className="pp-feedback-eyebrow">FEEDBACK DATABASE</span>
            <h3>All feedback records</h3>
            <p>Search and filter your customer feedback data.</p>
          </div>
          <span className="pp-feedback-record-count">
            {shown.length.toLocaleString()} results
          </span>
        </div>

        <div className="pp-feedback-filters">
          <label className="pp-feedback-search">
            <span>⌕</span>
            <input
              placeholder="Search feedback, theme, ID or date..."
              value={q}
              onChange={(event) => setQ(event.target.value)}
              aria-label="Search feedback, theme, ID or date"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </label>

          <label className="pp-feedback-select">
            <span>Category</span>
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              aria-label="Filter by feedback type"
            >
              {TYPES.map((item) => (
                <option key={item} value={item}>
                  {item === "all"
                    ? "All categories"
                    : item.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="pp-feedback-active-filter">
          <span>
            Showing <strong>{shown.length}</strong> of{" "}
            <strong>{rows.length}</strong> records
          </span>
          {(q || type !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setType("all");
              }}
            >
              Clear filters ×
            </button>
          )}
        </div>

        <div className="pp-feedback-table-wrap">
          <table className="pp-feedback-table">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Date</th>
                <th>Customer feedback</th>
                <th>Classification</th>
                <th>Theme</th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, 200).map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className="pp-feedback-id">#{row.id}</span>
                  </td>
                  <td className="pp-feedback-date">{row.date}</td>
                  <td className="pp-feedback-text">{row.text}</td>
                  <td>
                    <span
                      className={`pp-feedback-tag ${row.type}`}
                    >
                      {row.type.replace("_", " ")}
                    </span>
                  </td>
                  <td>
                    <span className="pp-feedback-theme">
                      {row.theme}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {shown.length === 0 && (
            <div className="pp-feedback-no-results">
              <span>⌕</span>
              <strong>No matching feedback found</strong>
              <p>Try a different search term or category.</p>
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  setType("all");
                }}
              >
                Reset filters
              </button>
            </div>
          )}
        </div>

        {shown.length > 200 && (
          <div className="pp-feedback-limit">
            Showing the first 200 of {shown.length.toLocaleString()} matching
            records. Refine your search to find specific feedback.
          </div>
        )}
      </div>
    </section>
  );
}
