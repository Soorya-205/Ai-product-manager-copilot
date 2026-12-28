from fastapi.testclient import TestClient

from app.ingestion import ingest_with_report
from app.main import app


def test_ingest_with_report_tracks_cleaning_stats():
    csv_bytes = (
        "review_text,created_at,channel\n"
        "ok,2026-01-01,app\n"
        "The dashboard loads slowly on large datasets.,2026-01-02,app\n"
        "The dashboard loads slowly on large datasets.,2026-01-02,app\n"
        "Please   add   PDF   export!,bad-date,web\n"
    ).encode("utf-8")

    df, report = ingest_with_report("reviews.csv", csv_bytes)

    assert len(df) == 2
    assert report["raw_rows"] == 4
    assert report["kept_rows"] == 2
    assert report["dropped_short"] == 1
    assert report["dropped_duplicates"] == 1
    assert report["whitespace_normalized"] == 1
    assert report["missing_dates_filled"] == 1
    assert report["column_mapping"] == {
        "review_text": "text",
        "created_at": "date",
        "channel": "source",
    }
    assert len(report["dropped_samples"]) == 2
    assert {s["reason"] for s in report["dropped_samples"]} == {"too_short", "duplicate"}


def test_demo_endpoint_includes_cleaning_report():
    client = TestClient(app)
    res = client.post("/api/demo")
    assert res.status_code == 200
    body = res.json()
    assert "cleaning" in body
    assert body["cleaning"]["raw_rows"] >= body["cleaning"]["kept_rows"] > 0
