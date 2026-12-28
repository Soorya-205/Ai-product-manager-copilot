"""AI-powered Product Requirements Document (PRD) generation."""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

from .token_usage import record_usage

API_URL = "https://api.groq.com/openai/v1/chat/completions"

SYSTEM_PROMPT = """
You are a senior product manager. Generate a clear, actionable Product Requirements Document (PRD)
for the requested feature or product idea. Ground the problem statement, requirements, and metrics
in the provided customer feedback evidence when available.

Return ONLY valid JSON with this exact structure:
{
    "title": "Concise feature/product title",
    "overview": "2-3 sentence executive summary",
    "problem_statement": "Clear description of the user problem and why it matters now",
    "target_users": ["Primary user segment", "Secondary user segment"],
    "goals": ["Measurable product or user goal"],
    "non_goals": ["Explicitly out-of-scope item"],
    "user_stories": ["As a <user>, I want <capability>, so that <benefit>."],
    "functional_requirements": ["Specific system or UI behavior"],
    "non_functional_requirements": ["Performance, reliability, security, or accessibility requirement"],
    "success_metrics": ["Quantifiable KPI or adoption metric"],
    "acceptance_criteria": ["Testable YES/NO verification statement"],
    "risks_and_mitigations": [
        {
            "risk": "Potential product or technical risk",
            "mitigation": "Concrete mitigation plan"
        }
    ]
}
"""


class PRDGenerationError(Exception):
    """Raised when a PRD cannot be generated."""


def _collect_evidence(feature_idea: str, insights: dict | None) -> list[str]:
    """Extract relevant pain points and feature requests from analyzed insights."""
    if not insights:
        return []

    keywords = {
        word
        for word in re.findall(r"[a-z0-9]+", feature_idea.lower())
        if len(word) > 3
    }
    evidence: list[str] = []

    for pain in insights.get("pain_points", [])[:6]:
        theme = str(pain.get("theme", ""))
        quotes = pain.get("example_quotes", [])
        quote_text = quotes[0] if quotes else ""
        if not keywords or any(k in theme.lower() or k in quote_text.lower() for k in keywords):
            evidence.append(
                f"Pain point ({theme}, {pain.get('mentions', 0)} mentions): {quote_text}"
            )

    for cluster in insights.get("feature_clusters", [])[:6]:
        title = str(cluster.get("title", ""))
        examples = cluster.get("example_texts", [])
        example_text = examples[0] if examples else title
        if not keywords or any(k in title.lower() or k in example_text.lower() for k in keywords):
            evidence.append(
                f"Feature request ({cluster.get('requests', 0)} requests): {title}"
            )

    if not evidence:
        for pain in insights.get("pain_points", [])[:3]:
            quotes = pain.get("example_quotes", [])
            evidence.append(
                f"Top pain point ({pain.get('theme', '')}, {pain.get('mentions', 0)} mentions): "
                f"{quotes[0] if quotes else ''}"
            )
        for cluster in insights.get("feature_clusters", [])[:2]:
            evidence.append(
                f"Top feature request ({cluster.get('requests', 0)} requests): "
                f"{cluster.get('title', '')}"
            )

    return evidence[:6]


def _ensure_str_list(value: Any, fallback: list[str]) -> list[str]:
    if not isinstance(value, list):
        return fallback
    cleaned = [str(item).strip() for item in value if str(item).strip()]
    return cleaned or fallback


def _ensure_risks(value: Any) -> list[dict[str, str]]:
    if not isinstance(value, list):
        return [
            {
                "risk": "Low user discoverability or adoption after launch.",
                "mitigation": "Add in-app onboarding cues and track feature activation.",
            }
        ]
    cleaned: list[dict[str, str]] = []
    for item in value:
        if isinstance(item, dict):
            risk = str(item.get("risk", "")).strip()
            mitigation = str(item.get("mitigation", "")).strip()
            if risk and mitigation:
                cleaned.append({"risk": risk, "mitigation": mitigation})
    return cleaned or [
        {
            "risk": "Scope creep delaying initial release.",
            "mitigation": "Ship MVP requirements first and defer non-goals to follow-up milestones.",
        }
    ]


