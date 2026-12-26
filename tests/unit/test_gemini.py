import pytest

from yaid.llm.gemini import find_image
from yaid.llm.models import ModelConfigError, parse_model


def test_finds_an_image_nested_in_steps() -> None:
    payload = {
        "id": "x",
        "steps": [
            {"type": "thought"},
            {
                "type": "model_output",
                "content": [{"type": "image", "mime_type": "image/png", "data": "QUJD"}],
            },
        ],
    }
    assert find_image(payload) == ("image/png", "QUJD")


def test_no_image_is_none() -> None:
    assert (
        find_image(
            {"steps": [{"type": "model_output", "content": [{"type": "text", "text": "no"}]}]}
        )
        is None
    )


def test_parse_model_keeps_slashes_in_the_model_id() -> None:
    ref = parse_model("openrouter/google/gemini-2.5-flash", frozenset({"openrouter"}))
    assert (ref.provider, ref.model) == ("openrouter", "google/gemini-2.5-flash")


@pytest.mark.parametrize("setting", ["gemini/x", "openrouter", "openrouter/", "x"])
def test_parse_model_rejects_bad_settings(setting: str) -> None:
    with pytest.raises(ModelConfigError):
        parse_model(setting, frozenset({"openrouter"}))
