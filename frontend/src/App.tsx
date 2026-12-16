
import { useRef, useState } from "react";
import { loadDemo, uploadFeedback } from "./api";
import type { Insights } from "./types";

import { SentimentDonut, StatCards, ThemeBars } from "./components/Overview";
import PainPoints from "./components/PainPoints";
import FeaturePolarization from "./components/FeaturePolarization";
import FeatureClusters from "./components/FeatureClusters";
import Trends from "./components/Trends";
import ValidationPanel from "./components/ValidationPanel";
import FeedbackTable from "./components/FeedbackTable";
import Chat from "./components/Chat";
import AcceptanceCriteria from "./components/AcceptanceCriteria";
import PRDGenerator from "./prdgenerator";

const VIEWS = [
  ["overview", "Overview", "Turn customer feedback into clear product decisions."],
  ["pain", "Pain points", "The problems customers mention most, with their own words as evidence."],
  ["polarization", "Polarization", "Features that divide users between praise and complaints."],
  ["features", "Feature requests", "Similar requests grouped together and ranked by demand."],
  ["trends", "Trends", "Which themes are growing and which are fading."],
  ["validation", "Validation", "How closely the detection matches hand-labelled feedback."],
  ["feedback", "All feedback", "Every record with its detected type and theme."],
  ["chat", "Chat", "Ask questions about your customer feedback."],
  ["acceptance", "Acceptance Criteria", "Generate testable acceptance criteria for user stories."],
  ["prd", "prd generation", "Generate a Product Requirements Document using AI."],
] as const;

type ViewId = (typeof VIEWS)[number][0];

export default function App() {
  const [view, setView] = useState<ViewId>("overview");
  const [data, setData] = useState<Insights | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  async function run(job: () => Promise<Insights>) {
    setBusy(true);
    setError(null);

    try {
      setData(await job());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const current = VIEWS.find((v) => v[0] === view)!;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <div className="logo">✦</div>
          <div>
            <b>ProductPilot</b>
            <small>AI Product Manager Copilot</small>
          </div>
        </div>

        <nav className="nav" aria-label="Sections">
          {VIEWS.map(([id, label]) => (
            <button
              key={id}
              className={id === view ? "active" : ""}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <div className="wrap">
          <div className="heading">
            <div>
              <h1>{current[1]}</h1>
              <p>{current[2]}</p>
            </div>

            {view !== "acceptance" && view !== "prd" && (
              <div className="actions">
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => run(loadDemo)}
                >
                  Load demo data
                </button>

                <button
                  className="btn primary"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  Import feedback
                </button>

                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  accept=".csv,.txt,.xlsx,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];

                    if (file) {
                      run(() => uploadFeedback(file));
                    }

                    e.target.value = "";
                  }}
                />
              </div>
            )}
          </div>

          {busy && (
            <div className="notice">Analysing feedback...</div>
          )}

          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}

          {view === "acceptance" && <AcceptanceCriteria />}

          {view === "prd" && <PRDGenerator />}

          {view !== "acceptance" &&
            view !== "prd" &&
            !data &&
            !busy && (
              <div className="panel empty">
                <h3>No feedback yet</h3>
                <p>
                  Import a CSV, XLSX, TXT or PDF with a{" "}
                  <code>text</code> column, or load the demo data to
                  explore the dashboard.
                </p>
              </div>
            )}

          {data && view !== "acceptance" && view !== "prd" && (
            <>
              {view === "overview" && (
                <>
                  <StatCards s={data.summary} />
                  <div className="cols">
                    <SentimentDonut sentiment={data.sentiment} />
                    <ThemeBars themes={data.themes} />
                  </div>
                </>
              )}

              {view === "pain" && (
                <PainPoints items={data.pain_points} />
              )}

              {view === "polarization" && (
                <FeaturePolarization
                  items={data.feature_polarization}
                />
              )}

              {view === "features" && (
                <FeatureClusters items={data.feature_clusters} />
              )}

              {view === "trends" && (
                <Trends trends={data.trends} />
              )}

              {view === "validation" && (
                <ValidationPanel v={data.validation} />
              )}

              {view === "feedback" && (
                <FeedbackTable rows={data.feedback} />
              )}

              {view === "chat" && <Chat />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
