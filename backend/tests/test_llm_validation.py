"""LLM validation of chat answers."""
import numpy as np
import pytest

from app.llm_validation import check_answer, check_numbers
from app.nlp import embeddings

# Fake "meaning" embedder: words from the same idea share one dimension, like a real model would.
CONCEPTS = [("slow", "sluggish", "freez", "hang", "perform", "degrad", "import", "large", "big", "load"),
            ("crash", "error", "fail"), ("price", "pricing", "expens", "cost"),
            ("payment", "blockchain", "voice", "watch")]


def fake_embed(texts):
    out = []
    for t in texts:
        low = t.lower()
        v = np.array([sum(w in low for w in c) for c in CONCEPTS] + [0.01], dtype=float)
        out.append(v / np.linalg.norm(v))
    return np.array(out)


@pytest.fixture(autouse=True)
def meaning_embedder():
    embeddings.set_embedder(fake_embed)
    yield
    embeddings.set_embedder(None)


MATCHES = [
    {"text": "Performance has degraded, everything feels slow lately.", "mentions": 7, "score": 0.8},
    {"text": "The app is very slow and sometimes freezes when I import a big file.", "mentions": 6, "score": 0.7},
]
Q = "Why is the app slow?"


def test_good_answer_is_verified():
    a = "Users say the app feels slow and freezes when importing big files, with 13 mentions in total."
    r = check_answer(a, MATCHES, Q)
    assert r["status"] == "verified" and r["warnings"] == []


def test_invented_number_is_flagged():
    r = check_answer("The app is slow and freezes on big files, reported 50 times.", MATCHES, Q)
    assert r["status"] == "warning"
    assert any("50" in w for w in r["warnings"])


def test_number_from_source_text_is_allowed():
    m = [{"text": "Crashes whenever I upload a CSV with more than 5000 rows.", "mentions": 4, "score": 0.9}]
    assert check_numbers("Uploads with over 5000 rows crash (4 mentions).", m)["passed"]


def test_paraphrase_is_not_flagged():
    a = "Users find the app sluggish, especially when loading large files, which makes it hang."
    assert check_answer(a, MATCHES, Q)["status"] == "verified"


def test_answer_not_based_on_sources_is_flagged():
    r = check_answer("Customers want blockchain payments and a voice assistant on smartwatches.", MATCHES, Q)
    assert r["status"] == "warning"
    assert any("meaning" in w for w in r["warnings"])


def test_grounding_is_skipped_without_real_embeddings(monkeypatch):
    embeddings.set_embedder(None)
    monkeypatch.setenv("EMBEDDINGS", "tfidf")
    r = check_answer("Totally unrelated blockchain talk about voice watches.", MATCHES, Q)
    g = [c for c in r["checks"] if c["name"] == "grounding"][0]
    assert g["passed"] and g.get("skipped")


def test_too_many_sentences_is_flagged():
    a = "The app is slow. It freezes on big files. Users are upset. Performance degraded. Please fix it."
    r = check_answer(a, MATCHES, Q)
    assert any("sentences" in w for w in r["warnings"])


def test_honest_refusal_passes():
    r = check_answer("I don't have enough information to answer that.", MATCHES, Q)
    assert r["status"] == "verified"
    assert r["checks"][0]["name"] == "refusal"


def test_result_shape():
    r = check_answer("The app is slow.", MATCHES, Q)
    assert set(r) == {"status", "checks", "warnings"}
    assert all({"name", "passed", "detail"} <= set(c) for c in r["checks"])


# ---- connected to the chat reply ----
import app.chat as chat

SRC = [{"text": "Performance has degraded, everything feels slow lately.", "mentions": 7, "score": 0.8},
       {"text": "The app is very slow and sometimes freezes when I import a big file.", "mentions": 6, "score": 0.7}]


def _reply_with(monkeypatch, answer):
    monkeypatch.setattr(chat, "search", lambda *a, **k: SRC)
    monkeypatch.setattr(chat, "write_answer", lambda q, m: (answer, {"total_tokens": 9}))
    return chat.reply("why is the app slow", {"feedback": []})


def test_reply_includes_verified_validation(monkeypatch):
    r = _reply_with(monkeypatch, "The app is slow and freezes on big files (13 mentions).")
    assert r["validation"]["status"] == "verified"


def test_reply_flags_invented_number(monkeypatch):
    r = _reply_with(monkeypatch, "The app is slow, mentioned 99 times.")
    assert r["validation"]["status"] == "warning"


def test_fallback_without_llm_has_no_validation(monkeypatch):
    monkeypatch.setattr(chat, "search", lambda *a, **k: SRC)
    monkeypatch.setattr(chat, "write_answer", lambda q, m: (None, None))
    r = chat.reply("why is the app slow", {"feedback": []})
    assert "validation" not in r and r["sources"] == SRC


def test_validator_crash_never_breaks_chat(monkeypatch):
    def boom(*a, **k): raise RuntimeError("x")
    monkeypatch.setattr(chat, "check_answer", boom)
    r = _reply_with(monkeypatch, "The app is slow.")
    assert r["answer"] == "The app is slow." and r["validation"] is None


def test_top_question_is_marked_computed():
    from app.ingestion import ingest
    from app.pipeline import analyze
    df = ingest(chat.SAMPLE.name, chat.SAMPLE.read_bytes())
    r = chat.reply("What are users complaining about most?", analyze(df))
    assert r["validation"]["status"] == "computed"
