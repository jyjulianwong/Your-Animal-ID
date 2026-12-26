import type { Answers, Photo, Portrait, Question, Result } from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** A failed call. `forbidden` is the server refusing the visitor, which says nothing more. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = "",
  ) {
    super(message);
  }
  get forbidden(): boolean {
    return this.status === 403;
  }
}

const GENERIC = "Something went wrong. Please try again.";

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError(0, "Couldn’t reach the server. Check your connection and try again.");
  }
  if (response.ok) return (await response.json()) as T;
  if (response.status === 403) throw new ApiError(403, "Forbidden");
  let message = GENERIC;
  let code = "";
  try {
    const body = (await response.json()) as { detail?: { code?: string; message?: string } };
    message = body.detail?.message ?? GENERIC;
    code = body.detail?.code ?? "";
  } catch {
    // API Gateway's own errors (timeouts, throttling) are not ours and not JSON.
    if ([502, 503, 504].includes(response.status)) {
      message = "The portrait studio is busy right now. Please try again in a moment.";
    } else if (response.status === 429) {
      message = "Lots of people are here right now. Please wait a moment and try again.";
    }
  }
  throw new ApiError(response.status, message, code);
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const getQuestions = async (): Promise<Question[]> =>
  (await call<{ questions: Question[] }>("/v1/questions")).questions;

export const analyze = (nickname: string, answers: Answers): Promise<Result> =>
  call<Result>(
    "/v1/analyze",
    post({ nickname, answers: Object.entries(answers).map(([id, choice]) => ({ id, choice })) }),
  );

export const makePortrait = (result: Result, photo: Photo): Promise<Portrait> =>
  call<Portrait>(
    "/v1/portrait",
    post({
      animal_id: result.animal_id,
      scene: result.scene,
      photo: { mime_type: photo.mime_type, data: photo.data },
    }),
  );
