"""Model settings are "<provider>/<model id>"; the id may itself contain slashes."""

from dataclasses import dataclass


class ModelConfigError(ValueError):
    """A model setting is malformed or names a provider this app does not support."""


@dataclass(frozen=True)
class ModelRef:
    provider: str
    model: str


def parse_model(setting: str, supported: frozenset[str]) -> ModelRef:
    provider, _, model = setting.partition("/")
    if provider not in supported or not model:
        options = ", ".join(sorted(supported))
        raise ModelConfigError(f"expected '<provider>/<model>' with provider one of: {options}")
    return ModelRef(provider, model)
