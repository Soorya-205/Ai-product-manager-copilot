
"""AI-powered acceptance criteria generation using Groq."""

from __future__ import annotations

import json
import os

import httpx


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


def generate_acceptance_criteria(
    user_story: str,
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

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise AcceptanceCriteriaError(
            "GROQ_API_KEY is not configured."
        )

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
                        "content": f"User story:\n{user_story}",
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
