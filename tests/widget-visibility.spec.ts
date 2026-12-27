import { test, expect } from "@playwright/test";

test("Personal Mind widget is visible on homepage", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(5000);
  const input = page.locator("input[placeholder*='Ask Mattia']");
  await expect(input).toBeVisible({ timeout: 10000 });
});

test("Personal Mind widget is visible on thoughts page", async ({ page }) => {
  await page.goto("/thoughts/");
  await page.waitForTimeout(5000);
  const input = page.locator("input[placeholder*='Ask Mattia']");
  await expect(input).toBeVisible({ timeout: 10000 });
});