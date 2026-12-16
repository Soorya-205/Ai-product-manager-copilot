
"""FastAPI backend - Milestone 2 and Milestone 3 endpoints."""

from __future__ import annotations

<<<<<<< HEAD
from pathlib import Path

from dotenv import load_dotenv

# Load environment variables from backend/.env
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

=======
import os
from pathlib import Path

>>>>>>> origin/feature/prd-generation
import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
<<<<<<< HEAD
from pydantic import BaseModel

from .ingestion import IngestionError, ingest
from .pipeline import analyze
from .chat import reply

=======

# Load environment variables from backend/.env
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

from .ingestion import IngestionError, ingest
from .pipeline import analyze
>>>>>>> origin/feature/prd-generation
from .acceptance_criteria import (
    generate_acceptance_criteria,
    AcceptanceCriteriaError,
)
<<<<<<< HEAD

from .prd_generator import (
    generate_prd,
    PRDGenerationError,
)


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

    try:
        criteria = generate_acceptance_criteria(user_story)

        return {
            "user_story": user_story,
            "acceptance_criteria": criteria,
        }

    except AcceptanceCriteriaError as e:
        raise HTTPException(status_code=400, detail=str(e))


# --------------------------------------------------
# PRD GENERATION - MILESTONE 3
# --------------------------------------------------

class PRDRequest(BaseModel):
    product_name: str
    problem_statement: str
    target_users: str
    goals: str
    key_features: str
    constraints: str = ""


@app.post("/api/generate-prd")
def create_prd(payload: PRDRequest):
    """Generate a Product Requirements Document using Groq."""

    try:
        prd = generate_prd(
            product_name=payload.product_name,
            problem_statement=payload.problem_statement,
            target_users=payload.target_users,
            goals=payload.goals,
            key_features=payload.key_features,
            constraints=payload.constraints,
        )

        return {
            "message": "PRD generated successfully.",
            "prd": prd,
        }

    except PRDGenerationError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e),
        )
=======
>>>>>>> origin/feature/prd-generation
