
"""AI-powered acceptance criteria generation using Groq."""

from __future__ import annotations

import json
import os

import httpx

from .token_usage import record_usage


API_URL = "https://api.groq.com/openai/v1/chat/completions"

SYSTEM_PROMPT = """
You are an experienced software product manager and QA engineer.

Generate acceptance criteria for the given user story.

Requirements:
1. Include positive/normal behaviour.
2. Include invalid input and boundary cases where relevant.
3. Include failure and error-handling behaviour.
4. Every criterion must be independently testable with a clear YES or NO.
5. Do not invent features that are not implied by the story.

Return ONLY valid JSON in this exact structure:
{
    "criteria": [
        {
            "criterion": "A clear testable statement",
            "category": "functional"
        }
    ]
}

Allowed categories:
- functional
- validation
- error_handling
"""


class AcceptanceCriteriaError(Exception):
    """Raised when acceptance criteria cannot be generated."""


def _collect_story_evidence(user_story: str, insights: dict | None) -> list[str]:
    """Pull relevant pain points or feature requests from analyzed insights."""
    if not insights:
        return []
    words = {w for w in user_story.lower().split() if len(w) > 3}
    evidence: list[str] = []
    for pain in insights.get("pain_points", [])[:5]:
        theme = str(pain.get("theme", ""))
        quotes = pain.get("example_quotes", [])
        quote = quotes[0] if quotes else ""
        if not words or any(w in theme.lower() or w in quote.lower() for w in words):
            evidence.append(f"{theme}: {quote}" if quote else theme)
    return evidence[:3]


def _build_fallback_criteria(
    user_story: str,
    context: str = "",
    evidence: list[str] | None = None,
) -> list[dict]:
    """Generate deterministic testable criteria when GROQ_API_KEY is not configured."""
    story = user_story.strip().rstrip(".")
    criteria = [
        {
            "id": 1,
            "criterion": f"Given valid inputs, the user can successfully complete the workflow: {story}.",
            "category": "functional",
            "completed": False,
        },
        {
            "id": 2,
            "criterion": "The UI displays a clear loading state while the request is processing and renders the result upon completion.",
            "category": "functional",
            "completed": False,
        },
        {
            "id": 3,
            "criterion": "Empty, missing, or oversized inputs are rejected before processing with an actionable validation message.",
            "category": "validation",
            "completed": False,
        },
        {
            "id": 4,
            "criterion": "Boundary values (minimum and maximum allowed lengths or counts) are handled without truncation or crash.",
            "category": "validation",
            "completed": False,
        },
        {
            "id": 5,
            "criterion": "If the backend or external service fails or times out, a clear error message is shown and the user can retry without losing input.",
            "category": "error_handling",
            "completed": False,
        },
    ]
    if context.strip():
        criteria.append({
            "id": len(criteria) + 1,
            "criterion": f"The implementation satisfies the specified constraint: {context.strip().rstrip('.')}.",
            "category": "functional",
            "completed": False,
        })
    if evidence:
        criteria.append({
            "id": len(criteria) + 1,
            "criterion": f"Verified that the workflow resolves the reported user pain point ({evidence[0]}).",
            "category": "functional",
            "completed": False,
        })
    return criteria


def generate_acceptance_criteria(
    user_story: str,
    context: str = "",
    insights: dict | None = None,
    client: httpx.Client | None = None,
) -> list[dict]:

    if not isinstance(user_story, str):
        raise AcceptanceCriteriaError("User story must be text.")

    user_story = user_story.strip()

    if not user_story:
        raise AcceptanceCriteriaError("User story cannot be empty.")

    if len(user_story) > 2000:
        raise AcceptanceCriteriaError(
            "User story must not exceed 2000 characters."
        )

    context = (context or "").strip()
    if len(context) > 1000:
        raise AcceptanceCriteriaError(
            "Additional context must not exceed 1000 characters."
        )

    evidence = _collect_story_evidence(user_story, insights)
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        record_usage("acceptance_criteria", None, model="local-template", mode="local")
        return _build_fallback_criteria(user_story, context=context, evidence=evidence)

    model = os.getenv(
        "ACCEPTANCE_CRITERIA_MODEL",
        "openai/gpt-oss-120b",
    )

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
                "max_tokens": 2000,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": SYSTEM_PROMPT,
                    },
                    {
                        "role": "user",
                        "content": "\n\n".join(
                            [f"User story:\n{user_story}"]
                            + ([f"Constraints / Context:\n{context}"] if context else [])
                            + (
                                ["Related Customer Feedback:\n" + "\n".join(f"- {e}" for e in evidence)]
                                if evidence
                                else []
                            )
                        ),
                    },
                ],
            },
            timeout=60,
        )

        if response.status_code != 200:
            raise AcceptanceCriteriaError(
                f"Groq API returned HTTP {response.status_code}: "
                f"{response.text[:500]}"
            )

        response_data = response.json()
        record_usage(
            "acceptance_criteria",
            response_data.get("usage"),
            model=model,
            mode="groq",
        )

        content = (
            response_data["choices"][0]["message"]["content"]
        )

        result = json.loads(content)
        criteria = result.get("criteria")

        if not isinstance(criteria, list) or not criteria:
            raise AcceptanceCriteriaError(
                "AI did not generate any acceptance criteria."
            )

        valid_categories = {
            "functional",
            "validation",
            "error_handling",
        }

        for item in criteria:
            if (
                not isinstance(item, dict)
                or not isinstance(item.get("criterion"), str)
                or not item["criterion"].strip()
                or item.get("category") not in valid_categories
            ):
                raise AcceptanceCriteriaError(
                    "AI returned an incorrectly structured criterion."
                )

        return [
            {
                "id": index + 1,
                "criterion": item["criterion"].strip(),
                "category": item["category"],
                "completed": False,
            }
            for index, item in enumerate(criteria)
        ]

    except (json.JSONDecodeError, KeyError, IndexError, TypeError) as exc:
        raise AcceptanceCriteriaError(
            "AI returned an invalid response structure."
        ) from exc

    except httpx.TimeoutException as exc:
        raise AcceptanceCriteriaError(
            "AI request timed out. Please try again."
        ) from exc

    except httpx.RequestError as exc:
        raise AcceptanceCriteriaError(
            "Could not connect to Groq."
        ) from exc

    finally:
        if own_client:
            client.close()
