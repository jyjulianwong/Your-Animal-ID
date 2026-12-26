import { KINDS, type Answers, type Match, type Photo, type Portrait, type Question, type Result } from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/** What went wrong, in terms that decide what the person is offered to do about it. */
export type ErrorKind =
  | "offline" // the request never got an answer
  | "timeout" // it took too long
  | "throttled" // too many requests (HTTP 429)
  | "busy" // the server or a model is overloaded or down (HTTP 5xx)
  | "too-large" // the photo is bigger than the server accepts (HTTP 413)
  | "bad-photo" // the server can't use this photo
  | "refused" // the image model declined this photo
  | "bad-input" // the server rejected what was sent
  | "bad-response" // the server answered with something unreadable
  | "cancelled" // the person cancelled
  | "forbidden" // HTTP 403: deliberately says nothing more
  | "unknown";

const TITLES: Record<ErrorKind, string> = {
  offline: "Can’t reach the server",
  timeout: "That’s taking too long",
  throttled: "Lots of visitors right now",
  busy: "Busy right now",
  "too-large": "That photo is too big",
  "bad-photo": "That photo didn’t work",
  refused: "Let’s try another photo",
  "bad-input": "That didn’t go through",
  "bad-response": "Something got scrambled",
  cancelled: "Cancelled",
  forbidden: "Forbidden",
  unknown: "Something went wrong",
};

/** A failed call. `forbidden` is the server refusing the visitor, which says nothing more. */
export class ApiError extends Error {
  readonly title: string;
  constructor(
    readonly kind: ErrorKind,
    message: string,
    readonly status = 0,
    readonly code = "",
  ) {
    super(message);
    this.title = TITLES[kind];
  }
  get forbidden(): boolean {
    return this.kind === "forbidden";
  }
  get cancelled(): boolean {
    return this.kind === "cancelled";
  }
  /** Worth offering "Try again" with the same input. */
  get retryable(): boolean {
    return ["offline", "timeout", "throttled", "busy", "bad-response", "unknown"].includes(
      this.kind,
    );
  }
  /** The photo itself is the problem, so the way forward is a different one. */
  get photoProblem(): boolean {
    return ["too-large", "bad-photo", "refused"].includes(this.kind);
  }
}

/** Anything thrown becomes an ApiError, so the screens only ever deal with one shape. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError("unknown", "Something went wrong. Please try again.");
}

interface Options {
  signal?: AbortSignal;
  timeoutMs: number;
  /** What a gateway-level 5xx means for this call, in the words people see. */
  busyMessage: string;
}

const BUSY = "The server is busy right now. Please try again in a moment.";

async function call<T>(
  path: string,
  validate: (body: unknown) => body is T,
  options: Options,
  init?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs);
  const relay = () => controller.abort();
  options.signal?.addEventListener("abort", relay, { once: true });

  try {
    let response: Response;
    try {
      response = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
    } catch {
      if (options.signal?.aborted) throw new ApiError("cancelled", "Cancelled.");
      if (timedOut) {
        throw new ApiError("timeout", "The server didn’t answer in time. Please try again.");
      }
      throw new ApiError(
        "offline",
        navigator.onLine
          ? "Check your connection and try again."
          : "You appear to be offline. Reconnect, then try again.",
      );
    }
    if (response.ok) return await readBody(response, validate);
    throw await failure(response, options);
  } catch (error) {
    // A timeout can also fire while the body is still arriving.
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) throw new ApiError("cancelled", "Cancelled.");
    if (timedOut) {
      throw new ApiError("timeout", "The server didn’t answer in time. Please try again.");
    }
    throw toApiError(error);
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener("abort", relay);
  }
}

async function readBody<T>(response: Response, validate: (body: unknown) => body is T): Promise<T> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  if (!validate(body)) {
    throw new ApiError(
      "bad-response",
      "The server sent back something we couldn’t read. Please try again.",
      response.status,
    );
  }
  return body;
}

