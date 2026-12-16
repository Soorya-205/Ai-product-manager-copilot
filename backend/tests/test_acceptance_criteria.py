import pytest

from app.acceptance_criteria import (
    generate_acceptance_criteria,
    AcceptanceCriteriaError,
)


def test_empty_user_story():
    with pytest.raises(AcceptanceCriteriaError):
        generate_acceptance_criteria("")


def test_user_story_too_long():
    long_story = "A" * 2001

    with pytest.raises(AcceptanceCriteriaError):
        generate_acceptance_criteria(long_story)