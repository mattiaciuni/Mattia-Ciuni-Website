const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  const page = await browser.newPage();
  await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(5000);
  const inputs = await page.locator("input[placeholder*='Ask Mattia']").count();
  console.log("input count:", inputs);
  const allInputs = await page.locator("input").count();
  console.log("all inputs:", allInputs);
  await browser.close();
  console.log("done");
})();