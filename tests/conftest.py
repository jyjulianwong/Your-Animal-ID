from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from yaid.quiz.questions import QUESTIONS
from yaid.rosters import KINDS, ROSTERS
from yaid.server.app import app
from yaid.server.routes import get_image_model, get_language_model

UK_IP = "81.2.69.142"
US_IP = "8.8.8.8"

# A 1x1 JPEG, base64.
TINY_JPEG = (
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////"
    "////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAB"
    "PxA="
)


class FakeLanguageModel:
    def __init__(self, reply: dict[str, Any] | Exception) -> None:
        self.reply = reply
        self.calls: list[tuple[str, str]] = []
        self.photos: list[tuple[str, str] | None] = []

    async def complete_json(
        self, system: str, user: str, photo: tuple[str, str] | None = None
    ) -> dict[str, Any]:
        self.calls.append((system, user))
        self.photos.append(photo)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


class FakeImageModel:
    def __init__(self, reply: tuple[str, str] | Exception = ("image/jpeg", "QUJD")) -> None:
        self.reply = reply
        self.prompts: list[str] = []

    async def generate(self, prompt: str, photo_mime: str, photo_base64: str) -> tuple[str, str]:
        self.prompts.append(prompt)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def good_pick(pick_id: str, noun: str = "otter") -> dict[str, Any]:
    return {
        "id": pick_id,
        "title": f"The Cheerful {noun.title()}",
        "description": "You hold hands with your friends so nobody drifts away.",
        "strengths": ["Endless enthusiasm", "Easy laughter", "Team spirit"],
        "quirk": "Turns every errand into a game.",
        "scene": f"Laughing on a sunny riverbank beside a {noun}, holding a picnic basket.",
    }


def good_verdict(
    animal: str = "otter", dog: str = "beagle", cat: str = "maine-coon"
) -> dict[str, Any]:
    """A well-formed reply from the language model: one pick from each roster."""
    return {
        "animal": good_pick(animal, "otter"),
        "dog": good_pick(dog, "beagle"),
        "cat": good_pick(cat, "maine coon"),
    }


def all_answers(choice: int = 0) -> list[dict[str, Any]]:
    return [{"id": q.id, "choice": choice} for q in QUESTIONS]


@pytest.fixture
def language() -> FakeLanguageModel:
    return FakeLanguageModel(good_verdict())


@pytest.fixture
def image() -> FakeImageModel:
    return FakeImageModel()


@pytest.fixture
def client(language: FakeLanguageModel, image: FakeImageModel) -> Iterator[TestClient]:
    app.dependency_overrides[get_language_model] = lambda: language
    app.dependency_overrides[get_image_model] = lambda: image
    # TestClient's address is "testclient", not an IP: tests choose one explicitly.
    with TestClient(app, client=(UK_IP, 50000)) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_rosters_are_unique() -> None:
    for kind in KINDS:
        assert len({a.id for a in ROSTERS[kind]}) == len(ROSTERS[kind])
