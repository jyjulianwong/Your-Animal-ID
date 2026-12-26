"""The image model: Gemini's Interactions API, given a selfie and a prompt, returning a picture.

https://ai.google.dev/gemini-api/docs/image-generation
"""

import logging
from typing import Any

import httpx

from yaid.llm.errors import ModelUnavailableError, PortraitRefusedError

logger = logging.getLogger(__name__)

URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
API_REVISION = "2026-05-20"


class GeminiImageClient:
    def __init__(
        self,
        api_key: str,
        model: str,
        timeout: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._transport = transport
        self._api_key = api_key
        self._model = model
        self._timeout = timeout

    async def generate(self, prompt: str, photo_mime: str, photo_base64: str) -> tuple[str, str]:
        """Returns (mime type, base64 data) of the picture."""
        if not self._api_key:
            raise ModelUnavailableError("no Gemini key configured")
        body: dict[str, Any] = {
            "model": self._model,
            "input": [
                {"type": "text", "text": prompt},
                {"type": "image", "mime_type": photo_mime, "data": photo_base64},
            ],
            "response_format": {"type": "image", "mime_type": "image/jpeg", "aspect_ratio": "3:4"},
            # Stateless: Google keeps nothing of the selfie or the result.
            "store": False,
        }
        headers = {"x-goog-api-key": self._api_key, "Api-Revision": API_REVISION}
        try:
            async with httpx.AsyncClient(
                timeout=self._timeout, transport=self._transport
            ) as client:
                response = await client.post(URL, json=body, headers=headers)
            if response.status_code == 400:
                # Gemini answers 400 for a prompt or photo its safety rules decline.
                logger.info("image model declined the request")
                raise PortraitRefusedError("the image model declined this photo")
            response.raise_for_status()
            found = find_image(response.json())
        except httpx.HTTPError as error:
            logger.warning("image model failed", extra={"data": {"error": type(error).__name__}})
            raise ModelUnavailableError("image model failed") from error
        except ValueError as error:  # not JSON
            raise ModelUnavailableError("image model returned unreadable output") from error
        if found is None:
            # A reply with no picture is the model declining, not a fault.
            raise PortraitRefusedError("the image model returned no picture")
        return found


def find_image(payload: Any) -> tuple[str, str] | None:
    """The first image block anywhere in the interaction (its steps' output content).

    Searched generically rather than by exact path, so a change in how steps nest does not
    break it: an image block is a dict with type "image" and base64 `data`.
    """
    if isinstance(payload, dict):
        data = payload.get("data")
        if payload.get("type") == "image" and isinstance(data, str) and data:
            return str(payload.get("mime_type") or "image/jpeg"), data
        children = list(payload.values())
    elif isinstance(payload, list):
        children = payload
    else:
        return None
    for child in children:
        if (found := find_image(child)) is not None:
            return found
    return None
