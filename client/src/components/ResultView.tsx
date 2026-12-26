import { useEffect, useRef, useState } from "react";
import { type ApiError, makePortrait, toApiError } from "../lib/api";
import { fileName, renderCard, toBlob } from "../lib/card";
import type { Photo, Result } from "../lib/types";
import { Alert, Back, Download, Paw, Redo, Share } from "./Icons";

/** A finished card. Kept by the app, so going back and forward never paints it twice. */
export interface Card {
  url: string;
  blob: Blob;
}

interface Props {
  nickname: string;
  result: Result;
  photo: Photo;
  card: Card | null;
  onCard: (card: Card) => void;
  onForbidden: () => void;
  /** Back to the photo step, keeping the answers and the animal. */
  onChangePhoto: () => void;
  onRestart: () => void;
}

type Stage =
  | { kind: "painting" }
  | { kind: "failed"; error: ApiError }
  | { kind: "ready"; card: Card };

const WAIT_LINES = [
  "Warming up the studio lights…",
  "Persuading the animal to sit still…",
  "Brushing out some fur…",
  "Finding your good side…",
  "Almost ready for the close-up…",
];

export function ResultView({
  nickname,
  result,
  photo,
  card,
  onCard,
  onForbidden,
  onChangePhoto,
  onRestart,
}: Props) {
  const [stage, setStage] = useState<Stage>(card ? { kind: "ready", card } : { kind: "painting" });
  const [attempt, setAttempt] = useState(0);
  const [line, setLine] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (card) {
      setStage({ kind: "ready", card });
      return;
    }
    const controller = new AbortController();
    setStage({ kind: "painting" });
    const run = async () => {
      try {
        const portrait = await makePortrait(result, photo, controller.signal);
        const canvas = await renderCard({
          portraitUrl: `data:${portrait.mime_type};base64,${portrait.data}`,
          nickname,
          animalName: result.animal_name,
          title: result.title,
        });
        const blob = await toBlob(canvas);
        if (controller.signal.aborted) return;
        onCard({ url: URL.createObjectURL(blob), blob });
      } catch (e) {
        const error = toApiError(e);
        if (controller.signal.aborted || error.cancelled) return;
        if (error.forbidden) return onForbidden();
        setStage({ kind: "failed", error });
      }
    };
    // Started on the next tick, so a mount that is immediately undone (React's development
    // double-run, or a quick Back) never sends, and never pays for, a request.
    const timer = window.setTimeout(() => void run(), 0);
    // Leaving (or a retry) cancels the request instead of letting it finish unseen.
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // `card` is a dependency so that a finished card, handed back by the app, shows at once.
  }, [attempt, card, result, photo, nickname, onCard, onForbidden]);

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
    link.download = fileName(nickname);
    link.click();
  };

  const share = async () => {
    if (!ready) return;
    const file = new File([ready.blob], fileName(nickname), { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: `${nickname} is a ${result.animal_name}` });
    } catch {
      // Cancelled, or not allowed: nothing to do.
    }
  };

  const canShare =
    ready !== null &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File([ready.blob], "id.png", { type: "image/png" })] });

  // The same buttons sit under the picture on a phone and under the text on a wide screen.
  const actions = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          className="clay-btn btn-accent flex-1"
          onClick={download}
          disabled={!ready}
        >
          <Download className="h-5 w-5" /> Download my ID
        </button>
        {canShare && (
          <button type="button" className="clay-btn btn-soft flex-1" onClick={() => void share()}>
            <Share className="h-5 w-5" /> Share
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="clay-btn btn-soft !px-3 !text-base" onClick={onChangePhoto}>
          <Back className="h-5 w-5 shrink-0" /> Change photo
        </button>
        <button type="button" className="clay-btn btn-soft !px-3 !text-base" onClick={onRestart}>
          <Redo className="h-5 w-5 shrink-0" /> Start over
        </button>
      </div>
    </div>
  );

  return (
    <section className="mx-auto w-full max-w-5xl flex-1 px-4 py-6" aria-labelledby="result-title">
      <div className="grid items-start gap-6 md:grid-cols-[1fr_minmax(0,22rem)] lg:gap-10">
        <div className="clay animate-pop order-2 p-5 sm:p-8 md:order-1">
          <p className="font-display text-lg font-medium text-primary-deep">{nickname}, you are…</p>
          <h2
            id="result-title"
            ref={heading}
            tabIndex={-1}
            className="mt-1 text-4xl font-semibold leading-tight outline-none sm:text-5xl"
          >
            {result.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed">{result.description}</p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Your strengths">
            {result.strengths.map((s) => (
              <li
                key={s}
                className="rounded-full border-[3px] border-peach bg-cream px-4 py-1.5 font-semibold"
              >
                {s}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-2xl bg-sun/60 px-4 py-3 font-semibold">
            Quirk alert: <span className="font-medium">{result.quirk}</span>
          </p>
          <div className="mt-7 hidden md:block">{actions}</div>
        </div>

        <div className="order-1 mx-auto w-full max-w-sm md:order-2">
          <div aria-live="polite">
            {ready && (
              <img
                src={ready.url}
                alt={`${nickname}’s Animal ID: a portrait of ${nickname} with a ${result.animal_name.toLowerCase()}`}
                className="animate-pop w-full rotate-1 rounded-sm shadow-[0_18px_40px_rgba(124,45,18,0.28)]"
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
                  <p className="mt-4 font-display text-xl font-medium">Painting your portrait</p>
                  <p className="mt-1 text-ink-soft">{WAIT_LINES[line]}</p>
                  <p className="mt-3 text-sm text-ink-soft">
                    This takes about 20 seconds. Meet your animal below while you wait.
                  </p>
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
                    Your result below is safe: only the picture is missing.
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
                      Use “Change photo” below to pick a different one.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="mt-5 md:hidden">{actions}</div>
        </div>
      </div>
    </section>
  );
}
