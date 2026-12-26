import { useEffect, useRef } from "react";
import type { Kind, Photo, Result } from "../lib/types";
import { Back, Redo } from "./Icons";
import { type Card, KIND_TEXT, MatchCard } from "./MatchCard";

export type { Card };

interface Props {
  nickname: string;
  result: Result;
  photo: Photo;
  cards: Partial<Record<Kind, Card>>;
  onCard: (kind: Kind, card: Card) => void;
  onForbidden: () => void;
  /** Back to the photo step, keeping the answers and the results. */
  onChangePhoto: () => void;
  onRestart: () => void;
}

export function ResultView({
  nickname,
  result,
  photo,
  cards,
  onCard,
  onForbidden,
  onChangePhoto,
  onRestart,
}: Props) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const jump = (kind: Kind) =>
    document
      .getElementById(`match-${kind}`)
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });

  return (
    <section className="mx-auto w-full max-w-6xl flex-1 px-4 py-6" aria-labelledby="result-title">
      <div className="mx-auto max-w-xl text-center">
        <p className="font-display text-lg font-medium text-primary-deep">{nickname}, you are…</p>
        <h2
          id="result-title"
          ref={heading}
          tabIndex={-1}
          className="mt-1 text-balance text-3xl font-semibold leading-tight outline-none sm:text-5xl"
        >
          Three matches, one you
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" className="clay-btn btn-soft !px-3 !text-base" onClick={onChangePhoto}>
            <Back className="h-5 w-5 shrink-0" /> Change photo
          </button>
          <button type="button" className="clay-btn btn-soft !px-3 !text-base" onClick={onRestart}>
            <Redo className="h-5 w-5 shrink-0" /> Start over
          </button>
        </div>

        <nav aria-label="Jump to a result" className="mt-4 flex justify-center gap-2 lg:hidden">
          {result.matches.map((m) => (
            <button
              key={m.kind}
              type="button"
              onClick={() => jump(m.kind)}
              className="min-h-[44px] cursor-pointer rounded-full border-[3px] border-peach bg-white px-4 font-display text-base font-medium"
            >
              {KIND_TEXT[m.kind].short}
            </button>
          ))}
        </nav>
      </div>

      <div className="mt-6 grid gap-12 lg:grid-cols-3 lg:gap-8">
        {result.matches.map((match, i) => (
          <MatchCard
            key={match.kind}
            nickname={nickname}
            match={match}
            photo={photo}
            card={cards[match.kind] ?? null}
            delayMs={i * 350}
            onCard={onCard}
            onForbidden={onForbidden}
          />
        ))}
      </div>
    </section>
  );
}
