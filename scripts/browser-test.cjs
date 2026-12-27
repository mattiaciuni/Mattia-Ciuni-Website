const { firefox, webkit } = require("playwright");
const fs = require("fs");

async function testBrowser(browserType, name, exePath) {
  try {
    const browser = await browserType.launch({ executablePath: exePath, headless: true });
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
    await page.locator("button:has-text('Chat')").first().click().catch(() => {});
    await page.waitForTimeout(1000);
    const input = page.locator("input[placeholder*='Message Mattia']").first();
    await input.fill("Who is Mattia Ciuni?");
    await input.press("Enter");
    await page.waitForTimeout(5000);
    const bodyText = await page.evaluate(() => document.body.innerText);
    const hasResponse = bodyText.includes("From \"") || bodyText.includes("I could not find") || bodyText.includes("Result:");
    console.log(name + ": " + (hasResponse ? "PASS" : "FAIL"));
    await browser.close();
    return { browser: name, passed: hasResponse };
  } catch (e) {
    console.log(name + ": ERROR - " + e.message.slice(0, 80));
    return { browser: name, passed: false, error: e.message };
  }
}

(async () => {
  const results = [];
  results.push(await testBrowser(firefox, "Firefox", "C:/Users/Mattia Ciuni/AppData/Local/ms-playwright/firefox-1586/firefox/firefox.exe"));
  results.push(await testBrowser(webkit, "WebKit (Safari)", "C:/Users/Mattia Ciuni/AppData/Local/ms-playwright/webkit-2405/Playwright.exe"));
  fs.writeFileSync("BROWSER_TEST_RESULTS.json", JSON.stringify(results, null, 2));
  console.log("done");
})();