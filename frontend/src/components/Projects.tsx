import { useEffect, useState } from "react";
import {
  deleteProject,
  fetchProjects,
  loadProject,
  saveProject,
  type ProjectSummary,
} from "../api";
import type { Insights } from "../types";

interface Props {
  hasData: boolean;
  activeSource: string | null;
  showForm: boolean;
  onToggleForm: (open: boolean) => void;
  onUploadFile: (file: File) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onLoaded: (insights: Insights, sourceName?: string) => void;
  onNavigate: (view: string) => void;
}

export default function Projects({
  hasData,
  activeSource,
  showForm,
  onToggleForm,
  onUploadFile,
  onLoadDemo,
  onLoaded,
  onNavigate,
}: Props) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  // New Feedback Form state
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customFeedback, setCustomFeedback] = useState("");
  const [formProjectName, setFormProjectName] = useState("");
  const [formDescription, setFormDescription] = useState("");

  // Save currently loaded dataset state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    try {
      const res = await fetchProjects();
      setProjects(res.projects);
      setActiveId(res.active_project_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects.");
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleSubmitFeedbackForm = async () => {
    setError("");
    setNotice("");

    let fileToUpload: File | null = null;
    if (inputMode === "file") {
      if (!selectedFile) {
        setError("Please select a feedback file (.csv, .txt, .xlsx, .pdf).");
        return;
      }
      fileToUpload = selectedFile;
    } else {
      const lines = customFeedback
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length === 0) {
        setError("Please enter at least one feedback line.");
        return;
      }
      const slug = (formProjectName.trim() || "custom-feedback")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      fileToUpload = new File([lines.join("\n")], `${slug || "custom"}.txt`, {
        type: "text/plain",
      });
    }

    setLoading(true);
    try {
      await onUploadFile(fileToUpload);
      if (formProjectName.trim()) {
        const created = await saveProject(
          formProjectName.trim(),
          formDescription.trim()
        );
        setNotice(`Analyzed "${fileToUpload.name}" and saved project "${created.name}".`);
      } else {
        setNotice(`Analyzed "${fileToUpload.name}". You can save it to a project below.`);
      }
      setSelectedFile(null);
      setCustomFeedback("");
      setFormProjectName("");
      setFormDescription("");
      onToggleForm(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process feedback.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCurrent = async () => {
    if (!hasData) {
      setError("Load feedback or demo data first before saving a project.");
      return;
    }
    if (!name.trim()) {
      setError("Please enter a project name.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");
    try {
      const created = await saveProject(name.trim(), description.trim());
      setName("");
      setDescription("");
      setNotice(`Saved project "${created.name}".`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
    } finally {
      setLoading(false);
    }
  };

  const handleLoad = async (project: ProjectSummary, targetView?: string) => {
    setBusyId(project.id);
    setError("");
    setNotice("");
    try {
      const insights = await loadProject(project.id);
      setActiveId(project.id);
      onLoaded(insights, project.source);
      setNotice(`Loaded project "${project.name}".`);
      if (targetView) {
        onNavigate(targetView);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load project.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (project: ProjectSummary) => {
    setBusyId(project.id);
    setError("");
    setNotice("");
    try {
      await deleteProject(project.id);
      if (activeId === project.id) setActiveId(null);
      setNotice(`Deleted project "${project.name}".`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete project.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="pain-intelligence">
      <div className="pain-section-heading">
        <div>
          <h3 style={{ margin: 0 }}>Project Workspace</h3>
          <p style={{ margin: "4px 0 0" }}>
            Load a new feedback form or file, save it to your project files, and
            jump straight into PRD generation or insights.
          </p>
        </div>
        <button
          className="btn primary"
          onClick={() => onToggleForm(!showForm)}
        >
          {showForm ? "Close Feedback Form" : "+ New Feedback Form"}
        </button>
      </div>

      {showForm && (
        <section className="panel" style={{ display: "grid", gap: "14px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <h3 style={{ margin: 0 }}>New Feedback Form</h3>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className={`btn ${inputMode === "file" ? "primary" : "secondary"}`}
                onClick={() => setInputMode("file")}
              >
                Upload File
              </button>
              <button
                type="button"
                className={`btn ${inputMode === "text" ? "primary" : "secondary"}`}
                onClick={() => setInputMode("text")}
              >
                Write Feedback
              </button>
            </div>
          </div>

          {inputMode === "file" ? (
            <label style={{ display: "grid", gap: "6px" }}>
              <span>Feedback file (.csv, .txt, .xlsx, .pdf) *</span>
              <input
                type="file"
                accept=".csv,.txt,.xlsx,.pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </label>
          ) : (
            <label style={{ display: "grid", gap: "6px" }}>
              <span>Enter customer feedback (one entry per line) *</span>
              <textarea
                value={customFeedback}
                onChange={(e) => setCustomFeedback(e.target.value)}
                placeholder={
                  "The dashboard takes too long to load on large projects.\nPlease add PDF export for weekly reports.\nLove the clean charts and trend breakdown!"
                }
                rows={5}
              />
            </label>
          )}

          <div className="cols">
            <label style={{ display: "grid", gap: "6px" }}>
              <span>Save as Project name (optional)</span>
              <input
                type="text"
                value={formProjectName}
                onChange={(e) => setFormProjectName(e.target.value)}
                placeholder="e.g., Q4 Customer Feedback"
              />
            </label>

            <label style={{ display: "grid", gap: "6px" }}>
              <span>Project description (optional)</span>
              <input
                type="text"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="e.g., Support tickets & App Store reviews"
              />
            </label>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              className="btn primary"
              onClick={handleSubmitFeedbackForm}
              disabled={loading}
            >
              {loading
                ? "Processing..."
                : formProjectName.trim()
                ? "Analyze & Save Project"
                : "Analyze Feedback"}
            </button>
            <button
              className="btn secondary"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                try {
                  await onLoadDemo();
                  onToggleForm(false);
                } finally {
                  setLoading(false);
                }
              }}
            >
              Use Demo Dataset
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {notice && <div className="notice">{notice}</div>}

      {hasData && (
        <section className="panel" style={{ display: "grid", gap: "14px" }}>
          <div>
            <h3 style={{ margin: 0 }}>Currently Loaded Dataset</h3>
            <small style={{ color: "var(--muted)" }}>
              Source: {activeSource || "Active dataset"}
            </small>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "end" }}>
            <label style={{ display: "grid", gap: "4px", flex: 1, minWidth: "200px" }}>
              <small>Save current dataset as Project *</small>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Project name..."
              />
            </label>
            <label style={{ display: "grid", gap: "4px", flex: 1, minWidth: "200px" }}>
              <small>Description (optional)</small>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Notes about this dataset..."
              />
            </label>
            <button
              className="btn primary"
              onClick={handleSaveCurrent}
              disabled={loading}
            >
              {loading ? "Saving..." : "Save to Project"}
            </button>
          </div>
        </section>
      )}

      <div className="pain-section-heading">
        <div>
          <h3>Saved Project Files</h3>
          <p>
            All saved datasets live here. Load any project to view its insights
            or generate its PRD.
          </p>
        </div>
        <span className="pill">{projects.length} saved</span>
      </div>

      {projects.length === 0 ? (
        <div className="panel empty">
          <h3>No saved projects yet</h3>
          <p>
            Click <strong>Load feedback</strong> or <strong>+ New Feedback Form</strong>{" "}
            above to upload or write feedback and save it as a project file.
          </p>
        </div>
      ) : (
        <div className="stack">
          {projects.map((p) => {
            const isActive = p.id === activeId;
            return (
              <article className="panel pain-card" key={p.id}>
                <div className="pain-card-header">
                  <div className="pain-title">
                    <h3 style={{ margin: 0 }}>{p.name}</h3>
                    {isActive && <span className="pill">Active</span>}
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      className="btn secondary"
                      disabled={busyId === p.id}
                      onClick={() => handleLoad(p, "overview")}
                    >
                      {busyId === p.id ? "Loading..." : "Load & View"}
                    </button>
                    <button
                      className="btn primary"
                      disabled={busyId === p.id}
                      onClick={() => handleLoad(p, "prd")}
                    >
                      PRD Generator
                    </button>
                    <button
                      className="btn secondary"
                      disabled={busyId === p.id}
                      onClick={() => handleDelete(p)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {p.description && <p style={{ margin: "6px 0" }}>{p.description}</p>}

                <div className="pain-metrics">
                  <div>
                    <small>Records</small>
                    <strong>{p.summary.total ?? 0}</strong>
                  </div>
                  <div>
                    <small>Pain points</small>
                    <strong>{p.summary.pain_points ?? 0}</strong>
                  </div>
                  <div>
                    <small>Feature requests</small>
                    <strong>{p.summary.feature_requests ?? 0}</strong>
                  </div>
                  <div>
                    <small>Source</small>
                    <strong>{p.source || "dataset"}</strong>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
