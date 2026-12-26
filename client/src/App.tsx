import { useCallback, useEffect, useRef, useState } from "react";
import { type ApiError, analyze, getQuestions, toApiError } from "./lib/api";
import { forget, isComplete, load, save, type Saved } from "./lib/saved";
import type { Answers, Kind, Photo, Question, Result } from "./lib/types";
import { ErrorDialog } from "./components/ErrorDialog";
import { Forbidden } from "./components/Forbidden";
import { Header } from "./components/Header";
import { Alert, Paw, Redo } from "./components/Icons";
import { PhotoStep } from "./components/PhotoStep";
import { Quiz } from "./components/Quiz";
import { type Card, ResultView } from "./components/ResultView";
import { Welcome } from "./components/Welcome";

type Step = "welcome" | "quiz" | "photo" | "result";

/** Where the person is. Every move is a browser history entry, so the phone's own Back button
 * (and swipe-back) steps through the flow instead of leaving the site. The data itself lives
 * only in memory: reloading the page forgets it all, by design. */
interface Place {
  step: Step;
  /** The question showing, on the quiz step. */
  q: number;
}

const START: Place = { step: "welcome", q: 0 };

export function App() {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [place, setPlace] = useState<Place>(START);
  const [nickname, setNickname] = useState("");
  const [answers, setAnswers] = useState<Answers>({});
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [cards, setCards] = useState<Partial<Record<Kind, Card>>>({});
  const [saved, setSaved] = useState<Saved | null>(null);
  const [analysing, setAnalysing] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const analysis = useRef<AbortController>();

  // The first request doubles as the access check: a refused visitor sees only the 403.
  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    getQuestions(controller.signal).then(
      (loaded) => {
        setSaved(load(loaded)); // answers remembered from an earlier visit, if they still fit
        setQuestions(loaded);
      },
      (e: unknown) => {
        const failure = toApiError(e);
        if (failure.cancelled) return;
        if (failure.forbidden) setForbidden(true);
        else setLoadError(failure);
      },
    );
    return () => controller.abort();
  }, [loadAttempt]);

  const onForbidden = useCallback(() => setForbidden(true), []);

  // --- Navigation ----------------------------------------------------------------------------

  const latest = useRef({ questions, nickname, answers, result });
  latest.current = { questions, nickname, answers, result };

  /** What the person may actually see, given what has been filled in so far. A history entry
   * can outlive the data (after "Start over", say), so every arrival is checked. */
  const allowed = useCallback((wanted: Place): Place => {
    const { questions: qs, nickname: name, answers: given, result: done } = latest.current;
    if (!qs || !name.trim()) return START;
    if (wanted.step === "welcome") return START;
    const firstOpen = qs.findIndex((q) => !(q.id in given));
    if (wanted.step === "quiz") {
      return { step: "quiz", q: Math.max(0, Math.min(wanted.q, qs.length - 1)) };
    }
    if (firstOpen !== -1) return { step: "quiz", q: firstOpen };
    if (wanted.step === "result" && !done) return { step: "photo", q: 0 };
    return { step: wanted.step, q: 0 };
  }, []);

  const go = useCallback((next: Place) => {
    setPlace(next);
    window.history.pushState({ yaid: next }, "");
  }, []);

  useEffect(() => {
    window.history.replaceState({ yaid: START }, "");
    const onPop = (event: PopStateEvent) => {
      analysis.current?.abort();
      const wanted = (event.state as { yaid?: Place } | null)?.yaid ?? START;
      const next = allowed(wanted);
      setPlace(next);
      if (next.step !== wanted.step || next.q !== wanted.q) {
        window.history.replaceState({ yaid: next }, "");
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [allowed]);

  // A new screen starts at its top, as a new page would.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [place.step, place.q]);

  // Each finished card's address is an object URL. They are released together, when the
  // portraits are thrown away (a new photo or new answers) or the app closes.
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const clearCards = useCallback(() => {
    for (const card of Object.values(cardsRef.current)) URL.revokeObjectURL(card.url);
    setCards({});
  }, []);
  useEffect(() => {
    return () => {
      for (const card of Object.values(cardsRef.current)) URL.revokeObjectURL(card.url);
    };
  }, []);
  const onCard = useCallback(
    (kind: Kind, card: Card) => setCards((current) => (current[kind] ? current : { ...current, [kind]: card })),
    [],
  );

  // Once every question is answered, remember the answers on this device for next time.
  useEffect(() => {
    if (!questions || !isComplete(questions, answers) || !nickname.trim()) return;
    save(questions, nickname, answers);
    setSaved(load(questions));
  }, [questions, nickname, answers]);

  // --- Actions -------------------------------------------------------------------------------

  const back = () => window.history.back();

  const start = (name: string) => {
    if (name !== nickname) {
      setResult(null);
      clearCards();
    }
    setNickname(name);
    go({ step: "quiz", q: 0 });
  };

  const answer = (id: string, choice: number) => {
    if (answers[id] !== choice) {
      // The animal depends on the answers, so a changed answer means a new result.
      setResult(null);
      clearCards();
    }
    setAnswers((a) => ({ ...a, [id]: choice }));
  };

  const changePhoto = (next: Photo | null) => {
    setPhoto(next);
    setResult(null); // the animal depends on the photo too
    clearCards();
  };

  const restart = () => {
    analysis.current?.abort();
    setAnswers({});
    setPhoto(null);
    setResult(null);
    clearCards();
    setError(null);
    go(START);
  };

  /** Skip the questions: load the remembered answers and go straight to the photo. Every
   * question goes into history on the way, exactly as if they had been answered now, so Back
   * (the phone's or the quiz's own arrow) steps through them one by one as usual. */
  const useSaved = () => {
    if (!saved || !questions) return;
    if (saved.nickname !== nickname || JSON.stringify(saved.answers) !== JSON.stringify(answers)) {
      setResult(null);
      clearCards();
    }
    setNickname(saved.nickname);
    setAnswers(saved.answers);
    for (let q = 0; q < questions.length; q++) go({ step: "quiz", q });
    go({ step: "photo", q: 0 });
  };

  const forgetSaved = () => {
    forget();
    setSaved(null);
  };

  const reveal = async () => {
    setError(null);
    if (!photo) return;
    if (result) return go({ step: "result", q: 0 }); // same answers and photo: no new call
    const controller = new AbortController();
    analysis.current = controller;
    setAnalysing(true);
    try {
      const outcome = await analyze(nickname, answers, photo, controller.signal);
      if (controller.signal.aborted) return;
      setResult(outcome);
      clearCards();
      go({ step: "result", q: 0 });
    } catch (e) {
      const failure = toApiError(e);
      if (controller.signal.aborted || failure.cancelled) return;
      if (failure.forbidden) return setForbidden(true);
      setError(failure);
    } finally {
      if (analysis.current === controller) setAnalysing(false);
    }
  };

  const cancelReveal = () => {
    analysis.current?.abort();
    setAnalysing(false);
  };

  if (forbidden) return <Forbidden />;

  const showing = questions ? allowed(place) : START;

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      <main className="flex flex-1 flex-col">
        {!questions ? (
          <div className="grid flex-1 place-items-center px-4 text-center">
            {loadError ? (
              <div role="alert" className="clay mx-auto max-w-sm p-6">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border-[3px] border-sun bg-sun/60 text-primary-deep">
                  <Alert className="h-7 w-7" />
                </span>
                <h2 className="mt-3 text-2xl font-semibold">{loadError.title}</h2>
                <p className="mt-2 text-lg text-ink-soft">{loadError.message}</p>
                <button
                  type="button"
                  className="clay-btn btn-primary mt-5 w-full"
                  onClick={() => setLoadAttempt((n) => n + 1)}
                >
                  <Redo className="h-5 w-5" /> Try again
                </button>
              </div>
            ) : (
              <div role="status">
                <Paw className="mx-auto h-14 w-14 animate-bob text-primary" />
                <p className="mt-3 text-ink-soft">Getting the questions ready…</p>
              </div>
            )}
          </div>
        ) : (
          <>
            {showing.step === "welcome" && (
              <Welcome
                initialName={nickname}
                saved={saved}
                onStart={start}
                onUseSaved={useSaved}
                onForget={forgetSaved}
              />
            )}
            {showing.step === "quiz" && (
              <Quiz
                questions={questions}
                answers={answers}
                index={showing.q}
                onAnswer={answer}
                onGo={(q) => go({ step: "quiz", q })}
                onFinish={() => go({ step: "photo", q: 0 })}
                onBack={back}
              />
            )}
            {showing.step === "photo" && (
              <PhotoStep
                nickname={nickname}
                photo={photo}
                onPhoto={changePhoto}
                onContinue={() => void reveal()}
                onBack={back}
              />
            )}
            {showing.step === "result" && result && photo && (
              <ResultView
                nickname={nickname}
                result={result}
                photo={photo}
                cards={cards}
                onCard={onCard}
                onForbidden={onForbidden}
                onChangePhoto={back}
                onRestart={restart}
              />
            )}
          </>
        )}
      </main>
      <footer className="px-4 py-5 text-center text-sm text-ink-soft">
        Your Animal ID is an Alpha build, made for fun. Portraits are AI-generated.
      </footer>
      {analysing && (
        <div className="fixed inset-0 z-10 grid place-items-center bg-cream/85 px-4 backdrop-blur-sm">
          <div className="clay animate-pop w-full max-w-xs p-8 text-center" role="status">
            <Paw className="mx-auto h-16 w-16 animate-bob text-primary" />
            <p className="mt-3 font-display text-2xl font-medium">Sniffing out your animal…</p>
            <button type="button" className="clay-btn btn-soft mt-5 !min-h-[44px] !text-base" onClick={cancelReveal}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && (
        <ErrorDialog
          title={error.title}
          message={error.message}
          primary={error.retryable ? { label: "Try again", onClick: () => void reveal() } : undefined}
          secondary={{
            label: "Close",
            onClick: () => setError(null),
          }}
        />
      )}
    </div>
  );
}
