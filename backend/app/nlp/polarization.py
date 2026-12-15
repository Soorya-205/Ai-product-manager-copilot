"""Feature polarization analysis: detect themes that divide users between praise and pain."""
from __future__ import annotations

import pandas as pd

_IGNORED_THEMES = {"", "-", "other", "general praise"}


def _polarization_level(score: float) -> str:
    if score >= 60.0:
        return "high"
    if score >= 30.0:
        return "medium"
    return "low"


def _top_quotes(series: pd.Series, limit: int = 2) -> list[str]:
    if series.empty:
        return []
    return series.dropna().astype(str).value_counts().index.tolist()[:limit]


def _safe_ids(series: pd.Series, limit: int = 10) -> list[int]:
    out: list[int] = []
    for idx, val in enumerate(series.head(limit)):
        try:
            out.append(int(val))
        except (TypeError, ValueError):
            out.append(idx + 1)
    return out


def summarize_polarization(
    df: pd.DataFrame,
    min_mentions: int = 2,
    top_n: int = 8,
) -> list[dict]:
    """Measure how split each feature/theme is between positive and negative feedback.

    Polarization score (0-100):
        2 * min(positive, negative) / (positive + negative) * 100
        100 = evenly split (50% positive / 50% negative), 0 = completely one-sided.
    """
    required = {"theme", "text"}
    if df.empty or not required.issubset(df.columns):
        return []

    work = df.dropna(subset=["theme"]).copy()
    work["theme"] = work["theme"].astype(str).str.strip()
    work = work[~work["theme"].str.lower().isin(_IGNORED_THEMES)]
    if work.empty:
        return []

    fb_type = work["type"].astype(str) if "type" in work.columns else pd.Series("", index=work.index)
    sent = work["sentiment"].astype(str) if "sentiment" in work.columns else pd.Series("", index=work.index)

    is_pos = (fb_type == "praise") | ((fb_type != "pain_point") & (sent == "positive"))
    is_neg = (fb_type == "pain_point") | ((fb_type != "praise") & (sent == "negative"))
    work["_polarity"] = None
    work.loc[is_pos, "_polarity"] = "positive"
    work.loc[is_neg, "_polarity"] = "negative"
    work = work[work["_polarity"].notna()]
    if work.empty:
        return []

    if "source" not in work.columns:
        work["source"] = "Unknown"
    if "id" not in work.columns:
        work["id"] = range(len(work))

    results = []
    for theme, group in work.groupby("theme"):
        pos_rows = group[group["_polarity"] == "positive"]
        neg_rows = group[group["_polarity"] == "negative"]
        pos_count = int(len(pos_rows))
        neg_count = int(len(neg_rows))
        total = pos_count + neg_count
        if total < min_mentions:
            continue

        score = round((2 * min(pos_count, neg_count) / total) * 100, 1)
        pos_pct = round((pos_count / total) * 100, 1)
        neg_pct = round((neg_count / total) * 100, 1)
        sources = sorted(group["source"].dropna().astype(str).unique().tolist())

        results.append({
            "theme": theme,
            "positive_count": pos_count,
            "negative_count": neg_count,
            "total_mentions": total,
            "positive_pct": pos_pct,
            "negative_pct": neg_pct,
            "polarization_score": score,
            "polarization_level": _polarization_level(score),
            "sources": sources,
            "positive_examples": _top_quotes(pos_rows["text"], limit=2),
            "negative_examples": _top_quotes(neg_rows["text"], limit=2),
            "evidence_ids": _safe_ids(group["id"], limit=10),
        })

    results.sort(key=lambda d: (d["polarization_score"], d["total_mentions"]), reverse=True)
    return results[:top_n]
