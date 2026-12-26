import { expect, type Page } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SELFIE = path.join(path.dirname(fileURLToPath(import.meta.url)), "selfie.png");

/** The phone-sized screen every test here runs on. */
export const PHONE = {
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce" as const,
};

export async function startQuiz(page: Page, name = "Sam") {
  await page.goto("/");
  await page.getByLabel("What should we call you?").fill(name);
  await page.getByRole("button", { name: "Find my animal" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
}

export async function answerAll(page: Page, from = 1) {
  for (let i = from; i <= 16; i++) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(i));
    await page.getByRole("radio").first().click();
  }
}

export async function reachPhotoStep(page: Page, name = "Sam") {
  await startQuiz(page, name);
  await answerAll(page);
  await expect(page.getByRole("heading", { name: /Now, a selfie/ })).toBeVisible();
}

export async function addPhoto(page: Page) {
  await page.getByLabel("Upload a photo").setInputFiles(SELFIE);
  await expect(page.getByAltText("Your selfie")).toBeVisible();
}

export async function reachResult(page: Page) {
  await reachPhotoStep(page);
  await addPhoto(page);
  await page.getByRole("button", { name: "Reveal my animal" }).click();
  await expect(page.getByText("Sam, you are…")).toBeVisible();
}

export const json = (status: number, body: unknown) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

/** The three ID cards, by the alt text each is given. */
export const CARDS = {
  animal: /Sam’s Animal ID/,
  dog: /Sam’s Dog ID/,
  cat: /Sam’s Cat ID/,
} as const;

/** Waits for all three portraits (an animal, a dog breed and a cat breed) to be painted. */
export async function expectAllPortraits(page: Page, timeout = 30_000) {
  for (const card of Object.values(CARDS)) {
    await expect(page.getByRole("img", { name: card })).toBeVisible({ timeout });
  }
}
