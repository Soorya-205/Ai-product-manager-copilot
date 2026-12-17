"""FastAPI backend - Milestone 2 and Milestone 3 endpoints."""

from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .ingestion import IngestionError, ingest
from .pipeline import analyze
from pydantic import BaseModel
from .chat import reply
from .acceptance_criteria import (
    generate_acceptance_criteria,
    AcceptanceCriteriaError,
)
from .prd import generate_prd, PRDGenerationError

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
SAMPLE = DATA_DIR / "sample_feedback.csv"

app = FastAPI(
    title="AI Product Manager Copilot",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

STATE: dict = {"insights": None, "source": None}


def _run(filename: str, content: bytes) -> dict:
    try:
        df = ingest(filename, content)
    except IngestionError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read file: {e}",
        )

    try:
        STATE["insights"], STATE["source"] = analyze(df), filename
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Analysis failed: {type(e).__name__}: {e}",
        )

    return STATE["insights"]


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "has_data": STATE["insights"] is not None,
        "source": STATE["source"],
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