from pathlib import Path
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from app.ingestion import ingest, IngestionError
from app.nlp.classify import classify
from app.nlp.features import normalize_request
from app.nlp.trends import classify_trends
from app.pipeline import analyze
from app.main import app

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_feedback.csv"


def test_classify_examples():
    assert classify("The dashboard loads slowly when I open a large workspace.") == "pain_point"
    assert classify("Please add export to PDF for reports.") == "feature_request"
    assert classify("I love the new roadmap view, it is clear and helpful.") == "praise"
    assert classify("We have five product managers in the workspace.") == "neutral"


def test_normalize_request():
    assert normalize_request("Please add export to PDF for reports.") == "export to pdf for reports"


def test_ingest_rejects_bad_inputs():
    with pytest.raises(IngestionError):
        ingest("x.exe", b"abc")
    with pytest.raises(IngestionError):
        ingest("x.csv", b"a,b\n1,2\n")  # no text column


def test_ingest_cleans_duplicates():
    df = ingest("x.txt", b"The app is slow today\nThe app is slow today\nok\n")
    assert len(df) == 1


def test_trend_detection():
    weekly = {"weeks": list(range(8)), "series": {"Up": [1, 1, 1, 1, 3, 4, 5, 6], "Down": [6, 5, 4, 3, 1, 1, 0, 0]}}
    status = {m["theme"]: m["status"] for m in classify_trends(weekly)}
    assert status == {"Up": "rising", "Down": "falling"}


@pytest.fixture(scope="module")
def result():
    return analyze(ingest(SAMPLE.name, SAMPLE.read_bytes()))


def test_accuracy_targets(result):
    v = result["validation"]
    assert v["pain_point_detection"]["f1"] >= 0.85
    assert v["theme_accuracy"] >= 0.80
    assert v["feature_grouping"]["adjusted_rand_index"] >= 0.70


def test_sample_trends(result):
    status = {m["theme"]: m["status"] for m in result["trends"]["movers"]}
    assert status.get("Performance") == "rising"
    assert status.get("Onboarding") == "falling"


def test_api_flow():
    c = TestClient(app)
    assert c.get("/api/insights").status_code == 404
    assert c.post("/api/demo").status_code == 200
    assert c.get("/api/insights").json()["summary"]["total"] > 100
    assert c.post("/api/upload", files={"file": ("bad.exe", b"x")}).status_code == 400


def test_pain_point_prioritization():
    from app.nlp.pain_points import summarize_pain_points

    df = pd.DataFrame([
        {
            "id": 1,
            "type": "pain_point",
            "theme": "Performance",
            "text": "The app loads slowly",
            "source": "google_play",
            "date": "2026-11-25",
        },
        {
            "id": 2,
            "type": "pain_point",
            "theme": "Performance",
            "text": "Loading takes too long",
            "source": "google_play",
            "date": "2026-11-26",
        },
        {
            "id": 3,
            "type": "pain_point",
            "theme": "Performance",
            "text": "The dashboard is slow",
            "source": "notion",
            "date": "2026-11-27",
        },
        {
            "id": 4,
            "type": "pain_point",
            "theme": "Navigation",
            "text": "Navigation is confusing",
            "source": "google_play",
            "date": "2026-11-27",
        },
    ])

    results = summarize_pain_points(df)

    assert len(results) == 2

    performance = next(
        item for item in results
        if item["theme"] == "Performance"
    )

    assert performance["mentions"] == 3
    assert performance["source_count"] == 2
    assert performance["recent_mentions"] == 3
    assert 0 <= performance["priority_score"] <= 100
    assert performance["priority_label"] in [
        "high", "medium", "low"
    ]


def test_pain_points_handle_missing_dates():
    from app.nlp.pain_points import summarize_pain_points

    df = pd.DataFrame([
        {
            "id": 1,
            "type": "pain_point",
            "theme": "Reliability",
            "text": "The app crashes",
            "source": "google_play",
        }
    ])

    results = summarize_pain_points(df)

    assert len(results) == 1
    assert results[0]["recent_mentions"] == 0
    assert results[0]["priority_score"] >= 0
