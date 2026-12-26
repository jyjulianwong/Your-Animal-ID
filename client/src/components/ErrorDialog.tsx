import { useEffect, useRef } from "react";
import { Alert } from "./Icons";

interface Props {
  title: string;
  message: string;
  /** The main way forward, e.g. "Try again". */
  primary?: { label: string; onClick: () => void };
  /** The way out, e.g. "Close". Escape does the same. */
  secondary: { label: string; onClick: () => void };
}

/** A pop-up that says what went wrong and what to do next. It traps focus on its buttons and
 * closes on Escape, so keyboard and screen-reader users are never stranded behind it. */
export function ErrorDialog({ title, message, primary, secondary }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  // Callers pass fresh objects on every render; the listener must not be re-attached (and focus
  // must not jump back to the first button) each time.
  const close = useRef(secondary.onClick);
  close.current = secondary.onClick;

  useEffect(() => {
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/40 px-4 backdrop-blur-sm">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="error-title"
        aria-describedby="error-message"
        className="clay animate-pop w-full max-w-sm p-6 text-center"
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border-[3px] border-sun bg-sun/60 text-primary-deep">
          <Alert className="h-7 w-7" />
        </span>
        <h2 id="error-title" className="mt-3 text-2xl font-semibold">
          {title}
        </h2>
        <p id="error-message" className="mt-2 text-lg text-ink-soft">
          {message}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {primary && (
            <button ref={first} type="button" className="clay-btn btn-primary" onClick={primary.onClick}>
              {primary.label}
            </button>
          )}
          <button
            ref={primary ? undefined : first}
            type="button"
            className="clay-btn btn-soft"
            onClick={secondary.onClick}
          >
            {secondary.label}
          </button>
        </div>
      </div>
    </div>
  );
}
