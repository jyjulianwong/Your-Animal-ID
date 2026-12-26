"""The dog breeds a person can be. Two for each of the sixteen types, as in `animals.py`; the
language model may still pick any of them. `vibe` is what the model is told."""

from yaid.animals import Animal

DOGS: tuple[Animal, ...] = (
    Animal(
        "akita", "Akita", "dignified, loyal, reserved with strangers, devoted at home", ("ISTJ",)
    ),
    Animal(
        "basset-hound",
        "Basset hound",
        "unhurried, methodical, follows the nose and the plan",
        ("ISTJ",),
    ),
    Animal(
        "cavalier-king-charles-spaniel",
        "Cavalier King Charles spaniel",
        "gentle, devoted, happiest on a lap",
        ("ISFJ",),
    ),
    Animal("newfoundland", "Newfoundland", "a gentle giant who looks after everyone", ("ISFJ",)),
    Animal(
        "greyhound", "Greyhound", "quiet, sensitive, a soft soul with sprinter’s legs", ("INFJ",)
    ),
    Animal("samoyed", "Samoyed", "smiling, soulful, a cloud of kindness", ("INFJ",)),
    Animal("doberman", "Doberman", "sharp, strategic, fiercely loyal and always alert", ("INTJ",)),
    Animal(
        "border-collie", "Border collie", "brilliant, driven, needs a project and a plan", ("INTJ",)
    ),
    Animal(
        "shiba-inu", "Shiba Inu", "independent, a little aloof, does it their own way", ("ISTP",)
    ),
    Animal("dachshund", "Dachshund", "stubborn, hands-on, digs in until it is solved", ("ISTP",)),
    Animal("whippet", "Whippet", "gentle, sensitive, graceful, loves a cosy blanket", ("ISFP",)),
    Animal(
        "cocker-spaniel",
        "Cocker spaniel",
        "sweet, soft-hearted, expressive eyes and feelings",
        ("ISFP",),
    ),
    Animal(
        "irish-wolfhound",
        "Irish wolfhound",
        "a dreamy, gentle giant with a poet’s heart",
        ("INFP",),
    ),
    Animal(
        "papillon", "Papillon", "delicate, imaginative, a butterfly-eared daydreamer", ("INFP",)
    ),
    Animal("poodle", "Poodle", "clever, quirky, quietly the smartest in the room", ("INTP",)),
    Animal(
        "afghan-hound", "Afghan hound", "aloof, eccentric, lost in their own thoughts", ("INTP",)
    ),
    Animal(
        "jack-russell-terrier",
        "Jack Russell terrier",
        "fearless, fast, acts first and asks later",
        ("ESTP",),
    ),
    Animal(
        "siberian-husky",
        "Siberian husky",
        "adventurous, escape-artist, always up for the next trail",
        ("ESTP",),
    ),
    Animal("pug", "Pug", "the class clown who lives for attention and snacks", ("ESFP",)),
    Animal("boxer", "Boxer", "goofy, bouncy, brings the party everywhere", ("ESFP",)),
    Animal("beagle", "Beagle", "merry, curious, follows every interesting smell", ("ENFP",)),
    Animal(
        "pembroke-welsh-corgi",
        "Pembroke Welsh corgi",
        "cheeky, enthusiastic, big personality on short legs",
        ("ENFP",),
    ),
    Animal(
        "miniature-schnauzer",
        "Miniature schnauzer",
        "bearded debater, clever, cheeky, loves a challenge",
        ("ENTP",),
    ),
    Animal(
        "airedale-terrier",
        "Airedale terrier",
        "the clever, mischievous king of terriers",
        ("ENTP",),
    ),
    Animal(
        "german-shepherd-dog",
        "German shepherd",
        "dependable, disciplined, keeps everyone safe",
        ("ESTJ",),
    ),
    Animal("rottweiler", "Rottweiler", "steady, confident, takes charge and takes care", ("ESTJ",)),
    Animal(
        "golden-retriever-dog",
        "Golden retriever",
        "warm, welcoming, friends with absolutely everyone",
        ("ESFJ",),
    ),
    Animal(
        "labrador-retriever",
        "Labrador retriever",
        "friendly, helpful, loves a gathering and a job",
        ("ESFJ",),
    ),
    Animal(
        "saint-bernard",
        "Saint Bernard",
        "caring, encouraging, the one who always shows up",
        ("ENFJ",),
    ),
    Animal(
        "rough-collie",
        "Rough collie",
        "devoted, intuitive, reads the room and rallies it",
        ("ENFJ",),
    ),
    Animal(
        "great-dane", "Great Dane", "commanding yet kind, a natural leader of any room", ("ENTJ",)
    ),
    Animal(
        "rhodesian-ridgeback",
        "Rhodesian ridgeback",
        "bold, determined, calm authority with a plan",
        ("ENTJ",),
    ),
)
