import { useEffect, useState } from "react";
import { fetchInsights, loadDemo, uploadFeedback } from "./api";
import type { Insights } from "./types";
import { SentimentDonut, StatCards, ThemeBars } from "./components/Overview";
import PainPoints from "./components/PainPoints";
import FeaturePrioritization from "./components/FeaturePrioritization";
import FeatureClusters from "./components/FeatureClusters";
import Trends from "./components/Trends";
import ValidationPanel from "./components/ValidationPanel";
import FeedbackTable from "./components/FeedbackTable";
import Chat from "./components/Chat";
import AcceptanceCriteria from "./components/AcceptanceCriteria";
import PRDGenerator from "./components/PRDGenerator";
import Projects from "./components/Projects";

const VIEWS = [
  ["projects", "Projects", "Save, organize, and switch between multiple feedback datasets."],
  ["overview", "Overview", "Turn customer feedback into clear product decisions."],
  ["pain", "Pain points", "The problems customers mention most, with their own words as evidence."],
  ["prioritization", "Feature Prioritization", "Rank requested features and themes by demand, impact, and effort."],
  ["features", "Feature requests", "Similar requests grouped together and ranked by demand."],
  ["trends", "Trends", "Which themes are growing and which are fading."],
  ["validation", "Validation", "How closely the detection matches hand-labelled feedback."],
  ["feedback", "All feedback", "Every record with its detected type and theme."],
  ["chat", "Chat", "Ask questions about your customer feedback."],
  ["acceptance", "Acceptance Criteria", "Generate testable acceptance criteria for user stories."],
  ["prd", "PRD Generator", "Generate a structured Product Requirements Document from an idea and feedback."],
] as const;

type ViewId = (typeof VIEWS)[number][0];

export default function App() {
  const [view, setView] = useState<ViewId>("projects");
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [activeSource, setActiveSource] = useState<string | null>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });
  const [data, setData] = useState<Insights | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // When the page opens or is refreshed, show the data the back end already
  // holds (kept in PostgreSQL when DATABASE_URL is set). A 404 just means
  // nothing has been loaded yet.
  useEffect(() => {
    fetchInsights()
      .then(setData)
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }, [theme]);

  async function run(job: () => Promise<Insights>, sourceLabel?: string) {
    setBusy(true);
    setError(null);

    try {
      const next = await job();
      setData(next);
      if (sourceLabel) setActiveSource(sourceLabel);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const current = VIEWS.find((v) => v[0] === view)!;

  return (
    <div className={`shell ${sideOpen ? "" : "side-collapsed"}`}>
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="hamburger-btn"
            onClick={() => setSideOpen((open) => !open)}
            aria-label={sideOpen ? "Hide side panel" : "Show side panel"}
            title={sideOpen ? "Hide side panel" : "Show side panel"}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <div className="brand topbar-brand">
            <div className="logo">✦</div>
            <div>
              <b>ProductPilot</b>
              <small>AI Product Manager Copilot</small>
            </div>
          </div>
        </div>

        {view !== "acceptance" && view !== "prd" && (
          <div className="actions">
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => {
                void run(loadDemo, "sample_feedback.csv");
              }}
            >
              Load demo data
            </button>

            <button
              className="btn primary"
              disabled={busy}
              onClick={() => {
                setView("projects");
                setShowFeedbackForm(true);
              }}
            >
              Load feedback
            </button>
          </div>
        )}
      </header>

      <aside className={`side ${sideOpen ? "open" : "closed"}`} aria-label="Sidebar navigation">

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

        <div className="theme-switch">
          <button
            type="button"
            className="btn secondary theme-toggle"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
            aria-label={`Switch to ${theme === "light" ? "dark" : "bright"} mode`}
          >
            {theme === "light" ? "🌙 Dark mode" : "☀️ Bright mode"}
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="wrap">
          <div className="heading">
            <div>
              <h1>{current[1]}</h1>
              <p>{current[2]}</p>
            </div>
          </div>

          {busy && <div className="notice">Analysing feedback…</div>}

          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}

          {view === "acceptance" && <AcceptanceCriteria />}
          {view === "prd" && <PRDGenerator />}
          {view === "projects" && (
            <Projects
              hasData={Boolean(data)}
              activeSource={activeSource}
              showForm={showFeedbackForm}
              onToggleForm={setShowFeedbackForm}
              onUploadFile={(file) => run(() => uploadFeedback(file), file.name)}
              onLoadDemo={() => run(loadDemo, "sample_feedback.csv")}
              onLoaded={(insights, sourceName) => {
                setData(insights);
                if (sourceName) setActiveSource(sourceName);
                setError(null);
              }}
              onNavigate={(targetView) => setView(targetView as ViewId)}
            />
          )}

          {view !== "acceptance" && view !== "prd" && view !== "projects" && !data && !busy && (
            <div className="panel empty">
              <h3>No feedback yet</h3>
              <p>
                Import a CSV, XLSX, TXT or PDF with a <code>text</code> column,
                or load the demo data to explore the dashboard.
              </p>
            </div>
          )}

          {data && view !== "acceptance" && view !== "prd" && view !== "projects" && (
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

              {view === "pain" && <PainPoints items={data.pain_points} />}
              {view === "prioritization" && (
                <FeaturePrioritization
                  clusters={data.feature_clusters}
                  painPoints={data.pain_points}
                />
              )}
              {view === "features" && (
                <FeatureClusters items={data.feature_clusters} />
              )}
              {view === "trends" && <Trends trends={data.trends} />}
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