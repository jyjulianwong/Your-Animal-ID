"""The real API with stand-ins for both models, for the browser tests and local poking.

    uv run --all-extras python -m tests.e2e.test_server

Everything else is real: the questions, the scoring, the validation, the restrictions. The
language model picks the animal for the profile it is shown, and the image model returns a
generated gradient instead of calling Gemini, so nothing needs a key or a network.
"""

import base64
import os
import struct
import zlib
from typing import Any

import uvicorn

from yaid.rosters import KINDS, fallback_for
from yaid.server.app import app
from yaid.server.routes import get_image_model, get_language_model


def gradient_png(width: int = 600, height: int = 800) -> str:
    """A small, valid PNG (base64) so the card has something to draw."""
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            rows += bytes((250 - y * 90 // height, 160 + x * 60 // width, 120 + y * 100 // height))

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(rows)))
        + chunk(b"IEND", b"")
    )
    return base64.b64encode(png).decode()


class StandInLanguage:
    async def complete_json(
        self, system: str, user: str, photo: tuple[str, str] | None = None
    ) -> dict[str, Any]:
        code = user.split("Profile ", 1)[1][:4]
        reply: dict[str, Any] = {}
        for kind in KINDS:
            pick = fallback_for(kind, code)
            reply[kind] = {
                "id": pick.id,
                "title": f"The Cozy {pick.name}",
                "description": f"You are pure {pick.name.lower()}: {pick.vibe}. Your friends adore it.",
                "strengths": ["Warm company", "Great snacks sense", "Quiet confidence"],
                "quirk": "Names every houseplant.",
                "scene": f"Sitting on a sunny hillside beside a calm {pick.name.lower()}.",
            }
        return reply


class StandInImage:
    async def generate(self, prompt: str, photo_mime: str, photo_base64: str) -> tuple[str, str]:
        return "image/png", gradient_png()


app.dependency_overrides[get_language_model] = StandInLanguage
app.dependency_overrides[get_image_model] = StandInImage

if __name__ == "__main__":
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=int(os.environ.get("YAID_E2E_PORT", "8000")),
        log_level="warning",
    )
