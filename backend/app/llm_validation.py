"""LLM validation: check a chat answer against the comments it was written from.

The LLM can sound sure and still be wrong (an invented number, a claim nobody made).
These checks are plain code (no extra LLM call, so no extra tokens) and give the PM a
verdict they can see next to the answer.

    check_answer(answer, matches, question) -> {"status", "checks", "warnings"}

status: "verified"  all checks passed
        "warning"   at least one check failed (the PM should look at the sources)
"""
from __future__ import annotations
import os
import re

from .nlp import embeddings

MAX_SENTENCES = 3          # the chat prompt asks for "at most three short sentences"
GROUNDED_MIN = float(os.getenv("GROUNDING_MIN", "0.35"))   # average best-match similarity needed (tune on real data)
NO_INFO = re.compile(r"(don'?t|do not|doesn'?t|does not) (have|contain|provide)|not enough information|"
                     r"no (relevant )?(information|comments)", re.I)


def _words(text: str) -> list[str]:
    return re.findall(r"[a-z]+", text.lower())


def _numbers(text: str) -> list[int]:
    return [int(n.replace(",", "")) for n in re.findall(r"\d[\d,]*", text)]


def _sentences(text: str) -> list[str]:
    return [s for s in re.split(r"(?<=[.!?])\s+|\n+", text.strip()) if s.strip()]


def check_numbers(answer: str, matches: list[dict]) -> dict:
    """Every number in the answer must come from the sources (a mention count, a total, or text)."""
    allowed: set[int] = {len(matches)}
    counts = [int(m.get("mentions", 0)) for m in matches]
    allowed.update(counts)
    allowed.add(sum(counts))                                   # "13 mentions" = 7 + 6
    for m in matches:
        allowed.update(_numbers(m.get("text", "")))
    bad = sorted({n for n in _numbers(answer) if n not in allowed})
    if bad:
        return {"name": "numbers", "passed": False,
                "detail": f"The answer says {', '.join(map(str, bad))}, which is not in the source comments."}
    return {"name": "numbers", "passed": True, "detail": "Every number in the answer appears in the sources."}


def check_grounding(answer: str, matches: list[dict], question: str = "") -> dict:
    """Is each sentence of the answer close in meaning to at least one source comment?

    Needs real sentence embeddings (EMBEDDINGS=st) to tell a paraphrase ("sluggish") from an
    invention. With word-based vectors the check is skipped rather than guessed.
    """
    if embeddings.backend() not in ("st", "custom"):
        return {"name": "grounding", "passed": True, "skipped": True,
                "detail": "Not checked: set EMBEDDINGS=st to compare meaning against the sources."}
    sents = [s for s in _sentences(answer) if len(_words(s)) >= 3]
    if not sents or not matches:
        return {"name": "grounding", "passed": True, "detail": "Nothing to check."}
    texts = [m["text"] for m in matches]
    vecs = embeddings.embed(sents + texts)
    sim = vecs[:len(sents)] @ vecs[len(sents):].T                 # sentence x comment similarity
    best = sim.max(axis=1)                                         # closest comment for each sentence
    score = float(best.mean())
    ok = score >= GROUNDED_MIN
    return {"name": "grounding", "passed": ok, "score": round(score, 2),
            "detail": (f"The answer's meaning matches the source comments (similarity {score:.2f})."
                       if ok else f"The answer is not close in meaning to the source comments (similarity {score:.2f}); "
                                  "it may go beyond them.")}


def check_length(answer: str) -> dict:
    n = len(_sentences(answer))
    ok = n <= MAX_SENTENCES
    return {"name": "length", "passed": ok,
            "detail": f"{n} sentence(s)." if ok else f"{n} sentences; the rule is at most {MAX_SENTENCES}."}


def check_answer(answer: str, matches: list[dict], question: str = "") -> dict:
    """Run all checks on an LLM-written chat answer."""
    if NO_INFO.search(answer):                      # an honest "I don't know" needs no fact-check
        checks = [{"name": "refusal", "passed": True, "detail": "The assistant said it lacks enough information."}]
    else:
        checks = [check_numbers(answer, matches), check_grounding(answer, matches, question), check_length(answer)]
    warnings = [c["detail"] for c in checks if not c["passed"]]
    return {"status": "warning" if warnings else "verified", "checks": checks, "warnings": warnings}
