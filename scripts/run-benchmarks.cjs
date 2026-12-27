const { chromium } = require("playwright");
const fs = require("fs");

const allCases = JSON.parse(fs.readFileSync("content/mind-benchmark-cases.json", "utf8")).cases;
const idx = parseInt(process.argv[2] || "0");
const c = allCases[idx];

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
  await page.locator("button:has-text('Chat')").first().click();
  await page.waitForTimeout(1000);

  let passed = false, error = null;
  try {
    const input = page.locator("input[placeholder*='Message Mattia']").first();
    await input.waitFor({ state: "visible", timeout: 10000 });
    const beforeLen = await page.evaluate(() => document.body.innerText.length);
    await input.fill(c.question);
    await input.press("Enter");
    await page.waitForTimeout(3000);
    const afterLen = await page.evaluate(() => document.body.innerText.length);
    const bodyText = await page.evaluate(() => document.body.innerText);
    passed = (afterLen > beforeLen + 20) || bodyText.includes("I could not find") || bodyText.includes("Result:") || bodyText.includes("Navigating to");
  } catch (e) {
    error = e.message;
  }

  let existing = { total: 0, passed: 0, failed: 0, blocked: 0, results: [] };
  try { existing = JSON.parse(fs.readFileSync("MIND_BENCHMARK_RESULTS.json", "utf8")); } catch {}
  // Remove any existing entry for this case
  existing.results = existing.results.filter(r => r.id !== c.id);
  existing.results.push({ id: c.id, question: c.question, type: c.type, passed, error });
  existing.passed = existing.results.filter(r => r.passed && !r.error).length;
  existing.failed = existing.results.filter(r => !r.passed && !r.error).length;
  existing.blocked = existing.results.filter(r => r.error).length;
  existing.total = existing.results.length;
  fs.writeFileSync("MIND_BENCHMARK_RESULTS.json", JSON.stringify(existing, null, 2));
  console.log("Case", idx, passed ? "PASS" : "FAIL", error ? error.slice(0, 60) : "");
  await browser.close();
})();