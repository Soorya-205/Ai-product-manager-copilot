"""Chat assistant, step 1: find the feedback that matches a question."""
from __future__ import annotations
import re
import sys
from pathlib import Path
import pandas as pd
from .ingestion import ingest
from .llm import write_answer
from .llm_validation import check_answer
from .nlp import embeddings
from .pipeline import analyze

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_feedback.csv"
MIN_SCORE = {"tfidf": 0.1, "st": 0.38}   # below this, a comment is not a real match
# words common in questions about feedback that say nothing about the topic
QUESTION_WORDS = {"app", "users", "user", "customers", "customer", "people", "say", "saying", "complaining"}


def search(question: str, df: pd.DataFrame, top_k: int = 5) -> list[dict]:
    """Return up to top_k different comments, closest to the question first."""
    counts = df["text"].value_counts()            # how often each exact comment appears
    texts = counts.index.tolist()
    vectors = embeddings.embed([question] + texts, stop_words=QUESTION_WORDS)
    scores = vectors[1:] @ vectors[0]             # similarity of each comment to the question
    cutoff = MIN_SCORE.get(embeddings.backend(), 0.1)

    results = []
    for i in scores.argsort()[::-1][:top_k]:
        if scores[i] >= cutoff:
            results.append({"text": texts[i], "mentions": int(counts.iloc[i]),
                            "score": round(float(scores[i]), 2)})
    return results


def _example(insights: dict, kind: str, theme: str) -> str:
    """A short comment for this theme: the first one of readable length, cut at about 100 characters."""
    texts = [" ".join(f["text"].split()) for f in insights["feedback"] if f["type"] == kind and f["theme"] == theme]
    if not texts:
        return ""
    text = next((t for t in texts if 30 <= len(t) <= 100), texts[0])
    return text if len(text) <= 100 else text[:100].rsplit(" ", 1)[0] + "..."


def answer_top(question: str, insights: dict) -> list[str] | None:
    """Answer 'most / top' questions from the existing analysis. None means: not that kind of question."""
    q = question.lower()
    if not re.search(r"\b(most|top|biggest|main|common)\b", q):
        return None
    if re.search(r"\b(feature|features|request|requests|requested)\b", q):
        return [f"{c['requests']} requests: {c['title']}" for c in insights["feature_clusters"][:3]]
    if re.search(r"\b(like|likes|love|loved|praise|positive|enjoy|enjoyed|happy|good)\b", q):
        counts: dict[str, int] = {}
        for f in insights["feedback"]:
            if f["type"] == "praise":
                counts[f["theme"]] = counts.get(f["theme"], 0) + 1
        ranked = sorted(counts.items(), key=lambda kv: -kv[1])[:3]
        return [f"{t}: {n} mentions, e.g. \"{_example(insights, 'praise', t)}\"" for t, n in ranked]
    if re.search(r"\b(complain\w*|problems?|issues?|pain|bugs?|frustrat\w*)\b", q):
        named = [t for t in insights["themes"] if not t["theme"].startswith("Emerging")]
        lines = [f"{t['theme']}: {t['mentions']} mentions, e.g. \"{_example(insights, 'pain_point', t['theme'])}\""
                 for t in named[:3]]
        other = sum(t["mentions"] for t in insights["themes"] if t["theme"].startswith("Emerging"))
        if other:
            lines.append(f"Also: {other} mentions don't fit a named theme.")
        return lines
    return None


THANKS = re.compile(r"^\s*(thanks?|thank you)\b", re.I)
GREETING = re.compile(r"^\s*(hi|hello|hey|good (morning|afternoon|evening))\b", re.I)
HELP = re.compile(r"\b(help|what can you do|what can i ask)\b", re.I)
HELP_TEXT = ("I answer questions about your customer feedback. Try: "
             "\"What are users complaining about most?\", \"Which features are requested most?\", "
             "\"What do users like most?\" or \"Why is the app slow?\"")


# "Most / top" answers are counted straight from the analysis, so there is nothing for the LLM to get wrong.
COMPUTED = {"status": "computed", "warnings": [],
            "checks": [{"name": "computed", "passed": True,
                        "detail": "Counted directly from the analysis, not written by the AI."}]}


def _validate(answer: str, matches: list[dict], question: str) -> dict | None:
    """Check the AI's answer against its sources. A failure here must never break the chat."""
    try:
        return check_answer(answer, matches, question)
    except Exception as e:      # noqa: BLE001
        print(f"Answer validation failed: {e}")
        return None


def _report(question: str, usage: dict | None, validation: dict | None) -> None:
    """Print tokens and validation in the backend terminal (they are not shown on the website)."""
    global _total_tokens, _ai_calls
    lines = ["", f"--- AI answer: {question!r}"]
    if usage:
        _ai_calls += 1
        _total_tokens += usage.get("total_tokens", 0)
        lines.append(f"Tokens: {usage.get('total_tokens', 0)} ({usage.get('prompt_tokens', 0)} in + "
                     f"{usage.get('completion_tokens', 0)} out), model {usage.get('model', 'unknown')}")
        lines.append(f"Since the server started: {_total_tokens} tokens, {_ai_calls} AI call(s)")
    if validation:
        lines.append(f"LLM validation: {validation['status'].upper()}")
        for c in validation["checks"]:
            mark = "SKIP" if c.get("skipped") else "PASS" if c["passed"] else "FAIL"
            lines.append(f"  [{mark}] {c['name']}: {c['detail']}")
    print("\n".join(lines), flush=True)


_total_tokens = 0
_ai_calls = 0


def reply(question: str, insights: dict) -> dict:
    """What the website receives: a short answer plus the comments behind it."""
    if not question.strip():
        return {"answer": "Please type a question.", "sources": []}
    if THANKS.match(question):
        return {"answer": "You're welcome! Ask me anything else about your feedback.", "sources": []}
    if GREETING.match(question):
        return {"answer": "Hi! " + HELP_TEXT, "sources": []}
    if HELP.search(question):
        return {"answer": HELP_TEXT, "sources": []}
    top = answer_top(question, insights)
    if top is not None:
        return {"answer": "\n".join(top) or "Nothing found in the analysis.", "sources": [], "validation": COMPUTED}
    matches = search(question, pd.DataFrame(insights["feedback"]))
    if not matches:
        return {"answer": "I don't have enough information to answer that.", "sources": []}
    answer, usage = write_answer(question, matches)
    if not answer:      # no key or the call failed: only the matching comments are shown
        return {"answer": "These comments match your question:", "sources": matches, "usage": usage}
    validation = _validate(answer, matches, question)
    try:
        _report(question, usage, validation)
    except Exception as e:      # noqa: BLE001  printing must never break the chat
        print(f"Could not print the answer report: {e}")
    return {"answer": answer, "sources": matches, "usage": usage, "validation": validation}


if __name__ == "__main__":
    question = " ".join(sys.argv[1:]) or "Why is the app slow?"
    df = ingest(SAMPLE.name, SAMPLE.read_bytes())
    print(f"Question: {question}\n")
    top = answer_top(question, analyze(df))
    if top is not None:
        print("\n".join(top) or "Nothing found in the analysis.")
    else:
        matches = search(question, df)
        if not matches:
            print("No matching feedback found.")
        for m in matches:
            print(f"{m['score']:.2f}  (x{m['mentions']})  {m['text']}")