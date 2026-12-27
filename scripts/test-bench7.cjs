const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, headless: true });
  const page = await browser.newPage();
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
  // Click Chat tab
  await page.locator("button:has-text('Chat')").first().click();
  await page.waitForTimeout(1000);
  const input = page.locator("input[placeholder*='Message Mattia']").first();
  await input.fill("Who is Mattia Ciuni?");
  await input.press("Enter");
  await page.waitForTimeout(5000);
  const bodyText = await page.evaluate(() => document.body.innerText);
  console.log("BODY (last 1000):", JSON.stringify(bodyText.slice(-1000)));
  await browser.close();
  console.log("done");
})();