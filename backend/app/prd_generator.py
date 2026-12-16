
"""AI-powered Product Requirements Document generation using Groq."""

from __future__ import annotations

import json
import os

import httpx


API_URL = "https://api.groq.com/openai/v1/chat/completions"


SYSTEM_PROMPT = """
You are a senior technical product manager and business analyst.

Generate a professional, detailed and actionable Product Requirements
Document (PRD) using the product information provided.

STRICT RULES:

1. Use only information explicitly provided by the user.
2. Never invent features, integrations, APIs, file formats or technologies.
3. Every functional requirement must be traceable to a supplied key feature.
4. Every user story must relate to a supplied target user.
5. Acceptance criteria must be observable and independently testable.
6. Do not introduce additional features through acceptance criteria.
7. Separate confirmed information from assumptions.
8. Never present assumptions as confirmed requirements.
9. Use "To be defined" for missing information.
10. Never invent numerical success metrics or performance targets.
11. Keep the PRD professional, specific and unambiguous.

PRIORITY RULES:
- High: Essential to explicitly stated product goals.
- Medium: Important but not essential.
- Low: Lower priority explicitly requested functionality.

USER STORY FORMAT:
As a [user], I want [capability], so that [benefit].

Return ONLY valid JSON using this exact structure:

{
    "title": "Product name",
    "overview": "Product overview",
    "problem_statement": "Problem statement",
    "goals": ["Goal 1"],
    "target_users": ["User 1"],
    "functional_requirements": [
        {
            "id": "FR-001",
            "requirement": "Requirement description",
            "priority": "High"
        }
    ],
    "non_functional_requirements": [
        {
            "id": "NFR-001",
            "requirement": "Requirement description"
        }
    ],
    "user_stories": [
        {
            "id": "US-001",
            "story": "As a user, I want ... so that ...",
            "acceptance_criteria": ["Criterion 1"]
        }
    ],
    "success_metrics": ["Metric 1"],
    "assumptions": ["Assumption 1"],
    "dependencies": ["Dependency 1"],
    "risks": ["Risk 1"],
    "out_of_scope": ["Item 1"]
}

STRUCTURE RULES:
- All fields are mandatory.
- Every array must contain at least one entry.
- Use "To be defined" when information is unavailable.
- Functional priorities must be High, Medium or Low.
- IDs must be unique within each section.
- Return a JSON object, not Markdown.
"""


class PRDGenerationError(Exception):
    """Raised when PRD generation fails."""


def _validate_prd(prd: dict) -> None:
    """Validate the structure and contents of the generated PRD."""

    if not isinstance(prd, dict):
        raise PRDGenerationError("AI did not return a valid PRD object.")

    text_fields = [
        "title",
        "overview",
        "problem_statement",
    ]

    list_fields = [
        "goals",
        "target_users",
        "functional_requirements",
        "non_functional_requirements",
        "user_stories",
        "success_metrics",
        "assumptions",
        "dependencies",
        "risks",
        "out_of_scope",
    ]

    for field in text_fields:
        if (
            not isinstance(prd.get(field), str)
            or not prd[field].strip()
        ):
            raise PRDGenerationError(
                f"Invalid or missing PRD section: {field}"
            )

    for field in list_fields:
        if (
            not isinstance(prd.get(field), list)
            or not prd[field]
        ):
            raise PRDGenerationError(
                f"Invalid or missing PRD section: {field}"
            )

    # Validate sections containing simple text entries.
    simple_arrays = [
        "goals",
        "target_users",
        "success_metrics",
        "assumptions",
        "dependencies",
        "risks",
        "out_of_scope",
    ]

    for field in simple_arrays:
        if not all(
            isinstance(item, str) and item.strip()
            for item in prd[field]
        ):
            raise PRDGenerationError(
                f"Invalid entries in PRD section: {field}"
            )

    # Validate functional requirements.
    priorities = {"High", "Medium", "Low"}

    for item in prd["functional_requirements"]:
        if not isinstance(item, dict):
            raise PRDGenerationError(
                "Invalid functional requirement."
            )

        if (
            not isinstance(item.get("id"), str)
            or not item["id"].strip()
            or not isinstance(item.get("requirement"), str)
            or not item["requirement"].strip()
            or item.get("priority") not in priorities
        ):
            raise PRDGenerationError(
                "Invalid functional requirement structure."
            )

    # Validate non-functional requirements.
    for item in prd["non_functional_requirements"]:
        if not isinstance(item, dict):
            raise PRDGenerationError(
                "Invalid non-functional requirement."
            )

        if (
            not isinstance(item.get("id"), str)
            or not item["id"].strip()
            or not isinstance(item.get("requirement"), str)
            or not item["requirement"].strip()
        ):
            raise PRDGenerationError(
                "Invalid non-functional requirement structure."
            )

    # Validate user stories.
    for item in prd["user_stories"]:
        if not isinstance(item, dict):
            raise PRDGenerationError(
                "Invalid user story."
            )

        criteria = item.get("acceptance_criteria")

        if (
            not isinstance(item.get("id"), str)
            or not item["id"].strip()
            or not isinstance(item.get("story"), str)
            or not item["story"].strip()
            or not isinstance(criteria, list)
            or not criteria
            or not all(
                isinstance(c, str) and c.strip()
                for c in criteria
            )
        ):
            raise PRDGenerationError(
                "Invalid user story or acceptance criteria."
            )

    # Check duplicate IDs.
    for field in [
        "functional_requirements",
        "non_functional_requirements",
        "user_stories",
    ]:
        ids = [item["id"] for item in prd[field]]

        if len(ids) != len(set(ids)):
            raise PRDGenerationError(
                f"Duplicate IDs found in {field}."
            )


