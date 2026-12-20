import pytest
from fastapi.testclient import TestClient

import app.main as main_mod
from app.projects import ProjectError, delete_project, get_project, list_projects, save_project


def test_projects_crud(tmp_path):
    insights_a = {"summary": {"total": 10, "pain_points": 4, "feature_requests": 3, "praise": 3}}
    insights_b = {"summary": {"total": 25, "pain_points": 8, "feature_requests": 9, "praise": 8}}

    meta_a = save_project("Project Alpha", insights_a, source="a.csv", description="First", base_dir=tmp_path)
    meta_b = save_project("Project Beta", insights_b, source="b.csv", base_dir=tmp_path)

    listed = list_projects(base_dir=tmp_path)
    assert len(listed) == 2
    assert {p["name"] for p in listed} == {"Project Alpha", "Project Beta"}

    loaded = get_project(meta_a["id"], base_dir=tmp_path)
    assert loaded["insights"] == insights_a

    delete_project(meta_b["id"], base_dir=tmp_path)
    assert len(list_projects(base_dir=tmp_path)) == 1


def test_save_project_validation(tmp_path):
    with pytest.raises(ProjectError):
        save_project("Empty", None, base_dir=tmp_path)
    with pytest.raises(ProjectError):
        save_project("   ", {"summary": {}}, base_dir=tmp_path)


def test_projects_endpoints(tmp_path, monkeypatch):
    monkeypatch.setattr("app.projects.PROJECTS_DIR", tmp_path)
    monkeypatch.setitem(main_mod.STATE, "insights", {"summary": {"total": 5, "pain_points": 2, "feature_requests": 2, "praise": 1}})
    monkeypatch.setitem(main_mod.STATE, "source", "demo.csv")
    monkeypatch.setitem(main_mod.STATE, "project_id", None)

    client = TestClient(main_mod.app)

    created = client.post("/api/projects", json={"name": "Q4 Feedback", "description": "Mobile"})
    assert created.status_code == 200
    proj_id = created.json()["id"]

    listed = client.get("/api/projects")
    assert listed.status_code == 200
    assert len(listed.json()["projects"]) == 1
    assert listed.json()["active_project_id"] == proj_id

    # Clear active insights, then reload from saved project
    main_mod.STATE["insights"] = None
    reloaded = client.post(f"/api/projects/{proj_id}/load")
    assert reloaded.status_code == 200
    assert reloaded.json()["summary"]["total"] == 5

    deleted = client.delete(f"/api/projects/{proj_id}")
    assert deleted.status_code == 200
    assert client.get("/api/projects").json()["projects"] == []
