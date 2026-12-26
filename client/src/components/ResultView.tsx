import { useEffect, useRef, useState } from "react";
import { ApiError, makePortrait } from "../lib/api";
import { fileName, renderCard, toBlob } from "../lib/card";
import type { Photo, Result } from "../lib/types";
import { Download, Paw, Redo, Share } from "./Icons";

interface Props {
  nickname: string;
  result: Result;
  photo: Photo;
  onForbidden: () => void;
  onRestart: () => void;
}

type Stage =
  | { kind: "painting" }
  | { kind: "failed"; message: string; canRetry: boolean }
  | { kind: "ready"; url: string; blob: Blob };

const WAIT_LINES = [
  "Warming up the studio lights…",
  "Persuading the animal to sit still…",
  "Brushing out some fur…",
  "Finding your good side…",
  "Almost ready for the close-up…",
];

export function ResultView({ nickname, result, photo, onForbidden, onRestart }: Props) {
  const [stage, setStage] = useState<Stage>({ kind: "painting" });
  const [attempt, setAttempt] = useState(0);
  const [line, setLine] = useState(0);
  const urlRef = useRef<string>();

  useEffect(() => {
    let cancelled = false;
    setStage({ kind: "painting" });
    (async () => {
      try {
        const portrait = await makePortrait(result, photo);
        const canvas = await renderCard({
          portraitUrl: `data:${portrait.mime_type};base64,${portrait.data}`,
          nickname,
          animalName: result.animal_name,
          title: result.title,
        });
        const blob = await toBlob(canvas);
        if (cancelled) return;
        urlRef.current = URL.createObjectURL(blob);
        setStage({ kind: "ready", url: urlRef.current, blob });
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.forbidden) return onForbidden();
        const retry = !(e instanceof ApiError && e.code === "portrait_refused");
        setStage({
          kind: "failed",
          message: e instanceof Error ? e.message : "Something went wrong.",
          canRetry: retry,
        });
      }
    })();
    return () => {
      cancelled = true;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [attempt, result, photo, nickname, onForbidden]);

  useEffect(() => {
    if (stage.kind !== "painting") return;
    const id = window.setInterval(() => setLine((n) => (n + 1) % WAIT_LINES.length), 3500);
    return () => window.clearInterval(id);
  }, [stage.kind]);

  const download = () => {
    if (stage.kind !== "ready") return;
    const link = document.createElement("a");
    link.href = stage.url;
    link.download = fileName(nickname);
    link.click();
  };

  const share = async () => {
    if (stage.kind !== "ready") return;
    const file = new File([stage.blob], fileName(nickname), { type: "image/png" });
    try {
      await navigator.share({ files: [file], title: `${nickname} is a ${result.animal_name}` });
    } catch {
      // Cancelled, or not allowed: nothing to do.
    }
  };

  const canShare =
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    stage.kind === "ready" &&
    navigator.canShare({ files: [new File([stage.blob], "id.png", { type: "image/png" })] });

  return (
    <section className="mx-auto w-full max-w-5xl flex-1 px-4 py-6" aria-labelledby="result-title">
      <div className="grid items-start gap-6 md:grid-cols-[1fr_minmax(0,22rem)] lg:gap-10">
        <div className="clay animate-pop order-2 p-5 sm:p-8 md:order-1">
          <p className="font-display text-lg font-medium text-primary-deep">{nickname}, you are…</p>
          <h2 id="result-title" className="mt-1 text-4xl font-semibold leading-tight sm:text-5xl">
            {result.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed">{result.description}</p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Your strengths">
            {result.strengths.map((s) => (
              <li key={s} className="rounded-full border-[3px] border-peach bg-cream px-4 py-1.5 font-semibold">
                {s}
              </li>
            ))}
          </ul>
          <p className="mt-5 rounded-2xl bg-sun/60 px-4 py-3 font-semibold">
            Quirk alert: <span className="font-medium">{result.quirk}</span>
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button type="button" className="clay-btn btn-accent" onClick={download} disabled={stage.kind !== "ready"}>
              <Download className="h-5 w-5" /> Download my ID
            </button>
            {canShare && (
              <button type="button" className="clay-btn btn-soft" onClick={() => void share()}>
                <Share className="h-5 w-5" /> Share
              </button>
            )}
            <button type="button" className="clay-btn btn-soft" onClick={onRestart}>
              <Redo className="h-5 w-5" /> Start over
            </button>
          </div>
        </div>

        <div className="order-1 mx-auto w-full max-w-sm md:order-2" aria-live="polite">
          {stage.kind === "ready" && (
            <img
              src={stage.url}
              alt={`${nickname}’s Animal ID: a portrait of ${nickname} with a ${result.animal_name.toLowerCase()}`}
              className="animate-pop w-full rotate-1 rounded-sm shadow-[0_18px_40px_rgba(124,45,18,0.28)]"
              width={1200}
              height={1740}
            />
          )}
          {stage.kind === "painting" && (
            <div
              className="clay grid aspect-[1200/1740] place-items-center p-6 text-center"
              role="status"
            >
              <div>
                <Paw className="mx-auto h-16 w-16 animate-bob text-primary" />
                <p className="mt-4 font-display text-xl font-medium">Painting your portrait</p>
                <p className="mt-1 text-ink-soft">{WAIT_LINES[line]}</p>
                <p className="mt-3 text-sm text-ink-soft">This takes about 20 seconds.</p>
              </div>
            </div>
          )}
          {stage.kind === "failed" && (
            <div className="clay grid aspect-[1200/1740] place-items-center p-6 text-center" role="alert">
              <div>
                <p className="font-display text-xl font-medium">Oh no, the portrait fell through</p>
                <p className="mt-2 text-ink-soft">{stage.message}</p>
                {stage.canRetry ? (
                  <button type="button" className="clay-btn btn-primary mt-5" onClick={() => setAttempt((n) => n + 1)}>
                    <Redo className="h-5 w-5" /> Try again
                  </button>
                ) : (
                  <button type="button" className="clay-btn btn-primary mt-5" onClick={onRestart}>
                    <Redo className="h-5 w-5" /> Use a different photo
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
