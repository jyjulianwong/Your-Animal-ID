"""The three things a person is matched with: a general animal, a dog breed and a cat breed.

To add a kind: add it to `Kind`, give it a roster, a `SUBJECT` phrase for the portrait prompt
and a `LABELS` heading, and the rest (prompt, validation, fallback) follows.
"""

from typing import Literal

from yaid.animals import ANIMALS, Animal
from yaid.cats import CATS
from yaid.dogs import DOGS

Kind = Literal["animal", "dog", "cat"]

# The order they are asked for and shown in.
KINDS: tuple[Kind, ...] = ("animal", "dog", "cat")

ROSTERS: dict[Kind, tuple[Animal, ...]] = {"animal": ANIMALS, "dog": DOGS, "cat": CATS}

BY_ID: dict[Kind, dict[str, Animal]] = {
    kind: {entry.id: entry for entry in roster} for kind, roster in ROSTERS.items()
}

# How the portrait prompt names the companion: "a otter", "a Beagle dog", "a Maine coon cat".
SUBJECT: dict[Kind, str] = {"animal": "{name}", "dog": "{name} dog", "cat": "{name} cat"}

# Headings for the roster in the language model's prompt.
LABELS: dict[Kind, str] = {
    "animal": "ANIMALS (any animal: pick the best fit)",
    "dog": "DOG BREEDS",
    "cat": "CAT BREEDS",
}


def fallback_for(kind: Kind, code: str) -> Animal:
    """The entry for a type, used when the language model's pick is missing or invalid."""
    roster = ROSTERS[kind]
    return next((entry for entry in roster if code in entry.types), roster[0])


def find(kind: Kind, wanted: str) -> Animal | None:
    """An entry by id, forgiving about how a model writes it ("Border Collie", "border_collie")."""
    exact = BY_ID[kind].get(wanted)
    if exact:
        return exact
    plain = " ".join(wanted.lower().replace("-", " ").replace("_", " ").split())
    return next(
        (
            entry
            for entry in ROSTERS[kind]
            if plain in {entry.id.replace("-", " "), entry.name.lower()}
        ),
        None,
    )
