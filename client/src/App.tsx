import { useCallback, useEffect, useState } from "react";
import { ApiError, analyze, getQuestions } from "./lib/api";
import type { Answers, Photo, Question, Result } from "./lib/types";
import { Forbidden } from "./components/Forbidden";
import { Header } from "./components/Header";
import { Paw, Redo } from "./components/Icons";
import { PhotoStep } from "./components/PhotoStep";
import { Quiz } from "./components/Quiz";
import { ResultView } from "./components/ResultView";
import { Welcome } from "./components/Welcome";

type Step = "welcome" | "quiz" | "photo" | "analysing" | "result";

/** Everything lives in memory: closing or reloading the page forgets it all, by design. */
export function App() {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState<Step>("welcome");
  const [nickname, setNickname] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  // The first request doubles as the access check: a refused visitor sees only the 403.
  useEffect(() => {
    setLoadError("");
    getQuestions().then(setQuestions, (e: unknown) => {
      if (e instanceof ApiError && e.forbidden) setForbidden(true);
      else setLoadError(e instanceof Error ? e.message : "Something went wrong.");
    });
  }, [loadAttempt]);

  const onForbidden = useCallback(() => setForbidden(true), []);

  const restart = () => {
    setStep("welcome");
    setAnswers({});
    setPhoto(null);
    setResult(null);
    setError("");
  };

  const reveal = async () => {
    setStep("analysing");
    setError("");
    try {
      setResult(await analyze(nickname, answers));
      setStep("result");
    } catch (e) {
      if (e instanceof ApiError && e.forbidden) return setForbidden(true);
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setStep("photo");
    }
  };

  if (forbidden) return <Forbidden />;

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 flex-col">
        {!questions ? (
          <div className="grid flex-1 place-items-center px-4 text-center" role="status">
            {loadError ? (
              <div>
                <p className="text-lg font-semibold">{loadError}</p>
                <button type="button" className="clay-btn btn-primary mt-4" onClick={() => setLoadAttempt((n) => n + 1)}>
                  <Redo className="h-5 w-5" /> Try again
                </button>
              </div>
            ) : (
              <Paw className="h-14 w-14 animate-bob text-primary" />
            )}
          </div>
        ) : (
          <>
            {step === "welcome" && (
              <Welcome
                onStart={(name) => {
                  setNickname(name);
                  setStep("quiz");
                }}
              />
            )}
            {step === "quiz" && (
              <Quiz
                questions={questions}
                answers={answers}
                onAnswer={(id, choice) => setAnswers((a) => ({ ...a, [id]: choice }))}
                onFinish={() => setStep("photo")}
                onBack={() => setStep("welcome")}
              />
            )}
            {(step === "photo" || step === "analysing") && (
              <>
                <PhotoStep
                  nickname={nickname}
                  photo={photo}
                  onPhoto={setPhoto}
                  onContinue={() => void reveal()}
                  onBack={() => setStep("quiz")}
                />
                {error && (
                  <p role="alert" className="mx-auto -mt-2 mb-6 max-w-xl px-4 text-center font-semibold text-red-700">
                    {error}
                  </p>
                )}
              </>
            )}
            {step === "result" && result && photo && (
              <ResultView
                nickname={nickname}
                result={result}
                photo={photo}
                onForbidden={onForbidden}
                onRestart={restart}
              />
            )}
          </>
        )}
      </main>
      <footer className="px-4 py-5 text-center text-sm text-ink-soft">
        Your Animal ID is an Alpha build, made for fun. Portraits are AI-generated.
      </footer>
      {step === "analysing" && (
        <div className="fixed inset-0 z-10 grid place-items-center bg-cream/85 backdrop-blur-sm" role="status">
          <div className="clay animate-pop p-8 text-center">
            <Paw className="mx-auto h-16 w-16 animate-bob text-primary" />
            <p className="mt-3 font-display text-2xl font-medium">Sniffing out your animal…</p>
          </div>
        </div>
      )}
    </div>
  );
}
