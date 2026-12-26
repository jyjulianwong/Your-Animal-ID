import { expect, test } from "@playwright/test";
import {
  addPhoto,
  answerAll,
  expectAllPortraits,
  PHONE,
  reachPhotoStep,
  reachResult,
  startQuiz,
} from "./helpers";

test.use(PHONE);

test.describe("navigating back and forth", () => {
  test("the browser's Back and Forward buttons step through the quiz", async ({ page }) => {
    await startQuiz(page);
    await page.getByRole("radio").first().click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    await page.getByRole("radio").nth(1).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "3");

    await page.goBack();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    await page.goBack();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Which one would you be?" })).toBeVisible();
    // The nickname is still there.
    await expect(page.getByLabel("What should we call you?")).toHaveValue("Sam");

    await page.goForward();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    // The earlier answer was kept.
    await expect(page.getByRole("radio").first()).toHaveAttribute("aria-checked", "true");
  });

  test("the arrows move between questions, and Next waits for an answer", async ({ page }) => {
    await startQuiz(page);
    const next = page.getByRole("button", { name: "Next question" });
    await expect(next).toBeDisabled();
    await page.getByRole("radio").first().click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    await page.getByRole("button", { name: "Previous question" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await expect(next).toBeEnabled();
    await next.click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    await page.getByRole("button", { name: "Previous question" }).click();
    await page.getByRole("button", { name: "Back to the start" }).click();
    await expect(page.getByLabel("What should we call you?")).toBeVisible();
  });

  test("back from the photo step lands on the last question, answers intact", async ({ page }) => {
    await reachPhotoStep(page);
    await page.getByRole("button", { name: "Back to the questions" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "16");
    await expect(page.getByRole("radio").first()).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Continue to the photo" }).click();
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
  });

  test("the photo survives going back, and the same answers are not analysed twice", async ({
    page,
  }) => {
    const calls = { analyze: 0, portrait: 0 };
    page.on("request", (r) => {
      if (r.method() !== "POST") return;
      if (r.url().endsWith("/v1/analyze")) calls.analyze++;
      if (r.url().endsWith("/v1/portrait")) calls.portrait++;
    });
    await reachResult(page);
    await expectAllPortraits(page);
    expect(calls).toEqual({ analyze: 1, portrait: 3 });

    // Browser Back, then Forward: the finished cards are shown again without new portraits.
    await page.goBack();
    await expect(page.getByAltText("Your selfie")).toBeVisible();
    await page.goForward();
    await expectAllPortraits(page);
    expect(calls).toEqual({ analyze: 1, portrait: 3 });

    // "Change photo" returns to the photo step with the old photo still there.
    await page.getByRole("button", { name: "Change photo" }).click();
    await expect(page.getByAltText("Your selfie")).toBeVisible();
    // The same photo and answers: straight back to the same result, no new calls.
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expectAllPortraits(page);
    expect(calls).toEqual({ analyze: 1, portrait: 3 });

    // A new photo means a new analysis (the look informs the match) and three new portraits.
    await page.getByRole("button", { name: "Change photo" }).click();
    await addPhoto(page);
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expectAllPortraits(page);
    expect(calls).toEqual({ analyze: 2, portrait: 6 });
  });

  test("changing an answer asks for a new animal", async ({ page }) => {
    let analyses = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/v1/analyze")) analyses++;
    });
    await reachResult(page);
    await page.goBack(); // photo
    await page.goBack(); // question 16
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "16");
    await page.getByRole("radio").last().click(); // a different answer
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expect(page.getByText("Sam, you are…")).toBeVisible();
    expect(analyses).toBe(2);
  });

  test("Start over clears everything, keeps the nickname, and Back stays sensible", async ({
    page,
  }) => {
    await reachResult(page);
    await page.getByRole("button", { name: "Start over" }).click();
    await expect(page.getByRole("heading", { name: "Which one would you be?" })).toBeVisible();
    // The finished quiz is remembered, so the visitor is offered it back; a fresh quiz keeps
    // the nickname.
    await expect(page.getByText("Welcome back, Sam!")).toBeVisible();
    await page.getByRole("button", { name: "Start a fresh quiz" }).click();
    await expect(page.getByLabel("What should we call you?")).toHaveValue("Sam");
    // Back into the finished flow is refused: there is nothing left to show.
    await page.goBack();
    await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toHaveCount(0);
    await expect(page.getByText("Sam, you are…")).toHaveCount(0);
    // And a fresh run starts at question 1 with nothing chosen.
    await page.goto("/");
    await page.getByRole("button", { name: "Start a fresh quiz" }).click();
    await page.getByRole("button", { name: "Find my animal" }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
    await expect(page.getByRole("radio").first()).toHaveAttribute("aria-checked", "false");
  });

  test("Cancel while the animal is being worked out returns to the photo", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    await page.route("**/v1/analyze", () => undefined); // never answers
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expect(page.getByText("Sniffing out your animal…")).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Sniffing out your animal…")).toHaveCount(0);
    await expect(page.getByAltText("Your selfie")).toBeVisible();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    // Nothing is stuck: the button works again.
    await page.unroute("**/v1/analyze");
    await page.getByRole("button", { name: "Reveal my animal" }).click();
    await expect(page.getByText("Sam, you are…")).toBeVisible();
  });

  test("the Reveal button is on screen on a phone without scrolling", async ({ page }) => {
    await reachPhotoStep(page);
    await addPhoto(page);
    const reveal = page.getByRole("button", { name: "Reveal my animal" });
    const box = await reveal.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  });

  test("on the result, Download is on screen on a phone without scrolling", async ({ page }) => {
    await reachResult(page);
    const download = page.getByRole("button", { name: "Download animal ID" });
    await expect(download).toBeVisible();
    const box = await download.boundingBox();
    // Below the portrait but reachable in a couple of swipes, not 2000 px down.
    expect(box!.y).toBeLessThan(1500);
  });
});

test("answerAll helper reaches the photo step", async ({ page }) => {
  await startQuiz(page);
  await answerAll(page);
  await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
});
