import { expect, test, type Page } from "@playwright/test";
import { addPhoto, CARDS, expectAllPortraits, json, PHONE, reachPhotoStep, SELFIE } from "./helpers";

test.use(PHONE);

const QUESTIONS = "**/v1/questions";
const ANALYZE = "**/v1/analyze";
const PORTRAIT = "**/v1/portrait";

/** The ways a call can fail, as the browser would see them. `network` is no answer at all. */
const FAILURES = {
  network: { run: (r: import("@playwright/test").Route) => r.abort("failed") },
  throttled: {
    // API Gateway's own throttle response: JSON, but not ours (no `detail`).
    run: (r: import("@playwright/test").Route) => r.fulfill(json(429, { message: "Too Many Requests" })),
  },
  gateway504: {
    run: (r: import("@playwright/test").Route) =>
      r.fulfill({ status: 504, contentType: "application/json", body: '{"message":"Endpoint request timed out"}' }),
  },
  server500: {
    run: (r: import("@playwright/test").Route) => r.fulfill(json(500, { detail: "Internal Server Error" })),
  },
  html200: {
    run: (r: import("@playwright/test").Route) =>
      r.fulfill({ status: 200, contentType: "text/html", body: "<html>captive portal</html>" }),
  },
  emptyJson200: { run: (r: import("@playwright/test").Route) => r.fulfill(json(200, {})) },
} as const;

type Failure = keyof typeof FAILURES;

const EXPECTED: Record<Failure, { title: RegExp; message: RegExp; retry: boolean }> = {
  network: { title: /Can’t reach the server/, message: /Check your connection/, retry: true },
  throttled: { title: /Lots of visitors/, message: /wait a moment/, retry: true },
  gateway504: { title: /Busy right now/, message: /try again in a moment/i, retry: true },
  server500: { title: /Busy right now/, message: /try again in a moment/i, retry: true },
  html200: { title: /scrambled/i, message: /couldn’t read/, retry: true },
  emptyJson200: { title: /scrambled/i, message: /couldn’t read/, retry: true },
};

// --- Loading the questions (the first request, which is also the access check) -----------------

