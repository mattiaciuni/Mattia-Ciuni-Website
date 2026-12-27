const { chromium } = require("playwright");
(async () => {
  console.log("launching...");
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  console.log("launched");
  const page = await browser.newPage();
  console.log("page created");
  await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded", timeout: 30000 });
  console.log("navigated");
  await page.waitForTimeout(3000);
  console.log("waited");
  await browser.close();
  console.log("done");
})();
