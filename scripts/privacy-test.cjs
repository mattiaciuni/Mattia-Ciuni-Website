const { chromium } = require("playwright");
const fs = require("fs");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  const page = await browser.newPage();
  const requests = [];
  page.on("request", req => {
    const url = req.url();
    if (!url.includes("localhost") && !url.includes("127.0.0.1")) {
      // Exclude known analytics/telemetry (website-level, not widget)
      if (url.includes("umami") || url.includes("clarity") || url.includes("google-analytics") || url.includes("gtag")) return;
      requests.push(url);
    }
  });
  await page.goto("http://localhost:3000/", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(3000);
  const acceptBtn = page.locator("button:has-text('Accept')").first();
  if (await acceptBtn.isVisible().catch(() => false)) {
    await acceptBtn.click().catch(() => {});
    await page.waitForTimeout(1000);
  }
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll("button"));
    const expand = btns.find(b => b.getAttribute("aria-label") === "Open Mind");
    if (expand) expand.click();
  });
  await page.waitForTimeout(2000);
  await page.locator("button:has-text('Chat')").first().click();
  await page.waitForTimeout(1000);
  const input = page.locator("input[placeholder*='Message Mattia']").first();
  await input.fill("Who is Mattia Ciuni?");
  await input.press("Enter");
  await page.waitForTimeout(5000);
  // Check network
  console.log("External requests during chat:", requests.length);
  if (requests.length > 0) {
    console.log("VIOLATIONS:", requests);
  } else {
    console.log("PASS: No external requests detected.");
  }
  fs.writeFileSync("PRIVACY_TEST_RESULTS.json", JSON.stringify({ externalRequests: requests.length, requests, passed: requests.length === 0 }, null, 2));
  await browser.close();
  console.log("done");
})();