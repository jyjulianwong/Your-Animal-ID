"""The language model: OpenRouter's OpenAI-compatible chat API, asked for one JSON object."""

import json
import logging
from typing import Any

import httpx

from yaid.llm.errors import ModelUnavailableError

logger = logging.getLogger(__name__)

URL = "https://openrouter.ai/api/v1/chat/completions"


class OpenRouterClient:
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

    async def complete_json(
        self, system: str, user: str, photo: tuple[str, str] | None = None
    ) -> dict[str, Any]:
        """`photo` is (mime type, base64 data); the model must accept image input."""
        if not self._api_key:
            raise ModelUnavailableError("no OpenRouter key configured")
        content: str | list[dict[str, Any]] = user
        if photo is not None:
            mime, data = photo
            content = [
                {"type": "text", "text": user},
                {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{data}"}},
            ]
        body = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": content},
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.9,
            "max_tokens": 2400,
        }
        try:
            async with httpx.AsyncClient(
                timeout=self._timeout, transport=self._transport
            ) as client:
                response = await client.post(
                    URL, json=body, headers={"Authorization": f"Bearer {self._api_key}"}
                )
            response.raise_for_status()
            reply = response.json()["choices"][0]["message"]["content"]
            parsed = json.loads(_strip_fence(reply))
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
            # Only the kind of failure is logged: never the prompt, which holds a nickname.
            logger.warning("language model failed", extra={"data": {"error": type(error).__name__}})
            raise ModelUnavailableError("language model failed") from error
        if not isinstance(parsed, dict):
            raise ModelUnavailableError("language model returned something other than an object")
        return parsed


def _strip_fence(text: str) -> str:
    """Some models wrap JSON in a markdown fence even when told not to."""
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1].rsplit("```", 1)[0]
    return text.strip()
