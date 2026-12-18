"""Optional PostgreSQL storage for the last analysed dataset.

Active only when DATABASE_URL is set in backend/.env, for example:
    DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/productpilot

When DATABASE_URL is not set, every function here does nothing and the app
keeps working fully in memory, exactly as before. So teammates do not need
PostgreSQL to run the project.

Design (first version): one table, `datasets`. Each upload adds one row that
holds the filename, the upload time and the cleaned comments as JSON. On
start-up the newest row is loaded and analysed again, so the data is back
after a restart. Later this can be split into proper tables (with a
project_id for workspaces).
"""

from __future__ import annotations

import json
import os
from typing import Optional

import pandas as pd

CREATE_SQL = """
CREATE TABLE IF NOT EXISTS datasets (
    id         SERIAL PRIMARY KEY,
    filename   TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    columns    JSONB       NOT NULL,
    dtypes     JSONB       NOT NULL,
    rows       JSONB       NOT NULL
)
"""


def enabled() -> bool:
    """True when a database address is configured.

    While pytest is running this stays off unless RUN_DB_TESTS=1, so running
    the tests can never write test data into your real database.
    """
    if os.getenv("PYTEST_CURRENT_TEST") and os.getenv("RUN_DB_TESTS") != "1":
        return False
    return bool(os.getenv("DATABASE_URL", "").strip())


def _connect():
    import psycopg  # imported here so the app starts even if it is not installed

    return psycopg.connect(os.environ["DATABASE_URL"].strip(), connect_timeout=5)


def init() -> None:
    """Create the table if it does not exist yet."""
    with _connect() as conn:
        conn.execute(CREATE_SQL)


def save_dataset(filename: str, df: pd.DataFrame) -> bool:
    """Save the cleaned comments. Never raises: returns False if it fails."""
    if not enabled():
        return False
    try:
        payload = df.to_json(orient="records", date_format="iso")
        dtypes = {col: str(dtype) for col, dtype in df.dtypes.items()}
        columns = list(df.columns)  # JSONB does not keep key order, so keep it here
        with _connect() as conn:
            conn.execute(CREATE_SQL)
            conn.execute(
                "INSERT INTO datasets (filename, columns, dtypes, rows) "
                "VALUES (%s, %s::jsonb, %s::jsonb, %s::jsonb)",
                (filename, json.dumps(columns), json.dumps(dtypes), payload),
            )
        return True
    except Exception as e:  # a database problem must never break an upload
        print(f"[store] could not save dataset: {type(e).__name__}: {e}")
        return False


def load_latest() -> Optional[tuple[pd.DataFrame, str]]:
    """Return (comments, filename) of the newest saved dataset, or None."""
    if not enabled():
        return None
    try:
        with _connect() as conn:
            conn.execute(CREATE_SQL)
            row = conn.execute(
                "SELECT filename, columns, dtypes, rows FROM datasets "
                "ORDER BY id DESC LIMIT 1"
            ).fetchone()
    except Exception as e:
        print(f"[store] could not load dataset: {type(e).__name__}: {e}")
        return None

    if row is None:
        return None
    filename, columns, dtypes, rows = row  # psycopg returns JSONB as Python objects
    df = pd.DataFrame(rows)
    df = df[[c for c in columns if c in df.columns]]  # original column order
    for col, dtype in dtypes.items():
        if col not in df.columns:
            continue
        if dtype.startswith("datetime"):
            df[col] = pd.to_datetime(df[col])
        elif dtype in ("int64", "float64", "bool"):
            df[col] = df[col].astype(dtype)
    return df, filename
