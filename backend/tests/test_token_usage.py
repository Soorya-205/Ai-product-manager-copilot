"""Chat replies and session endpoints report how many tokens the LLM used."""
import json
import httpx
from fastapi.testclient import TestClient

from app import llm
from app.chat import reply
from app.main import app
from app.prd import generate_prd
from app.token_usage import get_usage_summary, reset_usage

MATCHES = [{"text": "The app is slow", "mentions": 3, "score": 0.9}]


class FakeResp:
    def __init__(self, data): self._d = data
    def raise_for_status(self): pass
    def json(self): return self._d


def test_usage_is_returned_with_the_answer(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "x")
    data = {"choices": [{"message": {"content": "Slow loading."}}],
            "usage": {"prompt_tokens": 120, "completion_tokens": 30, "total_tokens": 150}}
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResp(data))
    answer, usage = llm.write_answer("why slow?", MATCHES)
    assert answer == "Slow loading."
    assert usage["total_tokens"] == 150 and usage["prompt_tokens"] == 120 and usage["completion_tokens"] == 30


def test_missing_usage_field_gives_zeros(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "x")
    data = {"choices": [{"message": {"content": "ok"}}]}
    monkeypatch.setattr(llm.httpx, "post", lambda *a, **k: FakeResp(data))
    _, usage = llm.write_answer("q", MATCHES)
    assert usage["total_tokens"] == 0


def test_no_key_or_failure_means_no_usage(monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert llm.write_answer("q", MATCHES) == (None, None)
    monkeypatch.setenv("GROQ_API_KEY", "x")
    def boom(*a, **k): raise httpx.ConnectError("down")
    monkeypatch.setattr(llm.httpx, "post", boom)
    assert llm.write_answer("q", MATCHES) == (None, None)


def test_reply_carries_usage(monkeypatch):
    import app.chat as chat
    monkeypatch.setattr(chat, "search", lambda *a, **k: MATCHES)
    monkeypatch.setattr(chat, "write_answer", lambda q, m: ("Answer", {"total_tokens": 9}))
    r = reply("why is the app slow", {"feedback": [], "pain_points": []})
    assert r["usage"] == {"total_tokens": 9}


def test_token_usage_tracking_and_endpoints(monkeypatch):
    reset_usage()
    monkeypatch.setenv("GROQ_API_KEY", "test-key")

    fake_prd = {
        "title": "Export PDF",
        "overview": "Export dashboards to PDF.",
        "problem_statement": "Users cannot export snapshots.",
        "target_users": ["PMs"],
        "goals": ["Enable PDF export"],
        "non_goals": ["PPTX export"],
        "user_stories": ["As a PM, I want PDF export."],
        "functional_requirements": ["Add export button"],
        "non_functional_requirements": ["<5s export"],
        "success_metrics": ["25% adoption"],
        "acceptance_criteria": ["Downloads PDF"],
        "risks_and_mitigations": [{"risk": "Timeout", "mitigation": "Async job"}],
    }

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": json.dumps(fake_prd)}}],
                "usage": {
                    "prompt_tokens": 120,
                    "completion_tokens": 80,
                    "total_tokens": 200,
                },
            },
        )

    client_http = httpx.Client(transport=httpx.MockTransport(handler))
    generate_prd("Export dashboard to PDF", client=client_http)

    summary = get_usage_summary()
    assert summary["total_tokens"] == 200
    assert summary["prompt_tokens"] == 120
    assert summary["completion_tokens"] == 80
    assert summary["llm_calls"] == 1
    assert summary["by_feature"]["prd"]["total_tokens"] == 200

    api_client = TestClient(app)
    res = api_client.get("/api/token-usage")
    assert res.status_code == 200
    assert res.json()["total_tokens"] == 200

    reset_res = api_client.post("/api/token-usage/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["total_tokens"] == 0
