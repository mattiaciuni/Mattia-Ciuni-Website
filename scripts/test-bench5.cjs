const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  const page = await browser.newPage();
  await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(3000);
  // Dismiss cookie banner
  const acceptBtn = page.locator("button:has-text('Accept')").first();
  if (await acceptBtn.isVisible().catch(() => false)) {
    await acceptBtn.click();
    await page.waitForTimeout(1000);
  }
  // Click ToMinds to expand widget
  await page.locator("text=ToMinds").last().click({ force: true });
  await page.waitForTimeout(2000);
  const input = page.locator("input[placeholder*='Ask Mattia']").first();
  await input.fill("Who is Mattia Ciuni?");
  await input.press("Enter");
  await page.waitForTimeout(5000);
  const bodyText = await page.evaluate(() => document.body.innerText);
  console.log("BODY (last 800):", bodyText.slice(-800));
  await browser.close();
  console.log("done");
})();