def generate_prd(
    product_name: str,
    problem_statement: str,
    target_users: str,
    goals: str,
    key_features: str,
    constraints: str = "",
    client: httpx.Client | None = None,
) -> dict:
    """Generate and validate a structured PRD using Groq."""

    # 1. Validate input.
    fields = {
        "Product name": product_name,
        "Problem statement": problem_statement,
        "Target users": target_users,
        "Goals": goals,
        "Key features": key_features,
    }

    for name, value in fields.items():
        if not isinstance(value, str):
            raise PRDGenerationError(
                f"{name} must be text."
            )

        if not value.strip():
            raise PRDGenerationError(
                f"{name} cannot be empty."
            )

        if len(value) > 3000:
            raise PRDGenerationError(
                f"{name} must not exceed 3000 characters."
            )

    if not isinstance(constraints, str):
        raise PRDGenerationError(
            "Constraints must be text."
        )

    if len(constraints) > 3000:
        raise PRDGenerationError(
            "Constraints must not exceed 3000 characters."
        )

    # 2. Get Groq API key.
    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise PRDGenerationError(
            "GROQ_API_KEY is not configured."
        )

    # 3. Select model.
    model = os.getenv(
        "PRD_GENERATION_MODEL",
        "openai/gpt-oss-120b",
    )

    # 4. Prepare product information.
    product_details = {
        "product_name": product_name.strip(),
        "problem_statement": problem_statement.strip(),
        "target_users": target_users.strip(),
        "goals": goals.strip(),
        "key_features": key_features.strip(),
        "constraints": constraints.strip() or "Not specified",
    }

    own_client = client is None
    active_client = client or httpx.Client()

    try:
        # 5. Call Groq API.
        response = active_client.post(
            API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "temperature": 0.1,
                "max_tokens": 6000,
                "response_format": {
                    "type": "json_object"
                },
                "messages": [
                    {
                        "role": "system",
                        "content": SYSTEM_PROMPT,
                    },
                    {
                        "role": "user",
                        "content": (
                            "Generate the PRD using only "
                            "the following product information:\n"
                            + json.dumps(product_details, indent=2)
                        ),
                    },
                ],
            },
            timeout=90,
        )

        response.raise_for_status()

        # 6. Extract response.
        response_data = response.json()

        content = (
            response_data["choices"][0]["message"]["content"]
        )

        if not isinstance(content, str) or not content.strip():
            raise PRDGenerationError(
                "Groq returned an empty PRD response."
            )

        # 7. Parse JSON.
        prd = json.loads(content)

        # 8. Validate generated PRD.
        _validate_prd(prd)

        return prd

    except PRDGenerationError:
        raise

    except httpx.TimeoutException as exc:
        raise PRDGenerationError(
            "PRD generation timed out. Please try again."
        ) from exc

    except httpx.HTTPStatusError as exc:
        raise PRDGenerationError(
            f"Groq API returned HTTP {exc.response.status_code}."
        ) from exc

    except httpx.RequestError as exc:
        raise PRDGenerationError(
            "Could not connect to Groq."
        ) from exc

    except (
        json.JSONDecodeError,
        KeyError,
        IndexError,
        TypeError,
        ValueError,
    ) as exc:
        raise PRDGenerationError(
            "Groq returned an invalid PRD response structure."
        ) from exc

    finally:
        if own_client:
            active_client.close()
