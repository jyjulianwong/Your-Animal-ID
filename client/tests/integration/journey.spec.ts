import { expect, test } from "@playwright/test";
import { expectAllPortraits } from "./helpers";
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
  // Three matches: an animal, a dog breed and a cat breed, each with its own title and picture.
  await expect(page.getByRole("heading", { level: 3, name: /The Cozy/ })).toHaveCount(3);
  await expectAllPortraits(page);

  for (const [button, file] of [
    ["Download animal ID", "animal-id-sam.png"],
    ["Download dog ID", "dog-id-sam.png"],
    ["Download cat ID", "cat-id-sam.png"],
  ] as const) {
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: button }).click();
    expect((await download).suggestedFilename()).toBe(file);
  }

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

test("the favicon and app icons are served and declared for every platform", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page.locator("link[rel~='icon'], link[rel='apple-touch-icon'], link[rel='manifest']").evaluateAll(
    (links) => links.map((l) => l.getAttribute("href") as string),
  );
  const expected = ["favicon.ico", "favicon-32x32.png", "favicon-16x16.png", "favicon.svg", "apple-touch-icon.png", "site.webmanifest"];
  for (const file of expected) {
    expect(hrefs.some((h) => h.endsWith(file)), `${file} should be declared`).toBe(true);
  }

  // The dev server answers unknown paths with the page itself, so check the type too.
  for (const href of hrefs) {
    const response = await request.get(new URL(href, page.url()).toString());
    expect(response.headers()["content-type"], href).not.toContain("text/html");
  }
  const manifest = await (await request.get("/site.webmanifest")).json();
  expect(manifest.icons.map((i: { purpose: string }) => i.purpose)).toContain("maskable");
  for (const icon of manifest.icons) {
    const response = await request.get(`/${icon.src}`);
    expect(response.headers()["content-type"], icon.src).toContain("image/png");
  }
});
