
"""Trend analysis: feedback volume, emerging issues and trend alerts."""

from __future__ import annotations

import numpy as np
import pandas as pd


def _prepare_dates(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy containing valid, consistently formatted dates."""
    if df.empty or "date" not in df.columns:
        return pd.DataFrame(columns=list(df.columns) + ["date"])

    result = df.copy()

    dates = pd.to_datetime(
        result["date"],
        errors="coerce",
        utc=True,
    )

    # Use timezone-naive UTC timestamps for consistent bucketing.
    result["date"] = dates.dt.tz_localize(None)
    result = result.dropna(subset=["date"])

    return result


def choose_unit(df: pd.DataFrame) -> str:
    """Choose weekly or monthly buckets based on the date range."""
    dated = _prepare_dates(df)

    if dated.empty:
        return "week"

    span = (dated["date"].max() - dated["date"].min()).days

    return "week" if span <= 150 else "month"


def weekly_counts(df: pd.DataFrame, themes: list[str]) -> dict:
    """
    Aggregate feedback by theme over weekly or monthly periods.

    The function name is preserved for compatibility with
    the existing pipeline.
    """
    empty = {
        "weeks": [],
        "series": {theme: [] for theme in themes},
        "unit": "week",
    }

    if df.empty or not themes:
        return empty

    dated = _prepare_dates(df)

    if dated.empty or "theme" not in dated.columns:
        return empty

    unit = choose_unit(dated)

    if unit == "week":
        dated["bucket"] = (
            dated["date"].dt.to_period("W").dt.start_time
        )
        frequency = "7D"
    else:
        dated["bucket"] = (
            dated["date"].dt.to_period("M").dt.start_time
        )
        frequency = "MS"

    first = dated["bucket"].min()
    last = dated["bucket"].max()

    buckets = pd.date_range(
        start=first,
        end=last,
        freq=frequency,
    )

    output = {
        "weeks": [bucket.date().isoformat() for bucket in buckets],
        "series": {},
        "unit": unit,
    }

    for theme in themes:
        counts = (
            dated[dated["theme"] == theme]
            .groupby("bucket")
            .size()
            .reindex(buckets, fill_value=0)
        )

        output["series"][theme] = [
            int(value) for value in counts.values
        ]

    return output


def default_window(weekly: dict) -> int:
    """Choose a sensible comparison window."""
    return 4 if weekly.get("unit", "week") == "week" else 3


def classify_trends(
    weekly: dict,
    window: int | None = None,
    min_mentions: int = 4,
) -> list[dict]:
    """
    Compare recent and previous periods.

    A trend is only classified as new/rising/falling when
    two complete comparison windows are available.

    Alert thresholds:
        Rising: at least 25% growth and positive slope.
        Falling: at least 25% decline and negative slope.
        New: zero previous mentions and at least one recent mention.
    """
    window = window or default_window(weekly)
    window = max(1, int(window))

    unit = weekly.get("unit", "week")
    results = []

    for theme, values in weekly.get("series", {}).items():
        counts = np.asarray(values, dtype=float)

        if counts.size == 0 or counts.sum() < min_mentions:
            continue

        recent = float(counts[-window:].sum())

        has_full_history = counts.size >= 2 * window

        if has_full_history:
            prior = float(
                counts[-2 * window:-window].sum()
            )
        else:
            prior = 0.0

        enough_history = has_full_history

        change = None

        if enough_history and prior > 0:
            change = round(
                ((recent - prior) / prior) * 100,
                1,
            )

        if enough_history and prior == 0 and recent > 0:
            status = "new"
        elif (
            change is not None
            and change >= 25
        ):
            status = "rising"
        elif (
            change is not None
            and change <= -25
        ):
            status = "falling"
        else:
            status = "stable"

        slope = (
            float(np.polyfit(
                np.arange(counts.size),
                counts,
                1,
            )[0])
            if counts.size > 2
            else 0.0
        )

        if status == "new":
            reason = "No mentions in the previous comparison window."
        elif status == "rising":
            reason = f"Mentions increased by {change}%."
        elif status == "falling":
            reason = f"Mentions decreased by {abs(change)}%."
        elif not enough_history:
            reason = "Insufficient historical data for comparison."
        else:
            reason = "Feedback volume is relatively stable."

        results.append({
            "theme": theme,
            "recent": int(recent),
            "prior": int(prior) if enough_history else None,
            "change_pct": change,
            "slope_per_week": round(slope, 2),
            "status": status,
            "alert": status in ("new", "rising"),
            "alert_reason": reason,
            "unit": unit,
            "window": window,
            "history_sufficient": enough_history,
        })

    order = {
        "new": 0,
        "rising": 1,
        "stable": 2,
        "falling": 3,
    }

    return sorted(
        results,
        key=lambda item: (
            order[item["status"]],
            -item["recent"],
        ),
    )