def prd_to_markdown(prd: dict[str, Any]) -> str:
    """Render a structured PRD dictionary into clean Markdown."""
    lines: list[str] = [
        f"# PRD: {prd['title']}",
        "",
        "## Overview",
        prd["overview"],
        "",
        "## Problem Statement",
        prd["problem_statement"],
        "",
        "## Target Users",
        *[f"- {u}" for u in prd["target_users"]],
        "",
        "## Goals",
        *[f"- {g}" for g in prd["goals"]],
        "",
        "## Non-Goals",
        *[f"- {n}" for n in prd["non_goals"]],
        "",
        "## User Stories",
        *[f"- {s}" for s in prd["user_stories"]],
        "",
        "## Functional Requirements",
        *[f"- {r}" for r in prd["functional_requirements"]],
        "",
        "## Non-Functional Requirements",
        *[f"- {r}" for r in prd["non_functional_requirements"]],
        "",
        "## Success Metrics",
        *[f"- {m}" for m in prd["success_metrics"]],
        "",
        "## Acceptance Criteria",
        *[f"- [ ] {c}" for c in prd["acceptance_criteria"]],
        "",
        "## Risks & Mitigations",
        *[
            f"- **Risk:** {rm['risk']} — **Mitigation:** {rm['mitigation']}"
            for rm in prd["risks_and_mitigations"]
        ],
    ]
    if prd.get("evidence_used"):
        lines.extend([
            "",
            "## Supporting Feedback Evidence",
            *[f"- {e}" for e in prd["evidence_used"]],
        ])
    return "\n".join(lines)


def _build_template_prd(
    feature_idea: str,
    target_users: str,
    context: str,
    evidence: list[str],
) -> dict[str, Any]:
    """Deterministic fallback PRD when GROQ_API_KEY is not configured."""
    title = feature_idea.strip().rstrip(".")
    if len(title) > 80:
        title = title[:77].rstrip() + "..."

    users_list = (
        [u.strip() for u in target_users.split(",") if u.strip()]
        if target_users
        else ["Product Managers", "End Users"]
    )
    primary_user = users_list[0]

    problem_parts = [f"Users need a reliable way to address: {feature_idea}."]
    if context:
        problem_parts.append(context)
    if evidence:
        problem_parts.append(f"Customer feedback highlights this need ({evidence[0]}).")

    prd: dict[str, Any] = {
        "title": title,
        "overview": (
            f"This PRD defines the requirements for '{title}'. "
            f"It enables {primary_user.lower()} to accomplish their workflow more efficiently "
            "with clear functional scope and measurable outcomes."
        ),
        "problem_statement": " ".join(problem_parts),
        "target_users": users_list,
        "goals": [
            f"Deliver a complete, usable workflow for {title}.",
            "Reduce user friction and manual effort identified in customer feedback.",
            "Maintain high reliability and clear error feedback across all edge cases.",
        ],
        "non_goals": [
            "Supporting unrelated legacy workflows or third-party integrations not specified in scope.",
            "Custom enterprise role-based permissions in the initial release.",
        ],
        "user_stories": [
            f"As a {primary_user}, I want {feature_idea}, so that I can complete my task faster and with fewer errors.",
            f"As a {primary_user}, I want clear validation and error messages when inputs are invalid, so that I know how to recover.",
        ],
        "functional_requirements": [
            f"Provide a dedicated UI and API workflow for: {feature_idea}.",
            "Validate user inputs before processing and return actionable error messages on invalid requests.",
            "Display loading, success, and error states clearly in the interface.",
        ],
        "non_functional_requirements": [
            "API responses should complete within standard interactive latency targets (< 2s for non-LLM operations).",
            "All new endpoints must handle malformed payloads gracefully with HTTP 400 status codes.",
            "UI components must remain keyboard-accessible and responsive.",
        ],
        "success_metrics": [
            "Feature adoption rate among active users within 30 days of release.",
            "Task completion rate >= 90% without validation or server errors.",
            "Reduction in related customer support tickets or pain-point mentions.",
        ],
        "acceptance_criteria": [
            "Users can submit valid inputs and receive a complete, structured output.",
            "Empty or oversized inputs are rejected with a clear validation message.",
            "Backend and frontend errors are surfaced cleanly without crashing the UI.",
        ],
        "risks_and_mitigations": [
            {
                "risk": "Unclear requirements or edge cases during implementation.",
                "mitigation": "Review acceptance criteria with engineering and QA before starting development.",
            },
            {
                "risk": "Low discoverability in the existing navigation.",
                "mitigation": "Place the feature in the primary sidebar and link it from related insights.",
            },
        ],
        "evidence_used": evidence,
        "source": "template",
    }
    prd["markdown"] = prd_to_markdown(prd)
    return prd


