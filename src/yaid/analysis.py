"""Chooses the animal and writes the result. The language model decides and phrases; the
profile it works from is computed by `quiz.scoring`, and its answer is checked against the
roster, so nothing it says can name an animal that does not exist."""

import logging
import re
from typing import Any, Protocol

from pydantic import BaseModel, Field, ValidationError

from yaid.animals import ANIMALS, ANIMALS_BY_ID, Animal, fallback_for
from yaid.llm.errors import ModelUnavailableError
from yaid.quiz.questions import QUESTIONS_BY_ID
from yaid.quiz.scoring import Profile

logger = logging.getLogger(__name__)


class LanguageModel(Protocol):
    async def complete_json(self, system: str, user: str) -> dict[str, Any]: ...


class Verdict(BaseModel):
    """What the language model returns."""

    animal_id: str
    title: str = Field(min_length=1, max_length=60)
    description: str = Field(min_length=1, max_length=420)
    strengths: list[str] = Field(min_length=1, max_length=4)
    quirk: str = Field(min_length=1, max_length=160)
    scene: str = Field(min_length=1, max_length=400)


class Result(BaseModel):
    """What the person is shown, and what the portrait is drawn from."""

    animal_id: str
    animal_name: str
    title: str
    description: str
    strengths: list[str]
    quirk: str
    scene: str
    type_code: str


SYSTEM = """You write the results for "Your Animal ID", a funny and cute personality quiz that \
matches a person to the animal they would be.

You are given a nickname, a four-letter personality profile with how strongly they lean each \
way, the answers they gave to everyday questions, and a roster of animals. Choose the ONE \
roster animal that best fits their personality as a whole (use the vibe lines; do not just \
map the letters, and feel free to pick a surprising but fitting animal). Then write the result.

Tone: warm, affectionate and witty, like a friend teasing you kindly. Cute, never mean. \
Address the person as "you". Never mention the four-letter code, "MBTI", "introvert", \
"extravert" or any test terminology: describe behaviour and quirks instead. No emoji.

Reply with ONE JSON object and nothing else, with exactly these keys:
- "animal_id": the id of the chosen roster animal, copied exactly.
- "title": a catchy title for them, 2 to 5 words, like "The Cozy Capybara". Max 40 characters.
- "description": 2 to 3 sentences about why this animal is them. Funny, specific to their answers.
- "strengths": 3 short strengths, each 2 to 5 words.
- "quirk": one endearing, gently funny quirk, one short sentence.
- "scene": 1 to 2 sentences describing a photographic portrait of the person posing next to \
that animal, with a setting, mood, pose and props that echo their personality and the \
animal's habitat. Do not describe the person's face, hair or body (a photo of them is given \
to the image model). The animal must look friendly and calm. No text or writing in the scene."""

_CONTROL = re.compile(r"[\x00-\x1f\x7f]+")


def clean(text: str) -> str:
    """One line, no control characters: model text ends up in an image prompt and on a card."""
    return _CONTROL.sub(" ", text).strip()


def build_prompt(nickname: str, profile: Profile, answers: dict[str, int]) -> str:
    leans = "\n".join(f"- {a.label}: {a.percent}% lean" for a in profile.axes)
    lines = []
    for qid, answer in answers.items():
        question = QUESTIONS_BY_ID[qid]
        lines.append(f"- {question.prompt} → {question.describe(answer)}")
    roster = "\n".join(f"- {a.id}: {a.name}, {a.vibe}" for a in ANIMALS)
    return (
        f"Nickname: {nickname}\nProfile {profile.code}\n{leans}\n\n"
        f"Their answers:\n" + "\n".join(lines) + f"\n\nRoster:\n{roster}"
    )


async def categorise(
    model: LanguageModel, nickname: str, profile: Profile, answers: dict[str, int]
) -> Result:
    """Asks the model; on any failure falls back to a plain answer for the person's type, so
    the portrait is never held up by the writing."""
    try:
        raw = await model.complete_json(SYSTEM, build_prompt(nickname, profile, answers))
        verdict = Verdict.model_validate(raw)
        animal = ANIMALS_BY_ID[verdict.animal_id]
    except (ModelUnavailableError, ValidationError, KeyError) as error:
        logger.warning(
            "falling back to the type's animal",
            extra={"data": {"reason": str(type(error).__name__)}},
        )
        return _fallback(profile)
    return Result(
        animal_id=animal.id,
        animal_name=animal.name,
        title=clean(verdict.title),
        description=clean(verdict.description),
        strengths=[clean(s) for s in verdict.strengths],
        quirk=clean(verdict.quirk),
        scene=clean(verdict.scene),
        type_code=profile.code,
    )


def _fallback(profile: Profile) -> Result:
    animal: Animal = fallback_for(profile.code)
    return Result(
        animal_id=animal.id,
        animal_name=animal.name,
        title=f"The {animal.name}",
        description=f"You have real {animal.name.lower()} energy: {animal.vibe}.",
        strengths=["Unmistakably you", "Great company", "Never boring"],
        quirk="Probably reading too much into this quiz.",
        scene=(
            f"Standing side by side with a friendly {animal.name.lower()} in a sunny, "
            "cosy outdoor setting."
        ),
        type_code=profile.code,
    )
