"""Chat assistant, step 1: find the feedback that matches a question."""
from __future__ import annotations
import sys
from pathlib import Path
import pandas as pd
from .ingestion import ingest
from .nlp import embeddings
import re
from .pipeline import analyze

SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_feedback.csv"
MIN_SCORE = {"tfidf": 0.1, "st": 0.35}   # below this, a comment is not a real match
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
def answer_top(question: str, insights: dict) -> list[str] | None:
    """Answer 'most / top' questions from the existing analysis. None means: not that kind of question."""
    q = question.lower()
    if not re.search(r"\b(most|top|biggest|main|common)\b", q):
        return None
    if re.search(r"\b(feature|features|request|requests|requested)\b", q):
        return [f"{c['requests']} requests: {c['title']}" for c in insights["feature_clusters"][:3]]
    if re.search(r"\b(complain\w*|problems?|issues?|pain|bugs?|frustrat\w*)\b", q):
        lines = []
        for t in insights["themes"][:3]:            # already sorted, biggest first
            example = next(f["text"] for f in insights["feedback"]
                           if f["type"] == "pain_point" and f["theme"] == t["theme"])
            lines.append(f"{t['theme']}: {t['mentions']} mentions, e.g. \"{example}\"")
        return lines
    return None

def reply(question: str, insights: dict) -> dict:
    """What the website receives: a short answer plus the comments behind it."""
    top = answer_top(question, insights)
    if top is not None:
        return {"answer": "\n".join(top) or "Nothing found in the analysis.", "sources": []}
    matches = search(question, pd.DataFrame(insights["feedback"]))
    if not matches:
        return {"answer": "I don't have enough information to answer that.", "sources": []}
    return {"answer": "These comments match your question:", "sources": matches}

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