def generate_prd(
    feature_idea: str,
    target_users: str = "",
    context: str = "",
    insights: dict | None = None,
    client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Generate a structured PRD from a feature idea and optional feedback insights."""
    if not isinstance(feature_idea, str):
        raise PRDGenerationError("Feature idea must be text.")

    feature_idea = feature_idea.strip()
    if not feature_idea:
        raise PRDGenerationError("Feature idea cannot be empty.")
    if len(feature_idea) > 2000:
        raise PRDGenerationError("Feature idea must not exceed 2000 characters.")

    target_users = (target_users or "").strip()
    context = (context or "").strip()
    if len(target_users) > 1000:
        raise PRDGenerationError("Target users must not exceed 1000 characters.")
    if len(context) > 2000:
        raise PRDGenerationError("Additional context must not exceed 2000 characters.")

    evidence = _collect_evidence(feature_idea, insights)
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        record_usage("prd", None, model="local-template", mode="local")
        return _build_template_prd(feature_idea, target_users, context, evidence)

    model = os.getenv("PRD_MODEL") or os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
    user_prompt_parts = [f"Feature / Product Idea:\n{feature_idea}"]
    if target_users:
        user_prompt_parts.append(f"Target Users:\n{target_users}")
    if context:
        user_prompt_parts.append(f"Additional Context:\n{context}")
    if evidence:
        user_prompt_parts.append("Customer Feedback Evidence:\n" + "\n".join(f"- {e}" for e in evidence))

    own_client = client is None
    client = client or httpx.Client()

    try:
        response = client.post(
            API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "temperature": 0.2,
                "max_tokens": 2500,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": "\n\n".join(user_prompt_parts)},
                ],
            },
            timeout=60,
        )

        if response.status_code != 200:
            raise PRDGenerationError(
                f"Groq API returned HTTP {response.status_code}: {response.text[:500]}"
            )

        resp_json = response.json()
        record_usage("prd", resp_json.get("usage"), model=model, mode="groq")
        content = resp_json["choices"][0]["message"]["content"]
        raw = json.loads(content)
        if not isinstance(raw, dict):
            raise PRDGenerationError("AI returned an invalid PRD structure.")

        title = str(raw.get("title", "")).strip() or feature_idea[:80]
        overview = str(raw.get("overview", "")).strip()
        problem_statement = str(raw.get("problem_statement", "")).strip()
        if not overview or not problem_statement:
            raise PRDGenerationError("AI did not generate required PRD sections.")

        prd: dict[str, Any] = {
            "title": title,
            "overview": overview,
            "problem_statement": problem_statement,
            "target_users": _ensure_str_list(raw.get("target_users"), ["End Users"]),
            "goals": _ensure_str_list(raw.get("goals"), ["Deliver core capability"]),
            "non_goals": _ensure_str_list(raw.get("non_goals"), ["Out-of-scope enhancements"]),
            "user_stories": _ensure_str_list(raw.get("user_stories"), [feature_idea]),
            "functional_requirements": _ensure_str_list(
                raw.get("functional_requirements"), ["Implement requested feature"]
            ),
            "non_functional_requirements": _ensure_str_list(
                raw.get("non_functional_requirements"), ["Maintain reliability and responsiveness"]
            ),
            "success_metrics": _ensure_str_list(raw.get("success_metrics"), ["Feature adoption rate"]),
            "acceptance_criteria": _ensure_str_list(
                raw.get("acceptance_criteria"), ["Feature works end-to-end for valid inputs"]
            ),
            "risks_and_mitigations": _ensure_risks(raw.get("risks_and_mitigations")),
            "evidence_used": evidence,
            "source": "groq",
        }
        prd["markdown"] = prd_to_markdown(prd)
        return prd

    except (json.JSONDecodeError, KeyError, IndexError, TypeError) as exc:
        raise PRDGenerationError("AI returned an invalid PRD response structure.") from exc
    except httpx.TimeoutException as exc:
        raise PRDGenerationError("AI request timed out. Please try again.") from exc
    except httpx.RequestError as exc:
        raise PRDGenerationError("Could not connect to Groq.") from exc
    finally:
        if own_client:
            client.close()
