import { useEffect, useRef, useState } from "react";
import type { Answers, Question } from "../lib/types";
import { Back } from "./Icons";

interface Props {
  questions: Question[];
  answers: Answers;
  onAnswer: (id: string, choice: number) => void;
  onFinish: () => void;
  onBack: () => void;
}

const ADVANCE_MS = 260;

export function Quiz({ questions, answers, onAnswer, onFinish, onBack }: Props) {
  // Start at the first unanswered question, so coming back from a later step lands sensibly.
  const [index, setIndex] = useState(() =>
    Math.max(0, Math.min(questions.length - 1, questions.findIndex((q) => !(q.id in answers)))),
  );
  const timer = useRef<number>();
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const chosen = answers[question.id];

  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Move focus to the new question so keyboard and screen-reader users follow along.
  useEffect(() => heading.current?.focus(), [index]);

  const choose = (choice: number) => {
    onAnswer(question.id, choice);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (index === questions.length - 1) onFinish();
      else setIndex(index + 1);
    }, ADVANCE_MS);
  };

  const back = () => {
    window.clearTimeout(timer.current);
    if (index === 0) onBack();
    else setIndex(index - 1);
  };

  return (
    <section className="mx-auto w-full max-w-xl flex-1 px-4 py-6" aria-labelledby="question">
      <div className="mb-5 flex items-center gap-3">
        <button type="button" onClick={back} className="clay-btn btn-soft !min-h-[44px] !px-3" aria-label="Previous question">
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
        <span className="min-w-[3.5rem] text-right font-display text-lg font-medium">
          {index + 1}/{questions.length}
        </span>
      </div>

      <div key={question.id} className="clay animate-pop p-5 sm:p-8">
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

const STEP_LABELS = ["Strongly the left", "Somewhat the left", "In the middle", "Somewhat the right", "Strongly the right"];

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
      <div className="mt-4 flex items-center justify-between gap-2" role="radiogroup" aria-labelledby="question">
        {STEP_LABELS.map((label, i) => {
          const size = ["!h-14 !w-14", "!h-12 !w-12", "!h-11 !w-11", "!h-12 !w-12", "!h-14 !w-14"][i];
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={chosen === i}
              aria-label={`${label}: ${i < 2 ? question.left : i > 2 ? question.right : "between the two"}`}
              onClick={() => onChoose(i)}
              className={`option !min-h-0 !justify-center !rounded-full !p-0 ${size}`}
            >
              <span className="sr-only">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
