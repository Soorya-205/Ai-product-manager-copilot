"""Trend analysis: weekly volume per theme + rising/falling detection."""
from __future__ import annotations
import numpy as np
import pandas as pd


def weekly_counts(df: pd.DataFrame, themes: list[str]) -> dict:
    d = df.copy()
    d["week"] = d["date"].dt.to_period("W").dt.start_time
    weeks = pd.date_range(d["week"].min(), d["week"].max(), freq="7D")
    out = {"weeks": [w.date().isoformat() for w in weeks], "series": {}}
    for th in themes:
        s = d[d["theme"] == th].groupby("week").size().reindex(weeks, fill_value=0)
        out["series"][th] = [int(v) for v in s.values]
    return out


def classify_trends(weekly: dict, window: int = 4, min_mentions: int = 4) -> list[dict]:
    """Compare the last `window` weeks with the `window` weeks before; add a regression slope."""
    results = []
    for theme, vals in weekly["series"].items():
        v = np.array(vals, dtype=float)
        if v.sum() < min_mentions:
            continue
        recent, prior = v[-window:].sum(), v[-2 * window:-window].sum() if len(v) >= 2 * window else v[:-window].sum()
        change = None if prior == 0 else float(round((recent - prior) / prior * 100, 1))
        slope = float(np.polyfit(np.arange(len(v)), v, 1)[0]) if len(v) > 2 else 0.0
        if prior == 0 and recent > 0:
            status = "new"
        elif change is not None and change >= 25 and slope > 0:
            status = "rising"
        elif change is not None and change <= -25 and slope < 0:
            status = "falling"
        else:
            status = "stable"
        results.append({"theme": theme, "recent": int(recent), "prior": int(prior),
                        "change_pct": change, "slope_per_week": round(slope, 2), "status": status})
    order = {"rising": 0, "new": 1, "falling": 2, "stable": 3}
    return sorted(results, key=lambda r: (order[r["status"]], -r["recent"]))
