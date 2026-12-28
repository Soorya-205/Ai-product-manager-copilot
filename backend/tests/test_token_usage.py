"""Chat replies report how many tokens the LLM used."""
import httpx

from app import llm
from app.chat import reply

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
