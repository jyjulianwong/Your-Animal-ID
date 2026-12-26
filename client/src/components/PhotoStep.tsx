import { useRef, useState } from "react";
import { preparePhoto } from "../lib/image";
import type { Photo } from "../lib/types";
import { Back, Camera, ImageUp, Sparkles } from "./Icons";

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

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      onPhoto(await preparePhoto(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "That photo didn’t work. Try another.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-xl flex-1 px-4 py-6" aria-labelledby="photo-title">
      <div className="clay animate-pop p-5 text-center sm:p-8">
        <h2 id="photo-title" className="text-3xl font-semibold">
          Now, a selfie, {nickname}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-lg text-ink-soft">
          We’ll put you in a portrait next to your animal. A clear, well-lit photo of just your face
          works best.
        </p>

        <div className="mx-auto mt-6 grid aspect-[3/4] w-56 place-items-center overflow-hidden rounded-[32px] border-[3px] border-dashed border-peach bg-cream sm:w-64">
          {photo ? (
            <img src={photo.url} alt="Your selfie" className="h-full w-full object-cover" />
          ) : (
            <Camera className="h-14 w-14 text-primary-deep/70" />
          )}
        </div>

        <input
          ref={library}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Upload a photo"
          tabIndex={-1}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={selfie}
          type="file"
          accept="image/*"
          capture="user"
          className="sr-only"
          aria-label="Take a selfie"
          tabIndex={-1}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" className="clay-btn btn-soft" onClick={() => library.current?.click()} disabled={busy}>
            <ImageUp className="h-5 w-5" /> {photo ? "Choose another" : "Upload a photo"}
          </button>
          <button type="button" className="clay-btn btn-soft" onClick={() => selfie.current?.click()} disabled={busy}>
            <Camera className="h-5 w-5" /> Take a selfie
          </button>
        </div>

        {error && (
          <p role="alert" className="mt-4 font-semibold text-red-700">
            {error}
          </p>
        )}

        <button type="button" className="clay-btn btn-primary mt-7 w-full" disabled={!photo || busy} onClick={onContinue}>
          <Sparkles className="h-5 w-5" /> Reveal my animal
        </button>
        <button type="button" onClick={onBack} className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-1 font-semibold text-ink-soft underline-offset-4 hover:underline">
          <Back className="h-4 w-4" /> Back to the questions
        </button>

        <p className="mt-4 text-sm text-ink-soft">
          Your photo is sent once to Google’s Gemini to paint the portrait. We don’t keep it, and
          the original never leaves your device: only a shrunken copy, with its location data
          removed, is used.
        </p>
      </div>
    </section>
  );
}
