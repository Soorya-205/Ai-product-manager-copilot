"""Tests for the optional PostgreSQL storage (app/store.py).

Most tests need no database. While pytest runs, the storage is switched off
unless RUN_DB_TESTS=1, so running the tests never touches your real data.

To also run the real-database test (it adds one test row and removes it):
    PowerShell:  $env:RUN_DB_TESTS="1"; python -m pytest tests/test_store.py -q
"""

import os

import pandas as pd
import pytest

from app import store


def _frame() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "id": [1, 2],
            "date": pd.to_datetime(["2026-11-01", "2026-11-02"]),
            "source": ["survey", "app_reviews"],
            "text": ["Please add a dark mode", "The app is very slow"],
        }
    )


def test_disabled_without_database_url(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert store.enabled() is False
    assert store.save_dataset("x.csv", _frame()) is False
    assert store.load_latest() is None


def test_off_during_tests_unless_opted_in(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://postgres@localhost:5432/productpilot")
    monkeypatch.delenv("RUN_DB_TESTS", raising=False)
    assert store.enabled() is False  # protects your real database from test data


def test_save_never_raises_when_database_is_down(monkeypatch):
    monkeypatch.setenv("RUN_DB_TESTS", "1")
    monkeypatch.setenv("DATABASE_URL", "postgresql://postgres@localhost:59999/none")
    assert store.enabled() is True
    assert store.save_dataset("x.csv", _frame()) is False
    assert store.load_latest() is None


@pytest.mark.skipif(
    os.getenv("RUN_DB_TESTS") != "1" or not os.getenv("DATABASE_URL"),
    reason="set RUN_DB_TESTS=1 and DATABASE_URL to run the real-database test",
)
def test_round_trip_with_real_database():
    df = _frame()
    try:
        assert store.save_dataset("roundtrip_test.csv", df) is True
        loaded, filename = store.load_latest()
        assert filename == "roundtrip_test.csv"
        assert list(loaded.columns) == list(df.columns)
        assert loaded["date"].dtype == df["date"].dtype
        assert loaded["text"].tolist() == df["text"].tolist()
    finally:  # remove the test row so it never becomes your "latest" dataset
        with store._connect() as conn:
            conn.execute("DELETE FROM datasets WHERE filename = 'roundtrip_test.csv'")
