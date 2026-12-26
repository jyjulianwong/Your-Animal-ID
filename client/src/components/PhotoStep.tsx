import { useEffect, useRef, useState } from "react";
import { preparePhoto } from "../lib/image";
import type { Photo } from "../lib/types";
import { Alert, Back, Camera, ImageUp, Sparkles } from "./Icons";

interface Props {
  nickname: string;
  photo: Photo | null;
  onPhoto: (photo: Photo | null) => void;
  onContinue: () => void;
  onBack: () => void;
}

export function PhotoStep({ nickname, photo, onPhoto, onContinue, onBack }: Props) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const library = useRef<HTMLInputElement>(null);
  const selfie = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      onPhoto(await preparePhoto(file));
    } catch (e) {
      // The earlier photo, if any, stays: a bad pick never throws away a good one.
      setError(e instanceof Error ? e.message : "That photo didn’t work. Try another.");
    } finally {
      setBusy(false);
    }
  };

  const onFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    void pick(event.target.files?.[0]);
    event.target.value = "";
  };

  return (
    <section className="mx-auto w-full max-w-xl flex-1 px-4 py-6" aria-labelledby="photo-title">
      <div className="clay animate-pop p-4 text-center min-[360px]:p-5 sm:p-8">
        <h2
          id="photo-title"
          ref={heading}
          tabIndex={-1}
          className="text-balance text-3xl font-semibold outline-none"
        >
          Now, a selfie, {nickname}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-balance text-lg text-ink-soft">
          A clear, well-lit photo of just your face works best.
        </p>

        <div className="mx-auto mt-5 grid aspect-[3/4] w-40 place-items-center overflow-hidden rounded-[28px] border-[3px] border-dashed border-peach bg-cream sm:w-56">
          {photo ? (
            <img src={photo.url} alt="Your selfie" className="h-full w-full object-cover" />
          ) : (
            <Camera className="h-12 w-12 text-primary-deep/70" />
          )}
        </div>

        <input
          ref={library}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Upload a photo"
          tabIndex={-1}
          onChange={onFile}
        />
        <input
          ref={selfie}
          type="file"
          accept="image/*"
          capture="user"
          className="sr-only"
          aria-label="Take a selfie"
          tabIndex={-1}
          onChange={onFile}
        />

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            className="clay-btn btn-soft !flex-col !gap-1 !rounded-3xl !px-2 !py-3 !text-base"
            onClick={() => library.current?.click()}
            disabled={busy}
          >
            <ImageUp className="h-6 w-6" /> {photo ? "Choose another" : "Upload a photo"}
          </button>
          <button
            type="button"
            className="clay-btn btn-soft !flex-col !gap-1 !rounded-3xl !px-2 !py-3 !text-base"
            onClick={() => selfie.current?.click()}
            disabled={busy}
          >
            <Camera className="h-6 w-6" /> Take a selfie
          </button>
        </div>

        <div aria-live="polite" className="min-h-[1.5rem]">
          {busy && <p className="mt-3 font-semibold text-ink-soft">Getting your photo ready…</p>}
          {error && (
            <p
              role="alert"
              className="mt-3 flex items-start justify-center gap-2 rounded-2xl bg-red-50 px-3 py-2 text-left font-semibold text-red-800"
            >
              <Alert className="mt-0.5 h-5 w-5 shrink-0" /> {error}
            </p>
          )}
        </div>

        <button
          type="button"
          className="clay-btn btn-primary mt-4 w-full"
          disabled={!photo || busy}
          onClick={onContinue}
        >
          <Sparkles className="h-5 w-5" /> Reveal my animal
        </button>
        {!photo && !busy && <p className="mt-2 text-sm text-ink-soft">Add a photo to continue.</p>}
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-1 font-semibold text-ink-soft underline-offset-4 hover:underline"
        >
          <Back className="h-4 w-4" /> Back to the questions
        </button>

        <p className="mt-3 text-sm text-ink-soft">
          Your photo helps pick your animals and is sent to Google’s Gemini to paint your three
          portraits, and isn’t kept. Only a shrunken copy, without its location data, leaves your device.
        </p>
      </div>
    </section>
  );
}
