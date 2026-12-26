import json

import httpx
import pytest

from yaid.llm.errors import ModelUnavailableError, PortraitRefusedError
from yaid.llm.gemini import GeminiImageClient
from yaid.llm.openrouter import OpenRouterClient


def transport(
    status: int, body: object, seen: list[httpx.Request] | None = None
) -> httpx.MockTransport:
    def handle(request: httpx.Request) -> httpx.Response:
        if seen is not None:
            seen.append(request)
        return httpx.Response(status, json=body)

    return httpx.MockTransport(handle)


def chat(content: str) -> dict[str, object]:
    return {"choices": [{"message": {"content": content}}]}


async def test_openrouter_parses_fenced_json_and_sends_the_key() -> None:
    seen: list[httpx.Request] = []
    client = OpenRouterClient(
        "k", "google/m", 5, transport(200, chat('```json\n{"a": 1}\n```'), seen)
    )
    assert await client.complete_json("s", "u") == {"a": 1}
    assert seen[0].headers["authorization"] == "Bearer k"
    assert json.loads(seen[0].content)["model"] == "google/m"


@pytest.mark.parametrize(
    ("status", "body"),
    [(500, {}), (200, {"choices": []}), (200, chat("not json")), (200, chat("[1]"))],
)
async def test_openrouter_failures_are_unavailable(status: int, body: object) -> None:
    with pytest.raises(ModelUnavailableError):
        await OpenRouterClient("k", "m", 5, transport(status, body)).complete_json("s", "u")


async def test_openrouter_without_a_key_is_unavailable() -> None:
    with pytest.raises(ModelUnavailableError):
        await OpenRouterClient("", "m", 5).complete_json("s", "u")


IMAGE_REPLY = {
    "steps": [
        {
            "type": "model_output",
            "content": [{"type": "image", "mime_type": "image/jpeg", "data": "QUJD"}],
        }
    ]
}


async def test_gemini_sends_the_photo_stateless_and_returns_the_image() -> None:
    seen: list[httpx.Request] = []
    client = GeminiImageClient("k", "gemini-x", 5, transport(200, IMAGE_REPLY, seen))
    assert await client.generate("draw", "image/jpeg", "UEhPVE8=") == ("image/jpeg", "QUJD")
    body = json.loads(seen[0].content)
    assert body["store"] is False and body["model"] == "gemini-x"
    assert body["input"][1] == {"type": "image", "mime_type": "image/jpeg", "data": "UEhPVE8="}
    assert seen[0].headers["x-goog-api-key"] == "k"


async def test_gemini_refusals_and_faults_are_told_apart() -> None:
    with pytest.raises(PortraitRefusedError):
        await GeminiImageClient("k", "m", 5, transport(400, {})).generate("p", "image/png", "QQ==")
    with pytest.raises(PortraitRefusedError):
        await GeminiImageClient("k", "m", 5, transport(200, {"steps": []})).generate(
            "p", "image/png", "QQ=="
        )
    with pytest.raises(ModelUnavailableError):
        await GeminiImageClient("k", "m", 5, transport(503, {})).generate("p", "image/png", "QQ==")
    with pytest.raises(ModelUnavailableError):
        await GeminiImageClient("", "m", 5).generate("p", "image/png", "QQ==")


async def test_openrouter_sends_the_photo_as_an_image_part() -> None:
    seen: list[httpx.Request] = []
    client = OpenRouterClient("k", "m", 5, transport(200, chat('{"a": 1}'), seen))
    await client.complete_json("s", "u", ("image/jpeg", "QUJD"))
    content = json.loads(seen[0].content)["messages"][1]["content"]
    assert content[0] == {"type": "text", "text": "u"}
    assert content[1]["image_url"]["url"] == "data:image/jpeg;base64,QUJD"
