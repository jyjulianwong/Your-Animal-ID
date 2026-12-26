import { beforeEach, describe, expect, it, vi } from "vitest";
import { fingerprint, forget, isComplete, load, save } from "./saved";
import type { Question } from "./types";

const questions: Question[] = [
  { id: "a", kind: "choice", prompt: "A?", options: ["x", "y", "z"], left: "", right: "" },
  { id: "b", kind: "spectrum", prompt: "B?", options: [], left: "l", right: "r" },
];

class MemoryStorage {
  private data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

let store: MemoryStorage;
beforeEach(() => {
  store = new MemoryStorage();
  vi.stubGlobal("window", { localStorage: store });
});

describe("saved answers", () => {
  it("round-trips a complete set", () => {
    save(questions, "Sam", { a: 2, b: 4 });
    const saved = load(questions);
    expect(saved?.nickname).toBe("Sam");
    expect(saved?.answers).toEqual({ a: 2, b: 4 });
    expect(saved?.savedAt).not.toBe("");
  });

  it("does not save an incomplete or out-of-range set, or a blank nickname", () => {
    save(questions, "Sam", { a: 1 });
    expect(load(questions)).toBeNull();
    save(questions, "Sam", { a: 3, b: 0 }); // a has only three options
    expect(load(questions)).toBeNull();
    save(questions, "  ", { a: 0, b: 0 });
    expect(load(questions)).toBeNull();
  });

  it("ignores answers saved for different questions", () => {
    save(questions, "Sam", { a: 0, b: 0 });
    const changed = [{ ...questions[0], prompt: "A, reworded?" }, questions[1]];
    expect(fingerprint(changed)).not.toBe(fingerprint(questions));
    expect(load(changed)).toBeNull();
  });

  it("survives corrupt, hostile or odd stored values", () => {
    for (const raw of ["not json", "null", "[]", '{"v":1}', '{"nickname":5}']) {
      store.setItem("yaid:answers:v1", raw);
      expect(load(questions)).toBeNull();
    }
    // Extra keys are dropped; an overlong nickname is cut.
    save(questions, "x".repeat(40), { a: 0, b: 0 });
    const raw = JSON.parse(store.getItem("yaid:answers:v1")!);
    store.setItem("yaid:answers:v1", JSON.stringify({ ...raw, answers: { a: 0, b: 0, evil: 9 } }));
    expect(load(questions)?.answers).toEqual({ a: 0, b: 0 });
    expect(load(questions)?.nickname).toHaveLength(24);
  });

  it("forgets", () => {
    save(questions, "Sam", { a: 0, b: 0 });
    forget();
    expect(load(questions)).toBeNull();
  });

  it("works without storage at all", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("blocked");
      },
    });
    expect(() => save(questions, "Sam", { a: 0, b: 0 })).not.toThrow();
    expect(load(questions)).toBeNull();
    expect(() => forget()).not.toThrow();
  });

  it("checks completeness", () => {
    expect(isComplete(questions, { a: 0, b: 4 })).toBe(true);
    expect(isComplete(questions, { a: 0, b: 5 })).toBe(false);
    expect(isComplete([], {})).toBe(false);
  });
});
