"""Chat assistant, step 1: find the feedback that matches a question."""
from __future__ import annotations
import sys
from pathlib import Path
import pandas as pd
from .ingestion import ingest
from .nlp import embeddings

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


if __name__ == "__main__":
    question = " ".join(sys.argv[1:]) or "Why is the app slow?"
    matches = search(question, ingest(SAMPLE.name, SAMPLE.read_bytes()))
    print(f"Question: {question}\n")
    if not matches:
        print("No matching feedback found.")
    for m in matches:
        print(f"{m['score']:.2f}  (x{m['mentions']})  {m['text']}")