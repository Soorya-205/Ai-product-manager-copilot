
import pandas as pd

from app.nlp.trends import (
    weekly_counts,
    classify_trends,
    default_window,
)


def test_weekly_counts_groups_feedback():
    df = pd.DataFrame({
        "date": pd.to_datetime([
            "2026-10-05",
            "2026-10-06",
            "2026-10-19",
        ]),
        "theme": [
            "Performance",
            "Performance",
            "Navigation",
        ],
    })

    result = weekly_counts(
        df,
        ["Performance", "Navigation"],
    )

    assert result["unit"] == "week"
    assert len(result["weeks"]) > 0
    assert sum(result["series"]["Performance"]) == 2
    assert sum(result["series"]["Navigation"]) == 1


def test_rising_trend_is_detected():
    weekly = {
        "unit": "week",
        "weeks": [str(i) for i in range(8)],
        "series": {
            "Performance": [1, 1, 1, 1, 2, 2, 2, 2]
        },
    }

    results = classify_trends(
        weekly,
        window=4,
        min_mentions=4,
    )

    assert len(results) == 1

    trend = results[0]

    assert trend["status"] == "rising"
    assert trend["change_pct"] == 100.0
    assert trend["alert"] is True


def test_new_issue_requires_full_history():
    weekly = {
        "unit": "week",
        "weeks": [str(i) for i in range(8)],
        "series": {
            "Checkout": [0, 0, 0, 0, 1, 1, 1, 1]
        },
    }

    results = classify_trends(
        weekly,
        window=4,
        min_mentions=4,
    )

    assert results[0]["status"] == "new"
    assert results[0]["alert"] is True


def test_insufficient_history_does_not_create_new_alert():
    weekly = {
        "unit": "week",
        "weeks": ["1", "2", "3", "4"],
        "series": {
            "Performance": [1, 1, 1, 1]
        },
    }

    results = classify_trends(
        weekly,
        window=4,
        min_mentions=4,
    )

    assert len(results) == 1
    assert results[0]["status"] == "stable"
    assert results[0]["prior"] is None
    assert results[0]["change_pct"] is None
    assert results[0]["alert"] is False


def test_default_window():
    assert default_window({"unit": "week"}) == 4
    assert default_window({"unit": "month"}) == 3


def test_missing_dates_are_handled():
    df = pd.DataFrame({
        "date": [None, None],
        "theme": ["Performance", "Performance"],
    })

    result = weekly_counts(df, ["Performance"])

    assert result["weeks"] == []
    assert result["series"]["Performance"] == []
