import { useState } from "react";
import { Paw, Sparkles } from "./Icons";

// Stickers on the corners of the card.
const FLOATERS = [
  "-left-1 top-10 h-11 w-11 rotate-[-18deg] text-primary",
  "-right-1 top-28 h-10 w-10 rotate-[16deg] text-accent/70",
  "-left-1 bottom-24 h-10 w-10 rotate-[22deg] text-accent/70",
  "-right-1 bottom-10 h-11 w-11 rotate-[-12deg] text-primary",
];

export function Welcome({
  initialName,
  onStart,
}: {
  initialName: string;
  onStart: (nickname: string) => void;
}) {
  const [nickname, setNickname] = useState(initialName);
  const name = nickname.trim();

  return (
    <section className="relative mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-8">
      <div className="clay animate-pop relative p-6 text-center sm:p-9">
        <p className="font-display text-lg font-medium text-primary-deep">
          If you were an animal…
        </p>
        <h2 className="mt-1 text-balance text-4xl font-semibold leading-tight sm:text-5xl">
          Which one would you be?
        </h2>
        <p className="mx-auto mt-4 max-w-md text-lg text-ink-soft">
          Answer 16 quick, easy questions, add a selfie, and get a portrait of you posing with your
          spirit animal.
        </p>

        <form
          className="mt-7 text-left"
          onSubmit={(event) => {
            event.preventDefault();
            if (name) onStart(name);
          }}
        >
          <label htmlFor="nickname" className="block font-display text-lg font-medium">
            What should we call you?
          </label>
          <input
            id="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={24}
            autoComplete="nickname"
            enterKeyHint="go"
            placeholder="Your nickname"
            className="mt-2 min-h-[56px] w-full rounded-2xl border-[3px] border-peach bg-cream px-4 text-lg font-semibold text-ink placeholder:font-normal placeholder:text-ink-soft/60 focus:border-primary"
          />
          <p className="mt-2 text-sm text-ink-soft">It goes on your ID, signed in cursive.</p>
          <button type="submit" disabled={!name} className="clay-btn btn-primary mt-6 w-full">
            <Sparkles className="h-5 w-5" /> Find my animal
          </button>
        </form>
        <p className="mt-5 text-sm text-ink-soft">
          No sign-up. Nothing is saved: your answers and photo are used once, then forgotten.
        </p>
      </div>
      {FLOATERS.map((position, i) => (
        <Paw key={i} className={`pointer-events-none absolute z-10 animate-bob ${position}`} />
      ))}
    </section>
  );
}
