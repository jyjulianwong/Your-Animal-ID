import { useEffect, useState } from "react";
import { type ApiError, makePortrait, toApiError } from "../lib/api";
import { CARD_LABELS, fileName, renderCard, toBlob } from "../lib/card";
import type { Match, Photo } from "../lib/types";
import { Alert, Download, Paw, Redo, Share } from "./Icons";

/** A finished card. Kept by the app, so going back and forth never paints it twice. */
export interface Card {
  url: string;
  blob: Blob;
}

export const KIND_TEXT = {
  animal: { chip: "Your animal", short: "Animal", id: "animal ID", alt: "Animal ID" },
  dog: { chip: "Your dog breed", short: "Dog breed", id: "dog ID", alt: "Dog ID" },
  cat: { chip: "Your cat breed", short: "Cat breed", id: "cat ID", alt: "Cat ID" },
} as const;

interface Props {
  nickname: string;
  match: Match;
  photo: Photo;
  card: Card | null;
  /** Wait this long before asking for the portrait, so the three don't all start at once. */
  delayMs: number;
  /** Must be stable (not re-created each render), or the portrait request would restart. */
  onCard: (kind: Match["kind"], card: Card) => void;
  onForbidden: () => void;
}

type Stage =
  | { kind: "painting" }
  | { kind: "failed"; error: ApiError }
  | { kind: "ready"; card: Card };

const WAIT_LINES = [
  "Warming up the studio lights…",
  "Persuading them to sit still…",
  "Brushing out some fur…",
  "Finding your good side…",
  "Almost ready for the close-up…",
];

export function MatchCard({ nickname, match, photo, card, delayMs, onCard, onForbidden }: Props) {
  const [stage, setStage] = useState<Stage>(card ? { kind: "ready", card } : { kind: "painting" });
  const [attempt, setAttempt] = useState(0);
  const [line, setLine] = useState(0);
  const text = KIND_TEXT[match.kind];

  useEffect(() => {
    if (card) {
      setStage({ kind: "ready", card });
      return;
    }
    const controller = new AbortController();
    setStage({ kind: "painting" });
    const run = async () => {
      try {
        const portrait = await makePortrait(match, photo, controller.signal);
        const canvas = await renderCard({
          portraitUrl: `data:${portrait.mime_type};base64,${portrait.data}`,
          nickname,
          label: CARD_LABELS[match.kind],
          animalName: match.name,
          title: match.title,
        });
        const blob = await toBlob(canvas);
        if (controller.signal.aborted) return;
        onCard(match.kind, { url: URL.createObjectURL(blob), blob });
      } catch (e) {
        const error = toApiError(e);
        if (controller.signal.aborted || error.cancelled) return;
        if (error.forbidden) return onForbidden();
        setStage({ kind: "failed", error });
      }
    };
    // Started a moment later (and not at all if this mount is immediately undone, as in React's
    // development double-run or a quick Back), so a request is never sent, or paid for, unseen.
    const timer = window.setTimeout(() => void run(), delayMs);
    // Leaving (or a retry) cancels the request instead of letting it finish unseen.
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt, card, match, photo, nickname, delayMs, onCard, onForbidden]);

  useEffect(() => {
    if (stage.kind !== "painting") return;
    const id = window.setInterval(() => setLine((n) => (n + 1) % WAIT_LINES.length), 3500);
    return () => window.clearInterval(id);
  }, [stage.kind]);

  const ready = stage.kind === "ready" ? stage.card : null;

  const download = () => {
    if (!ready) return;
    const link = document.createElement("a");
    link.href = ready.url;
    link.download = fileName(nickname, match.kind);
    link.click();
  };

  const share = async () => {
    if (!ready) return;
    const file = new File([ready.blob], fileName(nickname, match.kind), { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: `${nickname}: ${match.name}` });
    } catch {
      // Cancelled, or not allowed: nothing to do.
    }
  };

  const canShare =
    ready !== null &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([ready.blob], "id.png", { type: "image/png" })] });

  return (
    <article id={`match-${match.kind}`} className="scroll-mt-4" aria-labelledby={`title-${match.kind}`}>
      <p className="mb-3 text-center">
        <span className="inline-block rounded-full border-[3px] border-primary-shade bg-primary px-4 py-1 font-display text-base font-semibold text-[#0F172A]">
          {text.chip}
        </span>
      </p>

      <div className="mx-auto w-full max-w-sm">
        <div aria-live="polite">
          {ready && (
            <img
              src={ready.url}
              alt={`${nickname}’s ${text.alt}: a portrait of ${nickname} with a ${match.name.toLowerCase()}`}
              className="animate-pop w-full rounded-sm shadow-[0_18px_40px_rgba(124,45,18,0.28)]"
              width={1200}
              height={1740}
            />
          )}
          {stage.kind === "painting" && (
            <div
              className="clay grid aspect-[4/5] place-items-center p-6 text-center md:aspect-[1200/1740]"
              role="status"
            >
              <div>
                <Paw className="mx-auto h-16 w-16 animate-bob text-primary" />
                <p className="mt-4 font-display text-xl font-medium">
                  Painting your {text.short.toLowerCase()} portrait
                </p>
                <p className="mt-1 text-ink-soft">{WAIT_LINES[line]}</p>
                <p className="mt-3 text-sm text-ink-soft">About 20 seconds. Read all about it below.</p>
              </div>
            </div>
          )}
          {stage.kind === "failed" && (
            <div
              className="clay grid aspect-[4/5] place-items-center p-6 text-center md:aspect-[1200/1740]"
              role="alert"
            >
              <div>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border-[3px] border-sun bg-sun/60 text-primary-deep">
                  <Alert className="h-7 w-7" />
                </span>
                <p className="mt-3 font-display text-xl font-medium">{stage.error.title}</p>
                <p className="mt-2 text-ink-soft">{stage.error.message}</p>
                <p className="mt-2 text-sm text-ink-soft">
                  Your {text.short.toLowerCase()} result below is safe: only the picture is missing.
                </p>
                {stage.error.retryable && (
                  <button
                    type="button"
                    className="clay-btn btn-primary mt-5"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    <Redo className="h-5 w-5" /> Try again
                  </button>
                )}
                {stage.error.photoProblem && (
                  <p className="mt-3 font-semibold">
                    Use “Change photo” at the top to pick a different one.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            className="clay-btn btn-accent flex-1 !px-4"
            onClick={download}
            disabled={!ready}
          >
            <Download className="h-5 w-5 shrink-0" /> Download {text.id}
          </button>
          {canShare && (
            <button type="button" className="clay-btn btn-soft !px-4" onClick={() => void share()}>
              <Share className="h-5 w-5" /> Share
            </button>
          )}
        </div>
      </div>

      <div className="clay mt-6 p-5 sm:p-6">
        <h3
          id={`title-${match.kind}`}
          className="text-3xl font-semibold leading-tight sm:text-4xl"
        >
          {match.title}
        </h3>
        <p className="mt-1 font-display text-lg font-medium text-primary-deep">{match.name}</p>
        <p className="mt-3 text-lg leading-relaxed">{match.description}</p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={`Your ${text.short.toLowerCase()} strengths`}>
          {match.strengths.map((s) => (
            <li
              key={s}
              className="rounded-full border-[3px] border-peach bg-cream px-3.5 py-1 font-semibold"
            >
              {s}
            </li>
          ))}
        </ul>
        <p className="mt-4 rounded-2xl bg-sun/60 px-4 py-3 font-semibold">
          Quirk alert: <span className="font-medium">{match.quirk}</span>
        </p>
      </div>
    </article>
  );
}
