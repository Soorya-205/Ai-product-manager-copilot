
"""FastAPI backend - Milestone 2 and Milestone 3 endpoints."""

from __future__ import annotations

import os
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

# Load environment variables from backend/.env
ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_FILE, override=True)

from .ingestion import IngestionError, ingest
from .pipeline import analyze
from .acceptance_criteria import (
    generate_acceptance_criteria,
    AcceptanceCriteriaError,
)
