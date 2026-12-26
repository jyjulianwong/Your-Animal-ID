export interface Question {
  id: string;
  kind: "choice" | "spectrum";
  prompt: string;
  options: string[];
  left: string;
  right: string;
}

/** The index of a choice, or 0 to 4 along a spectrum. */
export type Answers = Record<string, number>;

/** What a person can be matched with: an animal, a dog breed and a cat breed. */
export type Kind = "animal" | "dog" | "cat";

export const KINDS: readonly Kind[] = ["animal", "dog", "cat"];

/** One result: who they are matched with, and the writing about it. */
export interface Match {
  kind: Kind;
  id: string;
  name: string;
  title: string;
  description: string;
  strengths: string[];
  quirk: string;
  scene: string;
}

/** All three results, in the order shown. */
export interface Result {
  matches: Match[];
  type_code: string;
}

export interface Photo {
  mime_type: string;
  /** Base64, without the data-URL prefix. */
  data: string;
  /** For showing it back to the person. */
  url: string;
}

export interface Portrait {
  mime_type: string;
  data: string;
}
