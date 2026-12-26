"""The cat breeds a person can be. Two for each of the sixteen types, as in `animals.py`; the
language model may still pick any of them. `vibe` is what the model is told."""

from yaid.animals import Animal

CATS: tuple[Animal, ...] = (
    Animal(
        "british-shorthair",
        "British shorthair",
        "calm, dependable, plush and unbothered",
        ("ISTJ",),
    ),
    Animal(
        "russian-blue",
        "Russian blue",
        "reserved, loyal, loves a routine and one chosen person",
        ("ISTJ",),
    ),
    Animal("ragdoll", "Ragdoll", "gentle, floppy, melts into whoever picks them up", ("ISFJ",)),
    Animal("birman", "Birman", "sweet, devoted, quietly affectionate", ("ISFJ",)),
    Animal("persian", "Persian", "serene, deep, regal and gently expressive", ("INFJ",)),
    Animal("korat", "Korat", "quiet, perceptive, bonds deeply with a very few", ("INFJ",)),
    Animal("chartreux", "Chartreux", "watchful, smart, plots in silence", ("INTJ",)),
    Animal(
        "norwegian-forest-cat",
        "Norwegian forest cat",
        "majestic, independent, thrives on their own terms",
        ("INTJ",),
    ),
    Animal("manx", "Manx", "rugged, practical problem solver, tailless and unfazed", ("ISTP",)),
    Animal(
        "american-shorthair",
        "American shorthair",
        "practical, self-reliant, fixes things and catches things",
        ("ISTP",),
    ),
    Animal(
        "scottish-fold", "Scottish fold", "sweet, soft-spoken, an owl-faced sweetheart", ("ISFP",)
    ),
    Animal(
        "turkish-angora",
        "Turkish angora",
        "graceful, artistic, a ballerina in a fluffy coat",
        ("ISFP",),
    ),
    Animal("selkirk-rex", "Selkirk rex", "curly, mellow, dreamy and endlessly patient", ("INFP",)),
    Animal("nebelung", "Nebelung", "shy, sensitive, a misty-eyed romantic", ("INFP",)),
    Animal(
        "egyptian-mau",
        "Egyptian Mau",
        "spotted, watchful, quietly brilliant and a bit odd",
        ("INTP",),
    ),
    Animal(
        "havana-brown",
        "Havana brown",
        "curious, hands-on, investigates everything with a paw",
        ("INTP",),
    ),
    Animal("abyssinian", "Abyssinian", "athletic, fearless, always mid-leap", ("ESTP",)),
    Animal("singapura", "Singapura", "tiny, bold, into everything and proud of it", ("ESTP",)),
    Animal(
        "sphynx", "Sphynx", "the attention-loving showman who wants to be in your lap", ("ESFP",)
    ),
    Animal("burmese", "Burmese", "social, playful, a velvet-pawed people person", ("ESFP",)),
    Animal("devon-rex", "Devon rex", "elfin, giddy, full of ideas and sudden zoomies", ("ENFP",)),
    Animal(
        "cornish-rex",
        "Cornish rex",
        "wavy-coated, bouncy, treats the house as a playground",
        ("ENFP",),
    ),
    Animal(
        "savannah",
        "Savannah",
        "tall, clever, teaches themselves tricks and debates the rules",
        ("ENTP",),
    ),
    Animal(
        "oriental-shorthair",
        "Oriental shorthair",
        "chatty, mischievous, loves a good argument",
        ("ENTP",),
    ),
    Animal("siberian", "Siberian", "strong, loyal, takes charge of the household", ("ESTJ",)),
    Animal(
        "bombay", "Bombay", "sleek, confident, a little pocket panther who runs things", ("ESTJ",)
    ),
    Animal(
        "maine-coon",
        "Maine coon",
        "a friendly giant, sociable, helpful, great with everyone",
        ("ESFJ",),
    ),
    Animal("ocicat", "Ocicat", "outgoing, loyal, loves hosting and a full house", ("ESFJ",)),
    Animal("siamese", "Siamese", "vocal, devoted, bossy in a caring way", ("ENFJ",)),
    Animal("tonkinese", "Tonkinese", "social, warm, brings everyone together", ("ENFJ",)),
    Animal("bengal", "Bengal", "bold, driven, a little wild leader", ("ENTJ",)),
    Animal(
        "turkish-van",
        "Turkish van",
        "strong, confident, not afraid of a splash or of leading",
        ("ENTJ",),
    ),
)
