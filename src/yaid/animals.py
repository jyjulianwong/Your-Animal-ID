"""The animals a person can be. Two for each of the sixteen types, so the quick fallback is
never far off; the language model may still pick any of them, whatever the type says.

To add an animal: add a line. `vibe` is what the language model is told, and `types` are the
four-letter codes it most suits (used only when the model is unavailable).
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Animal:
    id: str
    name: str
    vibe: str
    types: tuple[str, ...]


ANIMALS: tuple[Animal, ...] = (
    Animal("beaver", "Beaver", "reliable, industrious, builds things that last", ("ISTJ",)),
    Animal("tortoise", "Tortoise", "steady, patient, unbothered, gets there in the end", ("ISTJ",)),
    Animal(
        "capybara", "Capybara", "calm, kind, everyone’s friend, radiates ‘it’s fine’", ("ISFJ",)
    ),
    Animal(
        "penguin", "Penguin", "loyal, caring, sticks with their crew through anything", ("ISFJ",)
    ),
    Animal("owl", "Owl", "quietly wise, sees the deeper meaning, up late thinking", ("INFJ",)),
    Animal("swan", "Swan", "graceful, deep, serene on top and thoughtful underneath", ("INFJ",)),
    Animal("raven", "Raven", "clever, strategic, always three moves ahead", ("INTJ",)),
    Animal("wolf", "Wolf", "independent, driven, devoted to a small loyal pack", ("INTJ",)),
    Animal("octopus", "Octopus", "hands-on problem solver with eight ideas at once", ("ISTP",)),
    Animal("cat", "Cat", "cool, independent, curious, does things on their own terms", ("ISTP",)),
    Animal("red-panda", "Red panda", "gentle, artistic, soft-spoken, secretly adored", ("ISFP",)),
    Animal(
        "deer", "Deer", "sensitive, graceful, lives in the moment and feels everything", ("ISFP",)
    ),
    Animal("hedgehog", "Hedgehog", "shy, sweet, a bit prickly until they trust you", ("INFP",)),
    Animal("axolotl", "Axolotl", "dreamy, whimsical, smiling in their own little world", ("INFP",)),
    Animal("platypus", "Platypus", "wonderfully weird, original, defies every category", ("INTP",)),
    Animal(
        "chameleon",
        "Chameleon",
        "observant, adaptable, always figuring out how things work",
        ("INTP",),
    ),
    Animal("cheetah", "Cheetah", "fast, bold, acts first and wins on speed", ("ESTP",)),
    Animal("raccoon", "Raccoon", "resourceful, mischievous, up for any adventure", ("ESTP",)),
    Animal("dolphin", "Dolphin", "playful, sociable, the life of every group", ("ESFP",)),
    Animal("parrot", "Parrot", "colourful, chatty, loves an audience", ("ESFP",)),
    Animal("otter", "Otter", "joyful, curious, turns everything into a game", ("ENFP",)),
    Animal("fox", "Fox", "quick-witted, charming, bursting with ideas", ("ENFP",)),
    Animal("magpie", "Magpie", "inventive, talkative, collects ideas like shiny things", ("ENTP",)),
    Animal(
        "capuchin-monkey",
        "Capuchin monkey",
        "cheeky, clever, loves a debate and a prank",
        ("ENTP",),
    ),
    Animal("lion", "Lion", "confident, organised, a natural leader of the pride", ("ESTJ",)),
    Animal(
        "german-shepherd",
        "German shepherd",
        "dependable, disciplined, keeps everyone safe",
        ("ESTJ",),
    ),
    Animal(
        "golden-retriever",
        "Golden retriever",
        "warm, welcoming, friends with absolutely everyone",
        ("ESFJ",),
    ),
    Animal("duck", "Duck", "sociable, caring, gathers everyone together", ("ESFJ",)),
    Animal(
        "elephant", "Elephant", "wise, empathetic, remembers everyone and lifts them up", ("ENFJ",)
    ),
    Animal("meerkat", "Meerkat", "watchful, communal, always looking out for the group", ("ENFJ",)),
    Animal("tiger", "Tiger", "ambitious, fearless, born to lead and decisive", ("ENTJ",)),
    Animal("eagle", "Eagle", "visionary, focused, sees the big picture from above", ("ENTJ",)),
)

ANIMALS_BY_ID: dict[str, Animal] = {a.id: a for a in ANIMALS}


def fallback_for(code: str) -> Animal:
    """The animal for a type, used when the language model is unavailable."""
    return next((a for a in ANIMALS if code in a.types), ANIMALS[0])