/** Maps an error response to a kind and a sentence. Status first: API Gateway's own errors
 * (throttling, timeouts) are JSON or plain text of its own, not ours. */
async function failure(response: Response, options: Options): Promise<ApiError> {
  const { status } = response;
  if (status === 403) return new ApiError("forbidden", "Forbidden", 403);
  if (status === 429) {
    return new ApiError(
      "throttled",
      "Please wait a moment and try again.",
      status,
    );
  }
  if (status === 413) {
    return new ApiError(
      "too-large",
      "It’s too big to send. Please choose a smaller photo.",
      status,
    );
  }
  let detail: unknown;
  try {
    detail = ((await response.json()) as { detail?: unknown }).detail;
  } catch {
    detail = undefined;
  }
  const ours =
    detail && typeof detail === "object" && !Array.isArray(detail)
      ? (detail as { code?: string; message?: string })
      : undefined;
  const code = ours?.code ?? "";
  const message = ours?.message;

  if (status === 422) {
    if (code === "portrait_refused") {
      return new ApiError("refused", message ?? "The artist couldn’t draw that photo.", status, code);
    }
    if (code === "bad_photo" || code === "bad_animal") {
      return new ApiError(
        "bad-photo",
        message ?? "That photo can’t be used. Please choose another.",
        status,
        code,
      );
    }
    return new ApiError(
      "bad-input",
      code && message
        ? message
        : "We couldn’t make sense of that. Please go back and try again.",
      status,
      code,
    );
  }
  if (status >= 500) {
    return new ApiError("busy", status === 502 && message ? message : options.busyMessage, status, code);
  }
  return new ApiError("unknown", message ?? "Something went wrong. Please try again.", status, code);
}

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const isObject = (b: unknown): b is Record<string, unknown> => typeof b === "object" && b !== null;
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;

const isQuestions = (b: unknown): b is { questions: Question[] } =>
  isObject(b) &&
  Array.isArray(b.questions) &&
  b.questions.length > 0 &&
  b.questions.every((q) => isObject(q) && isText(q.id) && isText(q.prompt));

const isMatch = (b: unknown): b is Match =>
  isObject(b) &&
  isText(b.kind) &&
  (KINDS as readonly string[]).includes(b.kind) &&
  isText(b.id) &&
  isText(b.name) &&
  isText(b.title) &&
  isText(b.description) &&
  isText(b.quirk) &&
  isText(b.scene) &&
  Array.isArray(b.strengths);

/** Exactly one match of each kind, in the order the client shows them. */
const isResult = (b: unknown): b is Result =>
  isObject(b) &&
  Array.isArray(b.matches) &&
  b.matches.length === KINDS.length &&
  b.matches.every((m, i) => isMatch(m) && m.kind === KINDS[i]);

const isPortrait = (b: unknown): b is Portrait =>
  isObject(b) && isText(b.mime_type) && isText(b.data);

export const getQuestions = async (signal?: AbortSignal): Promise<Question[]> =>
  (
    await call("/v1/questions", isQuestions, {
      signal,
      timeoutMs: 15_000,
      busyMessage: BUSY,
    })
  ).questions;

export const analyze = (
  nickname: string,
  answers: Answers,
  photo: Photo,
  signal?: AbortSignal,
): Promise<Result> =>
  call(
    "/v1/analyze",
    isResult,
    { signal, timeoutMs: 32_000, busyMessage: BUSY },
    post({
      nickname,
      answers: Object.entries(answers).map(([id, choice]) => ({ id, choice })),
      photo: { mime_type: photo.mime_type, data: photo.data },
    }),
  );

export const makePortrait = (
  match: Match,
  photo: Photo,
  signal?: AbortSignal,
): Promise<Portrait> =>
  call(
    "/v1/portrait",
    isPortrait,
    {
      signal,
      timeoutMs: 45_000,
      busyMessage: "The portrait studio is busy right now. Please try again in a moment.",
    },
    post({
      kind: match.kind,
      id: match.id,
      scene: match.scene,
      photo: { mime_type: photo.mime_type, data: photo.data },
    }),
  );
