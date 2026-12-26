"""Chooses the animal, the dog breed and the cat breed, and writes the results. The language
model decides and phrases; the profile it works from is computed by `quiz.scoring`, and each
answer is checked against its roster, so nothing it says can name a creature that does not
exist. Each of the three is validated on its own: one bad pick falls back without costing the
other two."""

import logging
import re
from typing import Any, Protocol

from pydantic import BaseModel, Field, ValidationError

from yaid.llm.errors import ModelUnavailableError
from yaid.quiz.questions import QUESTIONS_BY_ID
from yaid.quiz.scoring import Profile
from yaid.rosters import KINDS, LABELS, ROSTERS, Kind, fallback_for, find

logger = logging.getLogger(__name__)


class LanguageModel(Protocol):
    async def complete_json(
        self, system: str, user: str, photo: tuple[str, str] | None = None
    ) -> dict[str, Any]:
        """`photo` is (mime type, base64 data) of the person's selfie, if one is given."""
        ...


class Pick(BaseModel):
    """What the language model returns for one of the three."""

    # Lengths are not enforced here: a model that runs long should be trimmed (see `clip`),
    # not lose its whole answer to the fallback.
    id: str
    title: str = Field(min_length=1)
    description: str = Field(min_length=1)
    strengths: list[str] = Field(min_length=1)
    quirk: str = Field(min_length=1)
    scene: str = Field(min_length=1)


class Match(BaseModel):
    """One result as the person sees it, and what its portrait is drawn from."""

    kind: Kind
    id: str
    name: str
    title: str
    description: str
    strengths: list[str]
    quirk: str
    scene: str


class Result(BaseModel):
    """All three results, in the order they are shown."""

    matches: list[Match]
    type_code: str


SYSTEM = """You write the results for "Your Animal ID", a funny and cute personality quiz that \
matches a person to the creatures they would be.

You are given a nickname, a selfie of the person (when one is attached), a four-letter personality profile with how strongly they lean each \
way, the answers they gave to everyday questions, and three rosters: ANIMALS, DOG BREEDS and \
CAT BREEDS. Choose the ONE best fit from EACH roster for their personality as a whole (use \
the vibe lines; do not just map the letters, and feel free to pick a surprising but fitting \
one). The three picks should each fit the person, but need not feel like the same creature. \
Then write a result for each.

When a selfie is attached, let how they look inform the picks alongside the answers: their \
expression, energy, style and overall look can nudge you between otherwise equal fits, and the \
answers still carry most of the weight. Be kind: only ever notice flattering or neutral things \
(a warm smile, bright eyes, a playful look, soft or sharp style). Never comment on weight, age, \
skin, disability, race or any other sensitive trait, never mention that you looked at a photo \
in a way that sounds like judging their appearance, and never name a creature because of a \
physical resemblance that could read as an insult.

Tone: warm, affectionate and witty, like a friend teasing you kindly. Cute, never mean. \
Address the person as "you". Never mention the four-letter code, "MBTI", "introvert", \
"extravert" or any test terminology: describe behaviour and quirks instead. No emoji. Do not \
repeat the same joke, phrase or quirk across the three results.

Reply with ONE JSON object and nothing else, with exactly three keys, "animal", "dog" and \
"cat", each an object with exactly these keys:
- "id": the id of the chosen roster entry, copied exactly from that roster.
- "title": a catchy title for them, 2 to 5 words, like "The Cozy Capybara" or "The Loyal \
Labrador". Max 40 characters.
- "description": 2 sentences about why this is them. Funny, specific to their answers.
- "strengths": 3 short strengths, each 2 to 5 words.
- "quirk": one endearing, gently funny quirk, one short sentence.
- "scene": 1 to 2 sentences describing a photographic portrait of the person posing next to \
that creature, with a setting, mood, pose and props that echo their personality and the \
creature's nature. Do not describe the person's face, hair or body (the photo of them is given \
to the image model). Mention only that one creature. It must look friendly and calm. No text \
or writing in the scene."""

