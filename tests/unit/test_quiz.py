import pytest

from yaid.animals import ANIMALS, fallback_for
from yaid.quiz.questions import QUESTIONS
from yaid.quiz.scoring import AXES, AnswerError, score


def test_four_questions_per_axis_and_enough_of_them() -> None:
    assert 10 <= len(QUESTIONS) <= 20
    for axis in AXES:
        assert sum(q.axis == axis for q in QUESTIONS) == 4


def test_ids_are_unique() -> None:
    assert len({q.id for q in QUESTIONS}) == len(QUESTIONS)


def test_both_poles_are_reachable_on_every_question() -> None:
    for q in QUESTIONS:
        scores = {q.score(i) for i in range(q.answer_count)}
        assert max(scores) > 0 > min(scores), q.id


def test_questions_never_ask_directly() -> None:
    banned = ("mbti", "introvert", "extravert", "extrovert", "personality", "thinking or feeling")
    for q in QUESTIONS:
        text = " ".join([q.prompt, q.left, q.right, *(c.label for c in q.choices)]).lower()
        assert not any(word in text for word in banned), q.id


def _answer_all(pick: int | str) -> dict[str, int]:
    """Every question answered towards the first pole ("first") or the second ("second")."""
    out = {}
    for q in QUESTIONS:
        indexes = range(q.answer_count)
        out[q.id] = max(indexes, key=q.score) if pick == "first" else min(indexes, key=q.score)
    return out


def test_all_first_poles_gives_estj() -> None:
    profile = score(_answer_all("first"))
    assert profile.code == "ESTJ"
    assert all(a.percent == 100 for a in profile.axes)


def test_all_second_poles_gives_infp() -> None:
    assert score(_answer_all("second")).code == "INFP"


def test_a_balanced_axis_is_weak() -> None:
    answers = _answer_all("first")
    ei = [q for q in QUESTIONS if q.axis == "EI"]
    for q in ei[:2]:
        answers[q.id] = min(range(q.answer_count), key=q.score)
    result = next(a for a in score(answers).axes if a.axis == "EI")
    assert result.percent == 0


def test_missing_and_out_of_range_answers_are_rejected() -> None:
    answers = _answer_all("first")
    with pytest.raises(AnswerError):
        score({k: v for k, v in answers.items() if k != QUESTIONS[0].id})
    with pytest.raises(AnswerError):
        score({**answers, QUESTIONS[0].id: 9})
    with pytest.raises(AnswerError):
        score({**answers, "nope": 0})


def test_every_type_has_two_animals() -> None:
    codes = {t for a in ANIMALS for t in a.types}
    assert len(codes) == 16
    for code in codes:
        assert sum(code in a.types for a in ANIMALS) == 2
        assert code in fallback_for(code).types
