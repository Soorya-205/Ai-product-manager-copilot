"""Persist and manage multiple analyzed feedback datasets as Projects."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PROJECTS_DIR = Path(__file__).resolve().parent.parent / "data" / "projects"


class ProjectError(Exception):
    """Raised on invalid project operations."""


def _ensure_dir(base_dir: Path | None = None) -> Path:
    target = base_dir or PROJECTS_DIR
    target.mkdir(parents=True, exist_ok=True)
    return target


def _project_path(project_id: str, base_dir: Path | None = None) -> Path:
    safe_id = "".join(ch for ch in project_id if ch.isalnum() or ch in ("-", "_"))
    if not safe_id or safe_id != project_id:
        raise ProjectError("Invalid project ID.")
    return _ensure_dir(base_dir) / f"{safe_id}.json"


def _meta(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": record["id"],
        "name": record["name"],
        "description": record.get("description", ""),
        "source": record.get("source", ""),
        "created_at": record["created_at"],
        "summary": record["insights"].get("summary", {}),
    }


def list_projects(base_dir: Path | None = None) -> list[dict[str, Any]]:
    """Return metadata for all saved projects, newest first."""
    directory = _ensure_dir(base_dir)
    items: list[dict[str, Any]] = []
    for file_path in directory.glob("*.json"):
        try:
            record = json.loads(file_path.read_text(encoding="utf-8"))
            if isinstance(record, dict) and "id" in record and "insights" in record:
                items.append(_meta(record))
        except (OSError, json.JSONDecodeError):
            continue
    items.sort(key=lambda item: item["created_at"], reverse=True)
    return items


def save_project(
    name: str,
    insights: dict[str, Any] | None,
    source: str | None = None,
    description: str = "",
    base_dir: Path | None = None,
) -> dict[str, Any]:
    """Save an analyzed insights payload as a named project."""
    if insights is None:
        raise ProjectError("No feedback dataset is loaded to save.")

    clean_name = (name or "").strip()
    if not clean_name:
        raise ProjectError("Project name cannot be empty.")
    if len(clean_name) > 120:
        raise ProjectError("Project name must not exceed 120 characters.")

    clean_desc = (description or "").strip()
    if len(clean_desc) > 500:
        raise ProjectError("Project description must not exceed 500 characters.")

    project_id = uuid.uuid4().hex[:12]
    record = {
        "id": project_id,
        "name": clean_name,
        "description": clean_desc,
        "source": source or "dataset",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "insights": insights,
    }
    path = _project_path(project_id, base_dir)
    path.write_text(json.dumps(record), encoding="utf-8")
    return _meta(record)


def get_project(project_id: str, base_dir: Path | None = None) -> dict[str, Any]:
    """Load a full saved project record by ID."""
    path = _project_path(project_id, base_dir)
    if not path.exists():
        raise ProjectError("Project not found.")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ProjectError("Could not read saved project.") from exc


def delete_project(project_id: str, base_dir: Path | None = None) -> None:
    """Delete a saved project by ID."""
    path = _project_path(project_id, base_dir)
    if not path.exists():
        raise ProjectError("Project not found.")
    path.unlink()
