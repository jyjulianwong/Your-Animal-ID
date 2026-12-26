from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from yaid.animals import ANIMALS
from yaid.quiz.questions import QUESTIONS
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

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        self.calls.append((system, user))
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


def good_verdict(animal_id: str = "otter") -> dict[str, Any]:
    return {
        "animal_id": animal_id,
        "title": "The Cheerful Otter",
        "description": "You hold hands with your friends so nobody drifts away.",
        "strengths": ["Endless enthusiasm", "Easy laughter", "Team spirit"],
        "quirk": "Turns every errand into a game.",
        "scene": "Laughing on a sunny riverbank, holding a picnic basket.",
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


def test_roster_is_unique() -> None:
    assert len({a.id for a in ANIMALS}) == len(ANIMALS)
