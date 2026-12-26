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

    async def complete_json(self, system: str, user: str) -> dict[str, Any]:
        if not self._api_key:
            raise ModelUnavailableError("no OpenRouter key configured")
        body = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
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
            content = response.json()["choices"][0]["message"]["content"]
            parsed = json.loads(_strip_fence(content))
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
