"""Turns answers into a personality profile. Deterministic: the model only ever sees the result."""

from dataclasses import dataclass

from yaid.quiz.questions import QUESTIONS, QUESTIONS_BY_ID, Axis

AXES: tuple[Axis, ...] = ("EI", "SN", "TF", "JP")

_NAMES = {
    "E": "Extraverted",
    "I": "Introverted",
    "S": "Sensing (practical, concrete)",
    "N": "Intuitive (imaginative, abstract)",
    "T": "Thinking (logical, direct)",
    "F": "Feeling (warm, harmony-seeking)",
    "J": "Judging (planned, organised)",
    "P": "Perceiving (spontaneous, flexible)",
}


class AnswerError(ValueError):
    """The answers do not match the questions."""


@dataclass(frozen=True)
class AxisResult:
    axis: Axis
    letter: str
    percent: int  # how strongly the person leans that way, 0 to 100
    label: str


@dataclass(frozen=True)
class Profile:
    code: str
    axes: tuple[AxisResult, ...]


def score(answers: dict[str, int]) -> Profile:
    """`answers` maps question id to the chosen index. Every question must be answered once."""
    if set(answers) != set(QUESTIONS_BY_ID):
        raise AnswerError("answer every question exactly once")
    totals = dict.fromkeys(AXES, 0)
    reach = dict.fromkeys(AXES, 0)
    for question in QUESTIONS:
        answer = answers[question.id]
        if not 0 <= answer < question.answer_count:
            raise AnswerError(f"no such answer for {question.id}")
        totals[question.axis] += question.score(answer)
        reach[question.axis] += 2  # the most one question can move its axis
    results = []
    for axis in AXES:
        letter = axis[0] if totals[axis] >= 0 else axis[1]
        percent = round(100 * abs(totals[axis]) / reach[axis])
        results.append(AxisResult(axis, letter, percent, _NAMES[letter]))
    return Profile("".join(r.letter for r in results), tuple(results))
