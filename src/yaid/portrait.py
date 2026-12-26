"""Draws the person next to their animal, dog breed or cat breed."""

import base64
import binascii
from typing import Protocol

from yaid.analysis import clean
from yaid.rosters import BY_ID, SUBJECT, Kind

ALLOWED_MIME = frozenset({"image/jpeg", "image/png", "image/webp"})


class ImageModel(Protocol):
    async def generate(
        self, prompt: str, photo_mime: str, photo_base64: str
    ) -> tuple[str, str]: ...


class PhotoError(ValueError):
    """The upload is not a usable photo."""


def check_photo(mime: str, data_base64: str, max_bytes: int) -> None:
    if mime not in ALLOWED_MIME:
        raise PhotoError("use a JPEG, PNG or WebP photo")
    # Cheap size check first: base64 is 4 bytes for every 3.
    if len(data_base64) * 3 // 4 > max_bytes:
        raise PhotoError("that photo is too large")
    try:
        raw = base64.b64decode(data_base64, validate=True)
    except (binascii.Error, ValueError) as error:
        raise PhotoError("that photo could not be read") from error
    if not raw:
        raise PhotoError("that photo could not be read")


def build_prompt(kind: Kind, pick_id: str, scene: str) -> str:
    """The fixed instructions, with the model-written scene inside them. The client sends the
    scene back, so it is bounded and cleaned here and can never replace the instructions."""
    animal = SUBJECT[kind].format(name=BY_ID[kind][pick_id].name).lower()
    return (
        "Using the attached photo as the reference for the person, create a realistic, "
        "high-quality photographic portrait of that exact same person posing together with a "
        f"{animal}. Keep their face, hairstyle, skin tone, age and distinctive features "
        "faithful to the photo, and let them look relaxed and happy. "
        f"Scene: {clean(scene)[:400]} "
        f"The {animal} is a real, anatomically correct animal that looks friendly, calm and "
        "photogenic, and is clearly at ease beside the person. Natural, realistic photography, "
        "soft warm light, shallow depth of field, shot like a professional portrait, with the "
        "person and the animal both clearly visible. Wholesome and cute. Do not add any text, "
        "captions, logos or watermarks."
    )


async def draw(
    model: ImageModel, kind: Kind, pick_id: str, scene: str, photo_mime: str, photo_base64: str
) -> tuple[str, str]:
    return await model.generate(build_prompt(kind, pick_id, scene), photo_mime, photo_base64)
