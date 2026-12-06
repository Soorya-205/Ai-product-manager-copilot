
"""Customer pain-point identification and prioritization."""

from __future__ import annotations

import pandas as pd


def _normalized_scores(values: list[int]) -> list[float]:
    """Normalize values to a 0-100 scale."""
    maximum = max(values, default=0)

    if maximum <= 0:
        return [0.0] * len(values)

    return [(value / maximum) * 100 for value in values]


def summarize_pain_points(
    df: pd.DataFrame,
    top_n: int = 6,
) -> list[dict]:
    """
    Group customer pain points by theme and rank them.

    Priority score:
        50% feedback frequency
        25% source diversity
        25% recency

    Recency is measured against the latest date in the
    uploaded dataset, rather than the current system date.
    """

    required = {"type", "theme", "text"}

    if df.empty or not required.issubset(df.columns):
        return []

    pain = df[df["type"] == "pain_point"].copy()

    if pain.empty:
        return []

    pain = pain.dropna(subset=["theme"])
    pain["theme"] = pain["theme"].astype(str).str.strip()
    pain = pain[pain["theme"] != ""]

    if pain.empty:
        return []

    if "source" not in pain.columns:
        pain["source"] = "Unknown"

    if "id" not in pain.columns:
        pain["id"] = range(len(pain))

    # Use the latest date in the uploaded dataset as the reference.
    recent_cutoff = None

    if "date" in pain.columns:
        dates = pd.to_datetime(
            pain["date"],
            errors="coerce",
            utc=True,
        )

        latest_date = dates.max()

        if pd.notna(latest_date):
            recent_cutoff = latest_date - pd.Timedelta(days=30)
            pain["_parsed_date"] = dates

    grouped = []

    total_pain = len(pain)

    for theme, group in pain.groupby("theme"):
        sources = sorted(
            group["source"]
            .dropna()
            .astype(str)
            .unique()
            .tolist()
        )

        quotes = (
            group["text"]
            .dropna()
            .astype(str)
            .value_counts()
            .index
            .tolist()
        )

        recent_mentions = 0

        if recent_cutoff is not None:
            recent_mentions = int(
                (group["_parsed_date"] >= recent_cutoff).sum()
            )

        share = len(group) / total_pain * 100

        severity = (
            "high" if share >= 25
            else "medium" if share >= 12
            else "low"
        )

        grouped.append({
            "theme": str(theme),
            "mentions": int(len(group)),
            "share_of_pain_points": round(share, 1),
            "sources": sources,
            "source_count": len(sources),
            "recent_mentions": recent_mentions,
            "example_quotes": quotes[:3],
            "evidence_ids": [
                int(i)
                for i in group["id"].head(10)
                if pd.notna(i)
            ],
            "severity": severity,
        })

    # Calculate normalized scores for each prioritization signal.
    frequency_scores = _normalized_scores(
        [item["mentions"] for item in grouped]
    )

    source_scores = _normalized_scores(
        [item["source_count"] for item in grouped]
    )

    recency_scores = _normalized_scores(
        [item["recent_mentions"] for item in grouped]
    )

    for index, item in enumerate(grouped):
        score = (
            frequency_scores[index] * 0.50
            + source_scores[index] * 0.25
            + recency_scores[index] * 0.25
        )

        item["priority_score"] = round(score, 1)

        item["priority_label"] = (
            "high" if score >= 70
            else "medium" if score >= 40
            else "low"
        )

    grouped.sort(
        key=lambda item: (
            item["priority_score"],
            item["mentions"],
        ),
        reverse=True,
    )

    return grouped[:max(0, top_n)]