test.describe("the questions fail to load", () => {
  for (const name of Object.keys(FAILURES) as Failure[]) {
    test(`${name}: says what happened and Try again recovers`, async ({ page }) => {
      await page.route(QUESTIONS, FAILURES[name].run);
      await page.goto("/");
      const alert = page.getByRole("alert");
      await expect(alert.getByRole("heading", { name: EXPECTED[name].title })).toBeVisible();
      await expect(alert).toContainText(EXPECTED[name].message);
      await page.unroute(QUESTIONS);
      await alert.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByLabel("What should we call you?")).toBeVisible();
    });
  }

  test("403 shows only the bare 403 page, with no explanation", async ({ page }) => {
    await page.route(QUESTIONS, (r) => r.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" }));
    await page.goto("/");
    await expect(page.getByText("403")).toBeVisible();
    await expect(page.getByText("Forbidden")).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.getByText(/UK|country|region|location|blocked/i)).toHaveCount(0);
  });

  test("a hung request times out with a clear message", async ({ page }) => {
    await page.clock.install();
    await page.route(QUESTIONS, () => undefined); // never answers
    await page.goto("/");
    await expect(page.getByText("Getting the questions ready…")).toBeVisible();
    await page.clock.runFor(16_000);
    await expect(page.getByRole("heading", { name: /taking too long/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

// --- Analysing the answers (a pop-up) ---------------------------------------------------------

async function reveal(page: Page) {
  await page.getByRole("button", { name: "Reveal my animal" }).click();
}

test.describe("working out the animal fails", () => {
  for (const name of Object.keys(FAILURES) as Failure[]) {
    test(`${name}: a pop-up explains it, and Try again works`, async ({ page }) => {
      await reachPhotoStep(page);
      await addPhoto(page);
      await page.route(ANALYZE, FAILURES[name].run);
      await reveal(page);
      const dialog = page.getByRole("alertdialog");
      await expect(dialog.getByRole("heading", { name: EXPECTED[name].title })).toBeVisible();
      await expect(dialog).toContainText(EXPECTED[name].message);
      // The photo is still there behind it.
      await expect(page.getByAltText("Your selfie")).toBeVisible();

      await page.unroute(ANALYZE);
      await dialog.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByText("Sam, you are…")).toBeVisible();
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    });
  }

  test("422 shows the server's own words and offers only Close", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, (r) =>
      r.fulfill(json(422, { detail: { code: "bad_answers", message: "Question friday has no such answer." } })),
    );
    await reveal(page);
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Question friday has no such answer.");
    await expect(dialog.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("a validation error (422 with a list) gets a plain sentence, not JSON", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, (r) =>
      r.fulfill(json(422, { detail: [{ type: "missing", loc: ["body", "answers", 0, "choice"], msg: "Field required" }] })),
    );
    await reveal(page);
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("couldn’t make sense of that");
    await expect(dialog).not.toContainText("Field required");
    await expect(dialog).not.toContainText("loc");
  });

  const match = (kind: string) => ({
    kind, id: "x", name: "X", title: "T", description: "D", strengths: ["s"], quirk: "q", scene: "sc",
  });
  for (const [label, body] of [
    ["only two matches", { matches: [match("animal"), match("dog")], type_code: "ISTJ" }],
    ["matches out of order", { matches: [match("dog"), match("animal"), match("cat")], type_code: "ISTJ" }],
    ["the old single-result shape", { animal_id: "otter", title: "T", description: "D" }],
    ["a match with no title", { matches: [match("animal"), match("dog"), { ...match("cat"), title: "" }], type_code: "ISTJ" }],
  ] as const) {
    test(`an unreadable result (${label}) is explained, not shown`, async ({ page }) => {
      await reachPhotoStep(page);
      await addPhoto(page);
      await page.route(ANALYZE, (r) => r.fulfill(json(200, body)));
      await reveal(page);
      const dialog = page.getByRole("alertdialog");
      await expect(dialog.getByRole("heading", { name: /scrambled/i })).toBeVisible();
      await expect(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
    });
  }

  test("403 turns the whole page into the bare 403", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, (r) => r.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" }));
    await reveal(page);
    await expect(page.getByText("403")).toBeVisible();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test("a hung request times out, with a pop-up", async ({ page }) => {
    await page.clock.install();
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, () => undefined);
    await reveal(page);
    await expect(page.getByText("Sniffing out your animal…")).toBeVisible();
    await page.clock.runFor(31_000);
    await expect(page.getByRole("alertdialog").getByRole("heading", { name: /taking too long/ })).toBeVisible();
    await expect(page.getByText("Sniffing out your animal…")).toHaveCount(0);
  });

  test("Escape closes the pop-up, and focus lands inside it", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, FAILURES.server500.run);
    await reveal(page);
    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByRole("button", { name: "Try again" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });

  test("a pop-up fits a small phone screen with its buttons reachable", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(ANALYZE, FAILURES.network.run);
    await reveal(page);
    for (const name of ["Try again", "Close"]) {
      const box = await page.getByRole("alertdialog").getByRole("button", { name }).boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(844);
      expect(box!.x).toBeGreaterThanOrEqual(0);
    }
  });
});

// --- Painting the portraits (shown where each picture will be) -------------------------------

async function toPortrait(page: Page, route: (r: import("@playwright/test").Route) => unknown) {
  await reachPhotoStep(page);
  await addPhoto(page);
  await page.route(PORTRAIT, route as never);
  await reveal(page);
  await expect(page.getByText("Sam, you are…")).toBeVisible();
}

const alerts = (page: Page) => page.getByRole("alert");

test.describe("painting the portraits fails", () => {
  for (const name of Object.keys(FAILURES) as Failure[]) {
    test(`${name}: explains in place, keeps the results, and Try again recovers`, async ({ page }) => {
      await toPortrait(page, FAILURES[name].run);
      // Each of the three pictures fails on its own, in its own place.
      await expect(alerts(page)).toHaveCount(3);
      await expect(alerts(page).first().getByText(EXPECTED[name].title)).toBeVisible();
      await expect(alerts(page).first()).toContainText(EXPECTED[name].message);
      await expect(alerts(page).first()).toContainText("result below is safe");
      // The written results are still there, and the buttons still work.
      await expect(page.getByRole("heading", { level: 3, name: /The Cozy/ })).toHaveCount(3);
      for (const id of ["animal", "dog", "cat"]) {
        await expect(page.getByRole("button", { name: `Download ${id} ID` })).toBeDisabled();
      }
      await expect(page.getByRole("button", { name: "Change photo" })).toBeEnabled();

      await page.unroute(PORTRAIT);
      for (let i = 0; i < 3; i++) {
        await page.getByRole("button", { name: "Try again" }).first().click();
      }
      await expectAllPortraits(page);
      for (const id of ["animal", "dog", "cat"]) {
        await expect(page.getByRole("button", { name: `Download ${id} ID` })).toBeEnabled();
      }
    });
  }

  test("one portrait failing leaves the other two, and retrying paints just that one", async ({
    page,
  }) => {
    let dogAttempts = 0;
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(PORTRAIT, async (route) => {
      const body = route.request().postDataJSON() as { kind: string };
      if (body.kind === "dog" && dogAttempts++ === 0) {
        return route.fulfill(
          json(502, { detail: { code: "model_unavailable", message: "The portrait studio is busy. Please try again." } }),
        );
      }
      return route.fallback();
    });
    await reveal(page);
    await expect(page.getByRole("img", { name: CARDS.animal })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("img", { name: CARDS.cat })).toBeVisible({ timeout: 30_000 });
    await expect(alerts(page)).toHaveCount(1);
    await expect(alerts(page)).toContainText("The portrait studio is busy. Please try again.");
    await expect(page.getByRole("button", { name: "Download animal ID" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Download dog ID" })).toBeDisabled();

    await alerts(page).getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("img", { name: CARDS.dog })).toBeVisible({ timeout: 30_000 });
    expect(dogAttempts).toBe(2);
    await expect(alerts(page)).toHaveCount(0);
  });

  test("a refused photo points at Change photo and offers no pointless retry", async ({ page }) => {
    await toPortrait(page, (r) =>
      r.fulfill(json(422, { detail: { code: "portrait_refused", message: "The artist couldn’t draw that photo. Try a clear, well-lit selfie." } })),
    );
    await expect(alerts(page)).toHaveCount(3);
    await expect(alerts(page).first()).toContainText("couldn’t draw that photo");
    await expect(alerts(page).first()).toContainText("Change photo");
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);

    // Change photo goes back, keeps everything, and a better photo then works.
    await page.unroute(PORTRAIT);
    await page.getByRole("button", { name: "Change photo" }).click();
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
    await addPhoto(page);
    await reveal(page);
    await expectAllPortraits(page);
  });

  test("the studio being down (502 with our message) is said in our words", async ({ page }) => {
    await toPortrait(page, (r) =>
      r.fulfill(json(502, { detail: { code: "model_unavailable", message: "The portrait studio is busy. Please try again." } })),
    );
    await expect(alerts(page).first()).toContainText("The portrait studio is busy. Please try again.");
    await expect(alerts(page).first().getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("a photo the server cannot use (422 bad_photo)", async ({ page }) => {
    await toPortrait(page, (r) =>
      r.fulfill(json(422, { detail: { code: "bad_photo", message: "That photo is too large." } })),
    );
    await expect(alerts(page).first()).toContainText("That photo is too large.");
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("413 from the gateway says the photo is too big", async ({ page }) => {
    await toPortrait(page, (r) => r.fulfill({ status: 413, contentType: "text/plain", body: "Request Entity Too Large" }));
    await expect(alerts(page).first()).toContainText("too big to send");
    await expect(alerts(page).first()).toContainText("Change photo");
  });

  test("403 turns the whole page into the bare 403", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(PORTRAIT, (r) => r.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" }));
    await reveal(page);
    await expect(page.getByText("403")).toBeVisible();
    await expect(page.getByText("Sam, you are…")).toHaveCount(0);
  });

  test("hung portraits time out and can be retried", async ({ page }) => {
    await page.clock.install();
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route(PORTRAIT, () => undefined);
    await reveal(page);
    await expect(page.getByText(/Painting your animal portrait/)).toBeVisible();
    await page.clock.runFor(48_000);
    await expect(alerts(page)).toHaveCount(3);
    await expect(alerts(page).first()).toContainText("taking too long");
    await expect(alerts(page).first().getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("leaving while painting cancels the requests quietly", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    let aborted = 0;
    page.on("requestfailed", (r) => {
      if (r.url().endsWith("/v1/portrait")) aborted++;
    });
    await page.route(PORTRAIT, () => undefined);
    await reveal(page);
    await expect(page.getByText(/Painting your animal portrait/)).toBeVisible();
    await expect.poll(() => page.getByText(/Painting your/).count()).toBe(3);
    await page.getByRole("button", { name: "Change photo" }).click();
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
    await expect(alerts(page)).toHaveCount(0);
    await expect.poll(() => aborted).toBeGreaterThan(0);
  });

  test("Start over works even while the portraits have failed", async ({ page }) => {
    await toPortrait(page, FAILURES.server500.run);
    await expect(alerts(page)).toHaveCount(3);
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByRole("heading", { name: "Which one would you be?" })).toBeVisible();
  });
});

// --- Choosing the photo (before anything is sent) ------------------------------------------------

test.describe("the photo cannot be used", () => {
  const pick = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) =>
    page.getByLabel("Upload a photo").setInputFiles(file);

  test("a document is explained, and the Reveal button stays off", async ({ page }) => {
    await reachPhotoStep(page);
    await pick(page, { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(page.getByRole("alert")).toContainText("isn’t a photo");
    await expect(page.getByRole("button", { name: "Reveal my animal" })).toBeDisabled();
  });

  test("a corrupt image is explained", async ({ page }) => {
    await reachPhotoStep(page);
    await pick(page, { name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not really a jpeg") });
    await expect(page.getByRole("alert")).toContainText("couldn’t be read");
  });

  test("a HEIC photo this browser cannot open gets a specific hint", async ({ page }) => {
    await reachPhotoStep(page);
    await pick(page, { name: "IMG_0001.HEIC", mimeType: "image/heic", buffer: Buffer.from("heic bytes") });
    await expect(page.getByRole("alert")).toContainText("HEIC");
  });

  test("an empty file is explained", async ({ page }) => {
    await reachPhotoStep(page);
    await pick(page, { name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
    await expect(page.getByRole("alert")).toContainText("empty");
  });

  test("a bad pick never throws away a good photo, and the message clears on a good one", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await pick(page, { name: "cv.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByAltText("Your selfie")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reveal my animal" })).toBeEnabled();
    await page.getByLabel("Upload a photo").setInputFiles(SELFIE);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});

test("everything still works end to end after a run of failures", async ({ page }) => {
  await reachPhotoStep(page);
  await addPhoto(page);
  await page.route(ANALYZE, FAILURES.network.run);
  await reveal(page);
  await page.getByRole("alertdialog").getByRole("button", { name: "Close" }).click();
  await page.unroute(ANALYZE);
  await reveal(page);
  await expect(page.getByText("Sam, you are…")).toBeVisible();
  await expectAllPortraits(page);
});
