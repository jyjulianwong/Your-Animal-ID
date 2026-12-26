import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELFIE = path.join(path.dirname(fileURLToPath(import.meta.url)), "selfie.png");

test("the whole journey: nickname, 16 questions, selfie, result, download", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Alpha", { exact: true })).toBeVisible();

  await page.getByLabel("What should we call you?").fill("Sam");
  await page.getByRole("button", { name: "Find my animal" }).click();

  for (let i = 1; i <= 16; i++) {
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(i));
    await page.getByRole("radio").first().click();
  }

  await expect(page.getByRole("heading", { name: /Now, a selfie, Sam/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reveal my animal" })).toBeDisabled();
  await page.getByLabel("Upload a photo").setInputFiles(SELFIE);
  await expect(page.getByAltText("Your selfie")).toBeVisible();
  await page.getByRole("button", { name: "Reveal my animal" }).click();

  await expect(page.getByText("Sam, you are…")).toBeVisible();
  await expect(page.getByRole("heading", { name: /The Cozy/ })).toBeVisible();
  const card = page.getByRole("img", { name: /Sam’s Animal ID/ });
  await expect(card).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download my ID" }).click();
  expect((await download).suggestedFilename()).toBe("animal-id-sam.png");

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("heading", { name: "Which one would you be?" })).toBeVisible();
});

test("a refused visitor sees only a 403", async ({ page }) => {
  await page.route("**/v1/questions", (route) =>
    route.fulfill({ status: 403, contentType: "text/plain", body: "Forbidden" }),
  );
  await page.goto("/");
  await expect(page.getByText("403")).toBeVisible();
  await expect(page.getByText("Forbidden")).toBeVisible();
  await expect(page.getByText("Your Animal ID")).toHaveCount(0);
});
