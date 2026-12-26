import asyncio
from typing import Any

from yaid.analysis import categorise, clip
from yaid.animals import ANIMALS
from yaid.quiz.questions import QUESTIONS
from yaid.quiz.scoring import score


class _Long:
    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        return {
            "animal_id": ANIMALS[0].id,
            "title": "word " * 40,
            "description": "long " * 200,
            "strengths": ["a", "b", "c", "d", "e", "f"],
            "quirk": "q " * 200,
            "scene": "scene " * 100,
        }


def test_clip_cuts_at_a_word_and_keeps_short_text() -> None:
    assert clip("short", 10) == "short"
    out = clip("alpha beta gamma", 12)
    assert out == "alpha beta…"


def test_overlong_model_answer_is_trimmed_not_replaced() -> None:
    answers = {q.id: 0 for q in QUESTIONS}
    result = asyncio.run(categorise(_Long(), "Sam", score(answers), answers))
    assert result.animal_id == ANIMALS[0].id
    assert len(result.title) <= 61 and len(result.description) <= 421
    assert len(result.strengths) == 4 and len(result.scene) <= 401
