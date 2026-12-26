import { useState } from "react";
import type { Saved } from "../lib/saved";
import { Back, Paw, Redo, Sparkles } from "./Icons";

// Stickers on the corners of the card.
const FLOATERS = [
  "-left-1 top-10 h-11 w-11 rotate-[-18deg] text-primary",
  "-right-1 top-28 h-10 w-10 rotate-[16deg] text-accent/70",
  "-left-1 bottom-24 h-10 w-10 rotate-[22deg] text-accent/70",
  "-right-1 bottom-10 h-11 w-11 rotate-[-12deg] text-primary",
];

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return ` on ${date.toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
}

interface Props {
  initialName: string;
  /** Answers remembered from an earlier visit, if any. */
  saved: Saved | null;
  onStart: (nickname: string) => void;
  onUseSaved: () => void;
  onForget: () => void;
}

export function Welcome({ initialName, saved, onStart, onUseSaved, onForget }: Props) {
  const [nickname, setNickname] = useState(saved?.nickname ?? initialName);
  // A returning visitor is first offered their old answers; "fresh" reveals the usual form.
  const [fresh, setFresh] = useState(false);
  const name = nickname.trim();
  const returning = saved !== null && !fresh;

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
          Answer 16 quick, easy questions, add a selfie, and get portraits of you posing with your
          spirit animal, your dog breed and your cat breed.
        </p>

        {returning ? (
          <div className="mt-7">
            <div className="rounded-2xl bg-sun/60 px-4 py-3 text-left">
              <p className="font-display text-xl font-medium">Welcome back, {saved.nickname}!</p>
              <p className="mt-1 text-ink-soft">
                You answered all {Object.keys(saved.answers).length} questions{when(saved.savedAt)}.
                Want to pick up from there?
              </p>
            </div>
            <button type="button" className="clay-btn btn-primary mt-5 w-full" onClick={onUseSaved}>
              <Sparkles className="h-5 w-5" /> Use my previous answers
            </button>
            <button
              type="button"
              className="clay-btn btn-soft mt-4 w-full"
              onClick={() => setFresh(true)}
            >
              <Redo className="h-5 w-5" /> Start a fresh quiz
            </button>
            <button
              type="button"
              onClick={onForget}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-ink-soft underline underline-offset-4"
            >
              Forget my saved answers
            </button>
          </div>
        ) : (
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
            <p className="mt-2 text-sm text-ink-soft">It goes on your IDs, signed in cursive.</p>
            <button type="submit" disabled={!name} className="clay-btn btn-primary mt-6 w-full">
              <Sparkles className="h-5 w-5" /> Find my animal
            </button>
            {saved && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setFresh(false)}
                  className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-1 font-semibold text-ink-soft underline-offset-4 hover:underline"
                >
                  <Back className="h-4 w-4" /> Use my previous answers instead
                </button>
              </div>
            )}
          </form>
        )}
        <p className="mt-5 text-sm text-ink-soft">
          No sign-up. Your photo is only used to paint your portraits, then forgotten. Your answers are remembered on this
          device only, never on our servers, so you can reuse them next time.
        </p>
      </div>
      {FLOATERS.map((position, i) => (
        <Paw key={i} className={`pointer-events-none absolute z-10 animate-bob ${position}`} />
      ))}
    </section>
  );
}
