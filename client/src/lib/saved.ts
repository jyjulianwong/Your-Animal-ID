import type { Answers, Question } from "./types";

/**
 * The one thing remembered between visits: the nickname and the quiz answers, in this browser's
 * own storage, so a returning visitor can skip the questions. Nothing is sent anywhere. The
 * photo and the results are never stored. It is only ever read back if it still matches the
 * questions as they are now.
 */
const KEY = "yaid:answers:v1";

export interface Saved {
  nickname: string;
  answers: Answers;
  /** ISO time it was saved. */
  savedAt: string;
}

/** A short fingerprint of the questions, so answers to an older set are never reused. */
export function fingerprint(questions: Question[]): string {
  const text = JSON.stringify(
    questions.map((q) => [q.id, q.kind, q.prompt, q.options, q.left, q.right]),
  );
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

/** How many choices a question has: its options, or the five steps of a spectrum. */
const choices = (q: Question) => (q.kind === "choice" ? q.options.length : 5);

/** Whether `answers` has exactly one in-range answer for every question. */
export function isComplete(questions: Question[], answers: Answers): boolean {
  return (
    questions.length > 0 &&
    questions.every((q) => {
      const a = answers[q.id];
      return Number.isInteger(a) && a >= 0 && a < choices(q);
    })
  );
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked (some private modes): the app works the same, without the memory
  }
}

export function save(questions: Question[], nickname: string, answers: Answers): void {
  if (!isComplete(questions, answers) || !nickname.trim()) return;
  const value = { v: fingerprint(questions), nickname, answers, savedAt: new Date().toISOString() };
  try {
    storage()?.setItem(KEY, JSON.stringify(value));
  } catch {
    // Full or blocked: nothing to do.
  }
}

/** The saved answers if they exist and still fit the current questions, otherwise null. */
export function load(questions: Question[]): Saved | null {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Saved> & { v?: string };
    if (value.v !== fingerprint(questions)) return null;
    if (typeof value.nickname !== "string" || !value.nickname.trim()) return null;
    if (!value.answers || typeof value.answers !== "object") return null;
    if (!isComplete(questions, value.answers)) return null;
    // Keep only what the quiz asks for, whatever else was in the stored object.
    const answers: Answers = Object.fromEntries(questions.map((q) => [q.id, value.answers![q.id]]));
    return {
      nickname: value.nickname.slice(0, 24),
      answers,
      savedAt: typeof value.savedAt === "string" ? value.savedAt : "",
    };
  } catch {
    return null;
  }
}

export function forget(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}
