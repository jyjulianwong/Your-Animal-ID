"""The questions. The one place to change them: the client renders whatever this serves.

Nothing asks about types or traits directly. Each question is an everyday moment, answered
without much thought, and each leans on one of four axes (the same four a well-made
personality test measures). Four questions per axis, alternating between multiple choice and
a five-step spectrum, with the poles shuffled so no side is always first.

Scores are positive towards the *first* letter of the axis: E, S, T, J.
"""

from dataclasses import dataclass
from typing import Literal

Axis = Literal["EI", "SN", "TF", "JP"]


@dataclass(frozen=True)
class Choice:
    label: str
    score: int  # -2..2, positive towards the axis's first letter


@dataclass(frozen=True)
class Question:
    id: str
    axis: Axis
    prompt: str
    choices: tuple[Choice, ...] = ()  # multiple choice, when not empty
    left: str = ""  # spectrum: the end that scores +2
    right: str = ""  # spectrum: the end that scores -2

    @property
    def kind(self) -> Literal["choice", "spectrum"]:
        return "choice" if self.choices else "spectrum"

    def score(self, answer: int) -> int:
        """Score of the answer at this index (a choice's position, or a spectrum's 0..4)."""
        if self.choices:
            return self.choices[answer].score
        return 2 - answer

    @property
    def answer_count(self) -> int:
        return len(self.choices) if self.choices else 5

    def describe(self, answer: int) -> str:
        """The answer in words, for the language model."""
        if self.choices:
            return self.choices[answer].label
        position = ("strongly", "somewhat", "in the middle", "somewhat", "strongly")[answer]
        if answer == 2:
            return f"in the middle between “{self.left}” and “{self.right}”"
        side = self.left if answer < 2 else self.right
        return f"{position} towards “{side}”"


QUESTIONS: tuple[Question, ...] = (
    Question(
        "friday",
        "EI",
        "It’s Friday evening and the week is finally over. What sounds most like you?",
        choices=(
            Choice("A quiet night in. Sofa, snacks, zero plans.", -2),
            Choice("Dinner with a few close friends, nothing too wild.", -1),
            Choice("Out with a big group, the louder the better.", 2),
            Choice("A friend’s place, then wherever the night goes.", 1),
        ),
    ),
    Question(
        "daydream",
        "SN",
        "When I daydream, I mostly…",
        left="Replay real memories and plan real things",
        right="Invent whole imaginary worlds",
    ),
    Question(
        "friend-idea",
        "TF",
        "A friend is thrilled about a new idea of theirs, and you spot a flaw in it. You…",
        choices=(
            Choice("Cheer first, mention the flaw much later.", -2),
            Choice("Cheer, then gently bring it up.", -1),
            Choice("Ask questions so they spot it themselves.", 1),
            Choice("Point it out clearly, because that helps most.", 2),
        ),
    ),
    Question(
        "packing",
        "JP",
        "A trip is coming up. How does your packing go?",
        choices=(
            Choice("I’ll buy whatever I forget when I get there.", -2),
            Choice("An hour before leaving, mostly vibes.", -1),
            Choice("The night before, roughly sorted.", 1),
            Choice("A list, ticked off, packed days ago.", 2),
        ),
    ),
    Question(
        "stranger",
        "EI",
        "Stuck in a queue next to a stranger. I’m probably…",
        left="Already chatting about the weather",
        right="Deeply studying my phone",
    ),
    Question(
        "cafe",
        "SN",
        "A friend asks about a new café they should try. You describe…",
        choices=(
            Choice("What it reminds you of, and who’d love it there.", -2),
            Choice("The vibe and the feeling of the place.", -1),
            Choice("The coffee, the seating and the prices.", 1),
            Choice("The menu, the exact location and opening hours.", 2),
        ),
    ),
    Question(
        "argument",
        "TF",
        "In a disagreement, I would rather…",
        left="Win the debate",
        right="Keep the peace",
    ),
    Question(
        "desk",
        "JP",
        "My desk or bedroom is usually…",
        left="Tidy, and everything has a home",
        right="Organised chaos, but I know where things are",
    ),
    Question(
        "good-day",
        "EI",
        "You’ve just had a really good day. What happens next?",
        choices=(
            Choice("I tell everyone, immediately, in detail.", 2),
            Choice("I share it with one or two people.", 1),
            Choice("I let it sit and replay it quietly.", -1),
            Choice("I hum to myself and keep it all to myself.", -2),
        ),
    ),
    Question(
        "recipe",
        "SN",
        "When I cook, I follow the recipe…",
        left="Exactly, measured to the gram",
        right="Roughly, then improvise wildly",
    ),
    Question(
        "movie",
        "TF",
        "You’re choosing a film for the group. You go with…",
        choices=(
            Choice("Whatever makes us feel closest.", -2),
            Choice("What the quietest person wants.", -1),
            Choice("What fits everyone’s taste on paper.", 1),
            Choice("Whatever has the best reviews.", 2),
        ),
    ),
    Question(
        "cancelled",
        "JP",
        "Your Saturday plans get cancelled. You feel…",
        choices=(
            Choice("Delighted. Freedom!", -2),
            Choice("Fine, let’s see where the day goes.", -1),
            Choice("Mildly annoyed, then I re-plan.", 1),
            Choice("Thrown. I had a plan!", 2),
        ),
    ),
    Question(
        "after-party",
        "EI",
        "After a long social event, I feel…",
        left="Buzzing. Can we go somewhere else?",
        right="Drained. Dark room, please.",
    ),
    Question(
        "box",
        "SN",
        "You find an old cardboard box in the garage. Your first thought?",
        choices=(
            Choice("Imagine it’s a treasure map in disguise.", -2),
            Choice("Wonder what story it could tell.", -1),
            Choice("Find out whose it was and why it’s here.", 1),
            Choice("Open it and see what’s actually inside.", 2),
        ),
    ),
    Question(
        "vent",
        "TF",
        "A friend vents about a rotten day. My instinct is to…",
        left="Offer solutions",
        right="Offer a hug (and snacks)",
    ),
    Question(
        "deadline",
        "JP",
        "Deadlines are…",
        left="Met early, with time to spare",
        right="A creative motivator at 11:58pm",
    ),
)

QUESTIONS_BY_ID: dict[str, Question] = {q.id: q for q in QUESTIONS}
