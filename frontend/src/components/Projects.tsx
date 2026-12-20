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
  onLoaded: (insights: Insights) => void;
}

export default function Projects({ hasData, onLoaded }: Props) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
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

  const handleSave = async () => {
    if (!hasData) {
      setError("Load demo data or import a feedback file first before saving a project.");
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

  const handleLoad = async (project: ProjectSummary) => {
    setBusyId(project.id);
    setError("");
    setNotice("");
    try {
      const insights = await loadProject(project.id);
      setActiveId(project.id);
      onLoaded(insights);
      setNotice(`Loaded dataset "${project.name}".`);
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
      <section className="panel" style={{ display: "grid", gap: "14px" }}>
        <div>
          <h2>Save current dataset as a Project</h2>
          <p>
            Save your currently loaded feedback analysis so you can switch
            between multiple datasets anytime.
          </p>
        </div>

        <label style={{ display: "grid", gap: "6px" }}>
          <span>Project name *</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Q4 Mobile App Feedback"
          />
        </label>

        <label style={{ display: "grid", gap: "6px" }}>
          <span>Description (optional)</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., App Store + support tickets from Oct–Dec"
          />
        </label>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            className="btn primary"
            onClick={handleSave}
            disabled={loading || !hasData}
          >
            {loading ? "Saving..." : "Save Current Dataset"}
          </button>
          {!hasData && (
            <small>
              Load demo data or import a file in the top-right first to save it.
            </small>
          )}
        </div>

        {error && (
          <div className="notice error" role="alert">
            {error}
          </div>
        )}
        {notice && <div className="notice">{notice}</div>}
      </section>

      <div className="pain-section-heading">
        <div>
          <h3>Saved projects</h3>
          <p>Click Load Dataset to switch the entire dashboard to that dataset.</p>
        </div>
        <span className="pill">{projects.length} saved</span>
      </div>

      {projects.length === 0 ? (
        <div className="panel empty">
          <h3>No saved projects yet</h3>
          <p>
            Load or import a feedback dataset above and save it as your first
            project.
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

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      className="btn primary"
                      disabled={busyId === p.id}
                      onClick={() => handleLoad(p)}
                    >
                      {busyId === p.id ? "Loading..." : "Load Dataset"}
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
