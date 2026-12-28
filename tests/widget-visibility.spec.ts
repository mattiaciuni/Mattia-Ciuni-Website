import { test, expect } from "@playwright/test";

test("Personal Mind widget opens on homepage", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2000);
  const brain = page.getByRole("button", { name: "Open the Living Mind" });
  await expect(brain).toBeVisible({ timeout: 10000 });
  await brain.click();
  await page.getByRole("button", { name: "Type instead" }).click();
  const composer = page.locator("textarea#mind-input");
  await expect(composer).toBeVisible({ timeout: 10000 });
});

test("Personal Mind widget opens on thoughts page", async ({ page }) => {
  await page.goto("/thoughts/");
  await page.waitForTimeout(2000);
  const brain = page.getByRole("button", { name: "Open the Living Mind" });
  await expect(brain).toBeVisible({ timeout: 10000 });
  await brain.click();
  await page.getByRole("button", { name: "Type instead" }).click();
  const composer = page.locator("textarea#mind-input");
  await expect(composer).toBeVisible({ timeout: 10000 });
});