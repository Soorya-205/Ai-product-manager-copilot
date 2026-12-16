import json
import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.prd import PRDGenerationError, generate_prd


def test_generate_prd_template_fallback(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    insights = {
        "pain_points": [
            {
                "theme": "Export",
                "mentions": 12,
                "example_quotes": ["Exporting dashboards to PDF takes too long."],
            }
        ],
        "feature_clusters": [
            {"title": "Scheduled PDF exports", "requests": 8, "example_texts": ["Send weekly PDF reports"]}
        ],
    }

    prd = generate_prd(
        feature_idea="Exportable PDF dashboard reports",
        target_users="Product Managers, Analysts",
        context="Must support large workspaces",
        insights=insights,
    )

    assert prd["source"] == "template"
    assert prd["title"] == "Exportable PDF dashboard reports"
    assert "Product Managers" in prd["target_users"]
    assert prd["evidence_used"]
    assert "# PRD: Exportable PDF dashboard reports" in prd["markdown"]
    assert "## Acceptance Criteria" in prd["markdown"]


def test_generate_prd_validation_errors():
    with pytest.raises(PRDGenerationError):
        generate_prd("   ")

    with pytest.raises(PRDGenerationError):
        generate_prd("x" * 2001)


def test_generate_prd_with_mocked_groq(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")

    fake_payload = {
        "title": "PDF Dashboard Export",
        "overview": "Allows users to export dashboards to PDF.",
        "problem_statement": "Users cannot share static snapshots of dashboards.",
        "target_users": ["Product Managers"],
        "goals": ["Enable one-click PDF export"],
        "non_goals": ["PowerPoint export"],
        "user_stories": ["As a PM, I want to export a PDF so that I can share updates."],
        "functional_requirements": ["Add Export to PDF button"],
        "non_functional_requirements": ["Complete export within 5 seconds"],
        "success_metrics": ["30% weekly export adoption"],
        "acceptance_criteria": ["Clicking Export downloads a valid PDF file."],
        "risks_and_mitigations": [
            {"risk": "Large charts clip", "mitigation": "Paginate charts cleanly"}
        ],
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": json.dumps(fake_payload)}}]},
        )

    client = httpx.Client(transport=httpx.MockTransport(handler))
    prd = generate_prd("Export dashboard to PDF", client=client)

    assert prd["source"] == "groq"
    assert prd["title"] == "PDF Dashboard Export"
    assert prd["functional_requirements"] == ["Add Export to PDF button"]
    assert "## Risks & Mitigations" in prd["markdown"]


def test_prd_endpoint(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    client = TestClient(app)

    bad = client.post("/api/prd", json={"feature_idea": "  "})
    assert bad.status_code == 400

    ok = client.post(
        "/api/prd",
        json={
            "feature_idea": "Automated weekly feedback digest",
            "target_users": "Product Managers",
            "use_insights": False,
        },
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["title"] == "Automated weekly feedback digest"
    assert body["source"] == "template"
    assert "markdown" in body
