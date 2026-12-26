import { useEffect, useRef } from "react";
import type { Answers, Question } from "../lib/types";
import { Back, Forward } from "./Icons";

interface Props {
  questions: Question[];
  answers: Answers;
  /** Which question is showing. Owned by the app so the browser's own Back button works. */
  index: number;
  onAnswer: (id: string, choice: number) => void;
  /** Go to question `i` (a new history entry). */
  onGo: (i: number) => void;
  onFinish: () => void;
  /** One step back, which from the first question leaves the quiz. */
  onBack: () => void;
}

const ADVANCE_MS = 260;

export function Quiz({ questions, answers, index, onAnswer, onGo, onFinish, onBack }: Props) {
  const timer = useRef<number>();
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const chosen = answers[question.id];
  const last = index === questions.length - 1;
  const answered = chosen !== undefined;

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);
  // Move focus to the new question so keyboard and screen-reader users follow along.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  const next = () => {
    window.clearTimeout(timer.current);
    if (last) onFinish();
    else onGo(index + 1);
  };

  const choose = (choice: number) => {
    onAnswer(question.id, choice);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(next, ADVANCE_MS);
  };

  const back = () => {
    window.clearTimeout(timer.current);
    onBack();
  };

  return (
    <section className="mx-auto w-full max-w-xl flex-1 px-4 py-6" aria-labelledby="question">
      <div className="mb-5 flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={back}
          className="clay-btn btn-soft !min-h-[48px] !w-12 !px-0"
          aria-label={index === 0 ? "Back to the start" : "Previous question"}
        >
          <Back className="h-5 w-5" />
        </button>
        <div
          className="h-5 flex-1 overflow-hidden rounded-full border-[3px] border-peach bg-white"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={1}
          aria-valuemax={questions.length}
          aria-valuenow={index + 1}
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${((index + 1) / questions.length) * 100}%` }}
          />
        </div>
        <span className="min-w-[3rem] text-right font-display text-lg font-medium" aria-hidden="true">
          {index + 1}/{questions.length}
        </span>
        <button
          type="button"
          onClick={next}
          disabled={!answered}
          className="clay-btn btn-soft !min-h-[48px] !w-12 !px-0"
          aria-label={last ? "Continue to the photo" : "Next question"}
        >
          <Forward className="h-5 w-5" />
        </button>
      </div>

      <div key={question.id} className="clay animate-pop p-4 min-[360px]:p-5 sm:p-8">
        <h2
          id="question"
          ref={heading}
          tabIndex={-1}
          className="text-2xl font-medium leading-snug outline-none sm:text-3xl"
        >
          {question.prompt}
        </h2>

        {question.kind === "choice" ? (
          <div className="mt-6 grid gap-3" role="radiogroup" aria-labelledby="question">
            {question.options.map((label, i) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={chosen === i}
                className="option"
                onClick={() => choose(i)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <Spectrum question={question} chosen={chosen} onChoose={choose} />
        )}
      </div>
    </section>
  );
}

const STEP_LABELS = [
  "Strongly the left",
  "Somewhat the left",
  "In the middle",
  "Somewhat the right",
  "Strongly the right",
];

function Spectrum({
  question,
  chosen,
  onChoose,
}: {
  question: Question;
  chosen: number | undefined;
  onChoose: (choice: number) => void;
}) {
  return (
    <div className="mt-6">
      <div className="flex justify-between gap-4 text-base font-semibold">
        <span className="max-w-[45%]">{question.left}</span>
        <span className="max-w-[45%] text-right">{question.right}</span>
      </div>
      <div className="mt-5 flex items-center justify-between gap-2" role="radiogroup" aria-labelledby="question">
        {STEP_LABELS.map((label, i) => {
          // Sized to fit five across even on a 320 px screen, and never squeezed into ovals.
          const size = [
            "!h-12 !w-12 sm:!h-14 sm:!w-14",
            "!h-11 !w-11 sm:!h-12 sm:!w-12",
            "!h-10 !w-10 sm:!h-11 sm:!w-11",
            "!h-11 !w-11 sm:!h-12 sm:!w-12",
            "!h-12 !w-12 sm:!h-14 sm:!w-14",
          ][i];
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={chosen === i}
              aria-label={`${label}: ${i < 2 ? question.left : i > 2 ? question.right : "between the two"}`}
              onClick={() => onChoose(i)}
              className={`option !min-h-0 !flex-none !justify-center !rounded-full !p-0 ${size}`}
            >
              <span className="sr-only">{label}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 text-center text-sm text-ink-soft">Tap the circle that fits you best.</p>
    </div>
  );
}
