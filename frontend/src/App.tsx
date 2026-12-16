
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
  ["overview", "Overview", "▦", "WORKSPACE"],
  ["pain", "Pain points", "◈", "INSIGHTS"],
  ["polarization", "Polarization", "◉", "INSIGHTS"],
  ["features", "Feature requests", "✳", "INSIGHTS"],
  ["trends", "Trends", "↗", "INSIGHTS"],
  ["validation", "Validation", "✓", "INSIGHTS"],
  ["feedback", "All feedback", "▤", "DATA"],
  ["chat", "AI Assistant", "✧", "AI TOOLS"],
  ["acceptance", "Acceptance criteria", "☑", "AI TOOLS"],
  ["prd", "PRD Generator", "▧", "AI TOOLS"],
] as const;

type ViewId = (typeof VIEWS)[number][0];

const DESCRIPTIONS: Record<ViewId, string> = {
  overview: "Your customer feedback, transformed into product intelligence.",
  pain: "Discover the problems your customers talk about most.",
  polarization: "Understand which features divide customer opinions.",
  features: "Turn repeated customer requests into product opportunities.",
  trends: "Track emerging customer themes and changing sentiment.",
  validation: "Measure the accuracy of your feedback classification.",
  feedback: "Explore every customer feedback record in one place.",
  chat: "Ask questions and uncover insights from your feedback.",
  acceptance: "Generate clear, testable acceptance criteria.",
  prd: "Turn product ideas into structured requirements.",
};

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
  const groups = ["WORKSPACE", "INSIGHTS", "DATA", "AI TOOLS"];

  return (
    <div className="pp-shell">
      <aside className="pp-sidebar">
        <div className="pp-brand">
          <div className="pp-brand-icon">✦</div>
          <div>
            <strong>ProductPilot</strong>
            <span>AI PRODUCT COPILOT</span>
          </div>
        </div>

        <div className="pp-workspace">
          <div className="pp-workspace-avatar">P</div>
          <div>
            <strong>My Workspace</strong>
            <span>Personal workspace</span>
          </div>
          <span className="pp-chevron">⌄</span>
        </div>

        <nav className="pp-nav" aria-label="Main navigation">
          {groups.map((group) => (
            <div className="pp-nav-group" key={group}>
              <div className="pp-nav-label">{group}</div>
              {VIEWS.filter((item) => item[3] === group).map(
                ([id, label, icon]) => (
                  <button
                    key={id}
                    className={`pp-nav-item ${view === id ? "selected" : ""}`}
                    onClick={() => setView(id)}
                  >
                    <span className="pp-nav-icon">{icon}</span>
                    <span>{label}</span>
                    {view === id && <span className="pp-nav-indicator" />}
                  </button>
                )
              )}
            </div>
          ))}
        </nav>

        <div className="pp-sidebar-bottom">
          <div className="pp-help">
            <span>✧</span>
            <div>
              <strong>AI-powered insights</strong>
              <small>Make smarter product decisions.</small>
            </div>
          </div>
          <div className="pp-profile">
            <div className="pp-profile-avatar">U</div>
            <div>
              <strong>Product Manager</strong>
              <span>Workspace member</span>
            </div>
            <span className="pp-profile-menu">•••</span>
          </div>
        </div>
      </aside>

      <main className="pp-main">
        <header className="pp-topbar">
          <div className="pp-breadcrumb">
            <span>Workspace</span>
            <span>/</span>
            <strong>{current[1]}</strong>
          </div>
          <div className="pp-topbar-right">
            <span className="pp-live"><i /> System ready</span>
            <div className="pp-top-avatar">U</div>
          </div>
        </header>

        <div className="pp-content">
          <section className="pp-page-heading">
            <div>
              <div className="pp-eyebrow">PRODUCT INTELLIGENCE</div>
              <h1>{current[1]}</h1>
              <p>{DESCRIPTIONS[view]}</p>
            </div>

            {view !== "acceptance" && view !== "prd" && (
              <div className="pp-actions">
                <button
                  className="pp-button pp-button-secondary"
                  disabled={busy}
                  onClick={() => run(loadDemo)}
                >
                  <span>↻</span> Load demo data
                </button>

                <button
                  className="pp-button pp-button-primary"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  <span>＋</span> Import feedback
                </button>

                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  accept=".csv,.txt,.xlsx,.pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) run(() => uploadFeedback(file));
                    e.target.value = "";
                  }}
                />
              </div>
            )}
          </section>

          {busy && (
            <div className="pp-notice">Analysing customer feedback...</div>
          )}

          {error && (
            <div className="pp-notice pp-error" role="alert">
              {error}
            </div>
          )}

          {view === "acceptance" && <AcceptanceCriteria />}
          {view === "prd" && <PRDGenerator />}

          {view !== "acceptance" &&
            view !== "prd" &&
            !data &&
            !busy && (
              <div className="pp-empty">
                <div className="pp-empty-icon">✧</div>
                <h2>Let's understand your customers</h2>
                <p>
                  Import your customer feedback or load sample data to
                  explore insights, identify pain points and discover
                  product opportunities.
                </p>
                <div className="pp-empty-actions">
                  <button
                    className="pp-button pp-button-primary"
                    onClick={() => fileRef.current?.click()}
                  >
                    ＋ Import feedback
                  </button>
                  <button
                    className="pp-button pp-button-secondary"
                    onClick={() => run(loadDemo)}
                  >
                    Explore demo data
                  </button>
                </div>
                <small>Supports CSV, XLSX, TXT and PDF files</small>
              </div>
            )}

          {data && view !== "acceptance" && view !== "prd" && (
            <div className="pp-module-content">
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
              {view === "polarization" && (
                <FeaturePolarization items={data.feature_polarization} />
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
            </div>
          )}

          <footer className="pp-footer">
            <span>ProductPilot</span>
            <span>AI-powered product intelligence</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
