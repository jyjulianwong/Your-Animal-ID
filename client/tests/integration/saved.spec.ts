import { expect, test, type Page } from "@playwright/test";
import {
  addPhoto,
  expectAllPortraits,
  PHONE,
  reachPhotoStep,
  reachResult,
  startQuiz,
} from "./helpers";

test.use(PHONE);

const KEY = "yaid:answers:v1";
const stored = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key), KEY);
const welcomeBack = (page: Page) => page.getByText("Welcome back, Sam!");

test.describe("remembering the answers on this device", () => {
  test("nothing is stored until every question is answered", async ({ page }) => {
    await startQuiz(page);
    for (let i = 1; i <= 15; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(i));
      await page.getByRole("radio").first().click();
    }
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "16");
    expect(await stored(page)).toBeNull();
    await page.getByRole("radio").first().click();
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
    expect(await stored(page)).not.toBeNull();
  });

  test("a first-time visitor sees the normal welcome, with no returning panel", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
    await expect(welcomeBack(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Use my previous answers" })).toHaveCount(0);
  });

  test("after a refresh, the visitor is offered their previous answers or a fresh quiz", async ({
    page,
  }) => {
    await reachPhotoStep(page);
    await page.reload();
    await expect(welcomeBack(page)).toBeVisible();
    await expect(page.getByText(/You answered all 16 questions/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Use my previous answers" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start a fresh quiz" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Forget my saved answers" })).toBeVisible();
    // The nickname form waits until they choose a fresh quiz.
    await expect(page.getByLabel("What should we call you?")).toHaveCount(0);
  });

  test("using the previous answers goes straight to the photo, then to the results", async ({
    page,
  }) => {
    await reachPhotoStep(page);
    await page.reload();
    await page.getByRole("button", { name: "Use my previous answers" }).click();
    await expect(page.getByRole("heading", { name: /Now, a selfie, Sam/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reveal my animal" })).toBeDisabled();
    await addPhoto(page);
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expect(page.getByText("Sam, you are…")).toBeVisible();
    await expect(page.getByRole("heading", { level: 3, name: /The Cozy/ })).toHaveCount(3);
    await expectAllPortraits(page);
  });

  test("Back from the photo, after using saved answers, lands on the last question", async ({
    page,
  }) => {
    await reachPhotoStep(page);
    await page.reload();
    await page.getByRole("button", { name: "Use my previous answers" }).click();
    await page.getByRole("button", { name: "Back to the questions" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "16");
    await expect(page.getByRole("radio").first()).toHaveAttribute("aria-checked", "true");
    // And the phone's own Back button agrees: question 15, then the start.
    await page.goBack();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "15");
  });

  test("a fresh quiz starts empty, keeps the nickname, and can still return to the old answers", async ({
    page,
  }) => {
    await reachPhotoStep(page);
    await page.reload();
    await page.getByRole("button", { name: "Start a fresh quiz" }).click();
    await expect(page.getByLabel("What should we call you?")).toHaveValue("Sam");
    // A way back, in case they changed their mind.
    await page.getByRole("button", { name: "Use my previous answers instead" }).click();
    await expect(welcomeBack(page)).toBeVisible();
    await page.getByRole("button", { name: "Start a fresh quiz" }).click();
    await page.getByLabel("What should we call you?").fill("Alex");
    await page.getByRole("button", { name: "Find my animal" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await expect(page.getByRole("radio").first()).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("button", { name: "Next question" })).toBeDisabled();
  });

  test("a new full run replaces the old saved answers", async ({ page }) => {
    await reachPhotoStep(page);
    const before = JSON.parse((await stored(page))!);
    await page.reload();
    await page.getByRole("button", { name: "Start a fresh quiz" }).click();
    await page.getByLabel("What should we call you?").fill("Alex");
    await page.getByRole("button", { name: "Find my animal" }).click();
    for (let i = 1; i <= 16; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(i));
      await page.getByRole("radio").last().click(); // different answers this time
    }
    await expect(page.getByRole("heading", { name: /Now, a selfie, Alex/ })).toBeVisible();
    const after = JSON.parse((await stored(page))!);
    expect(after.nickname).toBe("Alex");
    expect(after.answers).not.toEqual(before.answers);
  });

  test("forgetting removes the answers and the panel, for good", async ({ page }) => {
    await reachPhotoStep(page);
    await page.reload();
    await page.getByRole("button", { name: "Forget my saved answers" }).click();
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
    await expect(welcomeBack(page)).toHaveCount(0);
    expect(await stored(page)).toBeNull();
    await page.reload();
    await expect(welcomeBack(page)).toHaveCount(0);
  });

  test("Start over offers the previous answers again, and they work", async ({ page }) => {
    await reachResult(page);
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(welcomeBack(page)).toBeVisible();
    await page.getByRole("button", { name: "Use my previous answers" }).click();
    await expect(page.getByRole("heading", { name: /Now, a selfie, Sam/ })).toBeVisible();
    // The photo was not remembered: it is asked for again.
    await expect(page.getByAltText("Your selfie")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reveal my animal" })).toBeDisabled();
  });

  test("only the nickname and answers are stored: never the photo or the results", async ({ page }) => {
    await reachResult(page);
    await expectAllPortraits(page);
    const all = await page.evaluate(() => JSON.stringify({ ...window.localStorage }));
    const value = JSON.parse((await stored(page))!);
    expect(Object.keys(value).sort()).toEqual(["answers", "nickname", "savedAt", "v"]);
    expect(Object.keys(await page.evaluate(() => ({ ...window.localStorage })))).toEqual([KEY]);
    expect(all).not.toMatch(/base64|data:image|blob:|Cozy|otter|beagle|maine/i);
    expect(await page.evaluate(() => window.sessionStorage.length)).toBe(0);
  });

  test("answers saved for different questions are ignored", async ({ page }) => {
    await reachPhotoStep(page);
    // The same visitor, after the questions have been reworded.
    await page.route("**/v1/questions", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.questions[0].prompt += " (reworded)";
      await route.fulfill({ response, json: body });
    });
    await page.reload();
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
    await expect(welcomeBack(page)).toHaveCount(0);
  });

  test("corrupt saved data is ignored, not fatal", async ({ page }) => {
    await page.addInitScript((key) => window.localStorage.setItem(key, "{not json"), KEY);
    await page.goto("/");
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
    await expect(welcomeBack(page)).toHaveCount(0);
  });

  test("hostile saved data (wrong types, out-of-range answers) is ignored", async ({ page }) => {
    await page.addInitScript((key) => {
      window.localStorage.setItem(
        key,
        JSON.stringify({ v: "x", nickname: { evil: 1 }, answers: { friday: 99 }, savedAt: 1 }),
      );
    }, KEY);
    await page.goto("/");
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
    await expect(welcomeBack(page)).toHaveCount(0);
  });

  test("with storage blocked, everything still works, just without the memory", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expect(page.getByText("Sam, you are…")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
  });
});
