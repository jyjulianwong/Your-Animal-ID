import asyncio
from typing import Any

from tests.conftest import good_pick, good_verdict
from yaid.analysis import Result, categorise, clip
from yaid.llm.errors import ModelUnavailableError
from yaid.quiz.questions import QUESTIONS
from yaid.quiz.scoring import score


class _Model:
    def __init__(self, reply: dict[str, Any] | Exception) -> None:
        self.reply = reply

    async def complete_json(
        self, system: str, user: str, photo: tuple[str, str] | None = None
    ) -> dict[str, Any]:
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def run(reply: dict[str, Any] | Exception) -> Result:
    answers = {q.id: 0 for q in QUESTIONS}
    return asyncio.run(categorise(_Model(reply), "Sam", score(answers), answers))


def test_clip_cuts_at_a_word_and_keeps_short_text() -> None:
    assert clip("short", 10) == "short"
    assert clip("alpha beta gamma", 12) == "alpha beta…"


def test_a_good_reply_gives_three_matches_in_order() -> None:
    result = run(good_verdict())
    assert [m.kind for m in result.matches] == ["animal", "dog", "cat"]
    assert [m.id for m in result.matches] == ["otter", "beagle", "maine-coon"]
    assert [m.name for m in result.matches] == ["Otter", "Beagle", "Maine coon"]


def test_overlong_model_answer_is_trimmed_not_replaced() -> None:
    long = {
        **good_pick("otter"),
        "title": "word " * 40,
        "description": "long " * 200,
        "strengths": ["a", "b", "c", "d", "e", "f"],
        "quirk": "q " * 200,
        "scene": "scene " * 100,
    }
    match = run({**good_verdict(), "animal": long}).matches[0]
    assert match.id == "otter"
    assert len(match.title) <= 61 and len(match.description) <= 421
    assert len(match.strengths) == 4 and len(match.scene) <= 401


def test_one_bad_pick_falls_back_without_costing_the_others() -> None:
    reply = good_verdict()
    reply["dog"] = {"id": "dragon"}  # invented and incomplete
    result = run(reply)
    animal, dog, cat = result.matches
    assert animal.id == "otter" and cat.id == "maine-coon"
    assert dog.kind == "dog" and dog.id != "dragon" and dog.title == f"The {dog.name}"


def test_a_pick_from_the_wrong_roster_falls_back() -> None:
    reply = good_verdict(cat="beagle")  # a dog where a cat belongs
    assert run(reply).matches[2].id != "beagle"


def test_a_missing_key_falls_back_for_that_kind_only() -> None:
    reply = good_verdict()
    del reply["cat"]
    result = run(reply)
    assert result.matches[0].id == "otter" and result.matches[1].id == "beagle"
    assert result.matches[2].kind == "cat"


def test_a_failed_model_falls_back_for_all_three() -> None:
    result = run(ModelUnavailableError("down"))
    assert [m.kind for m in result.matches] == ["animal", "dog", "cat"]
    assert all(m.title.startswith("The ") for m in result.matches)
    assert result.type_code == "ISTJ" or len(result.type_code) == 4


def test_the_model_may_write_a_name_instead_of_an_id() -> None:
    reply = good_verdict()
    reply["dog"] = {**good_pick("x"), "id": "Border Collie"}
    assert run(reply).matches[1].id == "border-collie"
