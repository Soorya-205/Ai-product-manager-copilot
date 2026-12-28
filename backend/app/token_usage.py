"""Track LLM token usage across Chat, PRD, and Acceptance Criteria calls."""

from __future__ import annotations

from datetime import datetime, timezone
from threading import Lock
from typing import Any

_LOCK = Lock()

_STATE: dict[str, Any] = {
    "total_tokens": 0,
    "prompt_tokens": 0,
    "completion_tokens": 0,
    "llm_calls": 0,
    "local_calls": 0,
    "by_feature": {},
    "recent_calls": [],
}


def record_usage(
    feature: str,
    usage: dict[str, Any] | None = None,
    model: str = "",
    mode: str = "groq",
) -> None:
    """Record token counts from an LLM response or a 0-token local fallback call."""
    prompt_t = int((usage or {}).get("prompt_tokens") or 0)
    completion_t = int((usage or {}).get("completion_tokens") or 0)
    total_t = int((usage or {}).get("total_tokens") or (prompt_t + completion_t))

    with _LOCK:
        _STATE["prompt_tokens"] += prompt_t
        _STATE["completion_tokens"] += completion_t
        _STATE["total_tokens"] += total_t
        if mode == "groq":
            _STATE["llm_calls"] += 1
        else:
            _STATE["local_calls"] += 1

        bucket = _STATE["by_feature"].setdefault(
            feature,
            {
                "calls": 0,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
            },
        )
        bucket["calls"] += 1
        bucket["prompt_tokens"] += prompt_t
        bucket["completion_tokens"] += completion_t
        bucket["total_tokens"] += total_t

        _STATE["recent_calls"].insert(
            0,
            {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "feature": feature,
                "model": model or ("local-template" if mode != "groq" else "unknown"),
                "mode": mode,
                "prompt_tokens": prompt_t,
                "completion_tokens": completion_t,
                "total_tokens": total_t,
            },
        )
        _STATE["recent_calls"] = _STATE["recent_calls"][:20]


def get_usage_summary() -> dict[str, Any]:
    """Return a snapshot of accumulated token usage."""
    with _LOCK:
        return {
            "total_tokens": _STATE["total_tokens"],
            "prompt_tokens": _STATE["prompt_tokens"],
            "completion_tokens": _STATE["completion_tokens"],
            "llm_calls": _STATE["llm_calls"],
            "local_calls": _STATE["local_calls"],
            "by_feature": {k: dict(v) for k, v in _STATE["by_feature"].items()},
            "recent_calls": list(_STATE["recent_calls"]),
        }


def reset_usage() -> dict[str, Any]:
    """Reset all token usage counters."""
    with _LOCK:
        _STATE["total_tokens"] = 0
        _STATE["prompt_tokens"] = 0
        _STATE["completion_tokens"] = 0
        _STATE["llm_calls"] = 0
        _STATE["local_calls"] = 0
        _STATE["by_feature"] = {}
        _STATE["recent_calls"] = []
    return get_usage_summary()