_CONTROL = re.compile(r"[\x00-\x1f\x7f]+")


def clean(text: str) -> str:
    """One line, no control characters: model text ends up in an image prompt and on a card."""
    return _CONTROL.sub(" ", text).strip()


def clip(text: str, limit: int) -> str:
    """Cleans `text` and cuts it to `limit` characters, at a word boundary where possible."""
    text = clean(text)
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0] if " " in text[:limit] else text[:limit]
    return cut.rstrip(" ,;:-") + "…"


def build_prompt(nickname: str, profile: Profile, answers: dict[str, int]) -> str:
    leans = "\n".join(f"- {a.label}: {a.percent}% lean" for a in profile.axes)
    lines = []
    for qid, answer in answers.items():
        question = QUESTIONS_BY_ID[qid]
        lines.append(f"- {question.prompt} → {question.describe(answer)}")
    rosters = "\n\n".join(
        f"{LABELS[kind]}:\n" + "\n".join(f"- {a.id}: {a.name}, {a.vibe}" for a in ROSTERS[kind])
        for kind in KINDS
    )
    return (
        f"Nickname: {nickname}\nProfile {profile.code}\n{leans}\n\n"
        f"Their answers:\n" + "\n".join(lines) + f"\n\n{rosters}"
    )


async def categorise(
    model: LanguageModel,
    nickname: str,
    profile: Profile,
    answers: dict[str, int],
    photo: tuple[str, str] | None = None,
) -> Result:
    """Asks the model once; each of the three picks that is missing or invalid, or all of them
    if the model fails, is replaced by a plain answer for the person's type, so the portraits
    are never held up by the writing."""
    try:
        raw = await model.complete_json(SYSTEM, build_prompt(nickname, profile, answers), photo)
    except ModelUnavailableError:
        logger.warning("falling back to the type's picks", extra={"data": {"reason": "model"}})
        raw = {}
    return Result(
        matches=[_match(kind, raw.get(kind), profile) for kind in KINDS],
        type_code=profile.code,
    )


def _match(kind: Kind, raw: Any, profile: Profile) -> Match:
    try:
        pick = Pick.model_validate(raw)
        entry = find(kind, pick.id)
        if entry is None:
            raise KeyError(pick.id)
    except (ValidationError, KeyError) as error:
        if raw is not None:  # a missing key is already explained by the model failing
            # Field names and error kinds only: never the model's text or the nickname.
            detail = (
                sorted({f"{'.'.join(map(str, e['loc']))}:{e['type']}" for e in error.errors()})
                if isinstance(error, ValidationError)
                else []
            )
            logger.warning(
                "falling back to the type's pick",
                extra={"data": {"kind": kind, "reason": type(error).__name__, "fields": detail}},
            )
        return _fallback(kind, profile)
    return Match(
        kind=kind,
        id=entry.id,
        name=entry.name,
        title=clip(pick.title, 60),
        description=clip(pick.description, 420),
        strengths=[clip(s, 40) for s in pick.strengths[:4]],
        quirk=clip(pick.quirk, 160),
        scene=clip(pick.scene, 400),
    )


def _fallback(kind: Kind, profile: Profile) -> Match:
    entry = fallback_for(kind, profile.code)
    noun = {"animal": "", "dog": " dog", "cat": " cat"}[kind]
    return Match(
        kind=kind,
        id=entry.id,
        name=entry.name,
        title=f"The {entry.name}",
        description=f"You have real {entry.name.lower()} energy: {entry.vibe}.",
        strengths=["Unmistakably you", "Great company", "Never boring"],
        quirk="Probably reading too much into this quiz.",
        scene=(
            f"Standing side by side with a friendly {entry.name.lower()}{noun} in a sunny, "
            "cosy outdoor setting."
        ),
    )
