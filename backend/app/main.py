"""FastAPI backend - Milestone 2 and Milestone 3 endpoints."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import store
from .ingestion import IngestionError, ingest_with_report
from .pipeline import analyze
from pydantic import BaseModel
from .chat import reply
from .acceptance_criteria import (
    generate_acceptance_criteria,
    AcceptanceCriteriaError,
)
from .prd import generate_prd, PRDGenerationError
from .projects import (
    ProjectError,
    delete_project,
    get_project,
    list_projects,
    save_project,
)
from .token_usage import get_usage_summary, reset_usage

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
SAMPLE = DATA_DIR / "sample_feedback.csv"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """On start-up, bring back the last saved dataset (if a database is set)."""
    if store.enabled():
        try:
            store.init()
            latest = store.load_latest()
            if latest is not None:
                df, filename = latest
                STATE["insights"], STATE["source"] = analyze(df), filename
                print(f"[store] restored '{filename}' ({len(df)} rows) from PostgreSQL")
        except Exception as e:  # never stop the app from starting
            print(f"[store] start-up restore skipped: {type(e).__name__}: {e}")
    yield


app = FastAPI(
    title="AI Product Manager Copilot",
    version="0.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

STATE: dict = {"insights": None, "source": None, "project_id": None}


def _run(filename: str, content: bytes) -> dict:
    try:
        df, cleaning_report = ingest_with_report(filename, content)
    except IngestionError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read file: {e}",
        )

    try:
        insights_data = analyze(df)
        insights_data["cleaning"] = cleaning_report
        STATE["insights"], STATE["source"], STATE["project_id"] = insights_data, filename, None
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Analysis failed: {type(e).__name__}: {e}",
        )

    store.save_dataset(filename, df)  # no-op unless DATABASE_URL is set
    return STATE["insights"]


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "has_data": STATE["insights"] is not None,
        "source": STATE["source"],
        "persistent": store.enabled(),
        "active_project_id": STATE["project_id"],
    }


@app.post("/api/demo")
def load_demo():
    """Load the bundled labelled sample dataset."""
    return _run(SAMPLE.name, SAMPLE.read_bytes())


@app.post("/api/upload")
async def upload(file: UploadFile = File(...)):
    return _run(file.filename or "upload.csv", await file.read())


def _need_data() -> dict:
    if STATE["insights"] is None:
        raise HTTPException(
            status_code=404,
            detail="No feedback analysed yet. Upload a file or load demo data.",
        )
    return STATE["insights"]


@app.get("/api/insights")
def insights():
    return _need_data()


@app.get("/api/validation")
def validation():
    v = _need_data()["validation"]

    if v is None:
        raise HTTPException(
            status_code=404,
            detail="Uploaded data has no label_type column, so accuracy cannot be measured.",
        )

    return v


class Question(BaseModel):
    question: str


@app.post("/api/chat")
def chat(q: Question):
    return reply(q.question, _need_data())


@app.post("/api/acceptance-criteria")
def create_acceptance_criteria(payload: dict):
    """Generate testable acceptance criteria for a user story."""

    user_story = payload.get("user_story", "")
    context = payload.get("context", "")
    use_insights = bool(payload.get("use_insights", True))
    insights_data = STATE["insights"] if use_insights else None

    try:
        criteria = generate_acceptance_criteria(
            user_story,
            context=context,
            insights=insights_data,
        )

        return {
            "user_story": user_story,
            "acceptance_criteria": criteria,
        }

    except AcceptanceCriteriaError as e:
        raise HTTPException(status_code=400, detail=str(e))


class PRDRequest(BaseModel):
    feature_idea: str
    target_users: str = ""
    context: str = ""
    use_insights: bool = True


@app.post("/api/prd")
def create_prd(payload: PRDRequest):
    """Generate a structured Product Requirements Document (PRD)."""
    insights_data = STATE["insights"] if payload.use_insights else None
    try:
        return generate_prd(
            feature_idea=payload.feature_idea,
            target_users=payload.target_users,
            context=payload.context,
            insights=insights_data,
        )
    except PRDGenerationError as e:
        raise HTTPException(status_code=400, detail=str(e))


class ProjectCreate(BaseModel):
    name: str
    description: str = ""


@app.get("/api/projects")
def get_projects():
    """List all saved dataset projects."""
    return {
        "projects": list_projects(),
        "active_project_id": STATE["project_id"],
    }


@app.post("/api/projects")
def create_project(payload: ProjectCreate):
    """Save the currently loaded feedback dataset as a named project."""
    try:
        project = save_project(
            name=payload.name,
            insights=STATE["insights"],
            source=STATE["source"],
            description=payload.description,
        )
        STATE["project_id"] = project["id"]
        return project
    except ProjectError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/projects/{project_id}/load")
def load_saved_project(project_id: str):
    """Load a saved project into active dashboard state."""
    try:
        record = get_project(project_id)
        STATE["insights"] = record["insights"]
        STATE["source"] = record.get("source")
        STATE["project_id"] = record["id"]
        return record["insights"]
    except ProjectError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/token-usage")
def token_usage():
    """Return accumulated LLM token usage for the current session."""
    return get_usage_summary()


@app.post("/api/token-usage/reset")
def reset_token_usage():
    """Reset accumulated LLM token usage counters."""
    return reset_usage()


@app.delete("/api/projects/{project_id}")
def remove_project(project_id: str):
    """Delete a saved project."""
    try:
        delete_project(project_id)
        if STATE["project_id"] == project_id:
            STATE["project_id"] = None
        return {"deleted": project_id}
    except ProjectError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/token-usage")
def token_usage():
    """Return accumulated LLM token usage for the current session."""
    return get_usage_summary()


@app.post("/api/token-usage/reset")
def reset_token_usage():
    """Reset accumulated LLM token usage counters."""
    return reset_usage()