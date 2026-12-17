import json
import httpx
import pytest
from fastapi.testclient import TestClient

from app.acceptance_criteria import AcceptanceCriteriaError, generate_acceptance_criteria
from app.main import app


def test_acceptance_criteria_fallback_without_key(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    criteria = generate_acceptance_criteria("As a user, I want to export reports as PDF.")
    assert len(criteria) == 5
    categories = {item["category"] for item in criteria}
    assert categories == {"functional", "validation", "error_handling"}
    assert all(item["completed"] is False for item in criteria)


def test_acceptance_criteria_validation():
    with pytest.raises(AcceptanceCriteriaError):
        generate_acceptance_criteria("   ")
    with pytest.raises(AcceptanceCriteriaError):
        generate_acceptance_criteria("x" * 2001)


def test_acceptance_criteria_with_mocked_groq(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    payload = {
        "criteria": [
            {"criterion": "User can download PDF report.", "category": "functional"},
            {"criterion": "Empty workspace shows validation message.", "category": "validation"},
            {"criterion": "Timeout displays retry prompt.", "category": "error_handling"},
        ]
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": json.dumps(payload)}}]},
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    criteria = generate_acceptance_criteria("Export dashboard as PDF", client=client)
    assert len(criteria) == 3
    assert criteria[0]["id"] == 1
    assert criteria[0]["criterion"] == "User can download PDF report."


def test_acceptance_criteria_endpoint(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    client = TestClient(app)

    bad = client.post("/api/acceptance-criteria", json={"user_story": ""})
    assert bad.status_code == 400

    ok = client.post(
        "/api/acceptance-criteria",
        json={"user_story": "As a PM, I want to filter feedback by date."},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert len(body["acceptance_criteria"]) == 5


def test_acceptance_criteria_with_context_and_insights(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    insights = {
        "pain_points": [
            {"theme": "Export", "example_quotes": ["PDF export times out for large workspaces."]}
        ]
    }
    criteria = generate_acceptance_criteria(
        "As a user, I want to export reports as PDF.",
        context="Max file size 10MB",
        insights=insights,
    )
    assert len(criteria) == 7
    assert any("Max file size 10MB" in item["criterion"] for item in criteria)
    assert any("Export:" in item["criterion"] for item in criteria)
