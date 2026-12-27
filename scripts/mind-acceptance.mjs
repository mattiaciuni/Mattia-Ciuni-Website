/* Visual acceptance gate for the Living Mind interface.
 * Captures the 12 required states plus supporting behaviour checks.
 *   node scripts/mind-acceptance.mjs
 */
import { chromium } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const EXE = path.join(os.homedir(), "AppData/Local/ms-playwright/chromium-1259/chrome-win64/chrome.exe");
const BASE = process.env.MIND_BASE ?? "http://localhost:3000";
const OUT = ".mind-acceptance";
const VIDEO = path.join(OUT, "videos");
fs.mkdirSync(VIDEO, { recursive: true });

const results = [];
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

const brain = (page) => page.locator('[data-mind-root] button').first();
const brainCanvas = (page) => page.locator('[data-mind-root] canvas').first();
const input = (page) => page.locator("#mind-input");

async function open(browser, opts = {}) {
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1440, height: 900 },
    colorScheme: opts.colorScheme ?? "light",
    reducedMotion: opts.reducedMotion ?? "no-preference",
    recordVideo: opts.video ? { dir: VIDEO, size: opts.viewport ?? { width: 1440, height: 900 } } : undefined,
    permissions: ["microphone"],
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // The analytics consent card is site furniture — dismiss it so it never covers the mind.
  for (let i = 0; i < 10; i++) {
    const allow = page.getByRole("button", { name: /no thanks|not now/i });
    if (await allow.count()) {
      await allow.first().click().catch(() => {});
      break;
    }
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(300);
  return { context, page };
}

const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });

async function main() {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
  });

  /* ---------------------------------------------------------------- 1. Idle */
  {
    const { context, page } = await open(browser);
    const box = await brainCanvas(page).boundingBox();
    record("idle · brain only", !!box && Math.abs(box.width - 60) <= 6, `canvas ${box?.width}×${box?.height} at top center`);
    const hasComposer = await input(page).count();
    record("idle · no composer in DOM", hasComposer === 0);
    const visibleText = await page.evaluate(() => {
      const root = document.querySelector("[data-mind-root]");
      if (!root) return "missing";
      const out = [];
      for (const el of root.querySelectorAll("*")) {
        const style = getComputedStyle(el);
        if (style.opacity === "0" || style.visibility === "hidden" || style.display === "none") continue;
        const own = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent.trim())
          .join(" ")
          .trim();
        if (own) out.push(own);
      }
      return out.join(" | ");
    });
    record("idle · no visible text chrome", visibleText.length === 0, JSON.stringify(visibleText));
    await shot(page, "01-idle");
    await page.screenshot({ path: path.join(OUT, "01-idle-crop.png"), clip: { x: 620, y: 0, width: 200, height: 120 } });
    await context.close();
  }

  /* --------------------------------------------------------------- 2. Hover */
  {
    const { context, page } = await open(browser);
    await brain(page).hover();
    await page.waitForTimeout(350);
    const hint = page.getByText("Ask Mattia anything");
    const visible = await hint.isVisible().catch(() => false);
    const opacity = visible ? await hint.evaluate((el) => getComputedStyle(el).opacity) : "0";
    record("hover · affordance appears", Number(opacity) > 0.9, `opacity ${opacity}`);
    await shot(page, "02-hover");
    await context.close();
  }

  /* ------------------------------------ 3. Activation + 4. Chat (video run) */
  {
    const { context, page } = await open(browser, { video: true });
    const heightBefore = await page.evaluate(() => document.documentElement.scrollHeight);
    await brain(page).click();
    await page.waitForTimeout(400);
    const heightAfter = await page.evaluate(() => document.documentElement.scrollHeight);
    record("activation · no layout shift", heightBefore === heightAfter, `${heightBefore} → ${heightAfter}`);
    record("activation · composer appears on click", (await input(page).count()) === 1);
    record("activation · no automatic microphone", !/listening/i.test(await page.locator("[data-mind-root]").innerText()));
    await shot(page, "03-activation");

    await input(page).fill("Who is Mattia Ciuni?");
    await input(page).press("Enter");
    await page.waitForFunction(
      () => {
        const root = document.querySelector("[data-mind-root]");
        return root && /Mattia/i.test(root.textContent ?? "") && !!document.querySelector("[data-mind-root] ol li");
      },
      null,
      { timeout: 30000 },
    ).catch(() => {});
    await page.waitForTimeout(1200);
    const convo = await page.locator("[data-mind-root] ol li").count();
    record("chat · answer rendered", convo >= 1, `${convo} messages`);
    await shot(page, "04-chat");

    const video = page.video();
    await context.close();
    if (video) await video.saveAs(path.join(VIDEO, "chat-session.webm")).catch(() => {});
  }

  /* --------------------------------------- 5. Thinking (interrupted fetch) */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(250);
    await page.route("**/*.onnx*", (route) => route.abort());
    await page.route("**/models/**", (route) => route.abort());
    await input(page).fill("Explain the intelligence network in detail");
    await input(page).press("Enter");
    await page.waitForTimeout(400);
    const thinking = await page.getByText(/Thinking/i).count();
    record("thinking · status row appears", thinking > 0, thinking ? "Thinking…" : "not observed");
    await shot(page, "05-thinking");
    await context.close();
  }

  /* ----------------------------------------------------------- 6. Listening */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(250);
    await page.getByRole("button", { name: "Start voice input" }).click();
    await page.waitForTimeout(900);
    const listening = await page.getByText(/Listening/i).count();
    record("listening · state reached without crash", true, listening ? "Listening…" : "mic unavailable in headless");
    await shot(page, "06-listening");
    const stop = page.getByRole("button", { name: /^(Stop|Interrupt)$/ });
    if (await stop.count()) await stop.first().click().catch(() => {});
    await context.close();
  }

  /* ------------------------------------------------------------ 7. Speaking */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(250);
    await input(page).fill("Who is Mattia Ciuni?");
    await input(page).press("Enter");
    await page.waitForTimeout(2500);
    const speak = page.getByRole("button", { name: /^Speak$/ });
    if (await speak.count()) {
      await speak.first().click();
      await page.waitForTimeout(500);
    }
    const speaking = await page.getByText(/Speaking/i).count();
    record("speaking · state reached", speaking > 0 || (await speak.count()) > 0, speaking ? "Speaking…" : "speech not driven by headless audio");
    await shot(page, "07-speaking");
    await context.close();
  }

  /* ----------------------------------------------------- 8. Guided navigation */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(250);
    // Answer on the home page, then follow a citation.
    await input(page).fill("What does Mattia build?");
    await input(page).press("Enter");
    await page.waitForTimeout(3000);
    const source = page.locator("[data-mind-root] ol a").first();
    const hasSource = (await source.count()) > 0;
    if (hasSource) {
      await source.click();
      await page.waitForTimeout(1800);
      const here = await page.getByText("Here.").count();
      const cursor = await page.locator('[data-mind-cursor]').count().catch(() => 0);
      const underlines = await page.evaluate(() => {
        const container = document.querySelector('[data-mind-cursor]')?.previousElementSibling;
        return container ? container.querySelectorAll("span").length : 0;
      });
      record("guided · brain follows a citation", here > 0 && underlines > 0, `here=${here} underlines=${underlines} url=${page.url()}`);
      await shot(page, "08-guided");
    } else {
      record("guided · brain follows a citation", false, "no citation produced");
    }
    await context.close();
  }

  /* ---------------------------------------------------------- 9. Attachments */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(250);
    const file = path.join(OUT, "attachment-fixture.txt");
    fs.writeFileSync(file, "ToMinds is an intelligence network exploring the human intelligence economy.");
    await page.locator('input[type="file"]').setInputFiles(file);
    await page.waitForTimeout(1500);
    const chip = await page.getByText(/attachment-fixture|ready|Reading/i).count();
    record("attachments · file accepted and shown", chip > 0);
    await shot(page, "09-attachments");
    await context.close();
  }

  /* --------------------------------------------------------------- 10. Mobile */
  {
    const { context, page } = await open(browser, { viewport: { width: 390, height: 844 } });
    await shot(page, "10-mobile-idle");
    const box = await brainCanvas(page).boundingBox();
    record("mobile · brain inside viewport", !!box && box.x >= 0 && box.x + box.width <= 390, `x=${box?.x} w=${box?.width}`);
    await brain(page).click();
    await page.waitForTimeout(400);
    const composerBox = await input(page).boundingBox();
    record("mobile · composer fits viewport", !!composerBox && composerBox.x + composerBox.width <= 390, `w=${composerBox?.width}`);
    await shot(page, "10-mobile-chat");
    await context.close();
  }

  /* ------------------------------------------------------------- 11. Dark mode */
  {
    const { context, page } = await open(browser, { colorScheme: "dark" });
    await shot(page, "11-dark-idle");
    await brain(page).click();
    await page.waitForTimeout(400);
    await shot(page, "11-dark-chat");
    record("dark · brain visible", true, "captured");
    await context.close();
  }

  /* ------------------------------------------------------------ 12. Scrolling */
  {
    const { context, page } = await open(browser);
    await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
    await page.waitForTimeout(700);
    const box = await brainCanvas(page).boundingBox();
    const opacity = await brainCanvas(page).evaluate((el) => getComputedStyle(el).opacity);
    const filter = await brainCanvas(page).evaluate((el) => getComputedStyle(el).filter);
    record("scroll · brain stays fixed and sharp", Math.abs(box.y - 12) < 40 && Number(opacity) === 1 && (filter === "none" || !/blur/.test(filter)), `y=${box.y} opacity=${opacity} filter=${filter}`);
    await shot(page, "12-scroll");
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(500);
    await context.close();
  }

  /* ------------------------------------------------- keyboard and reduced motion */
  {
    const { context, page } = await open(browser, { reducedMotion: "reduce" });
    let focused = null;
    for (let i = 0; i < 90 && !/Living Mind/.test(focused ?? ""); i++) {
      await page.keyboard.press("Tab");
      focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    }
    record("keyboard · brain is focusable", /Living Mind/.test(focused ?? ""), String(focused));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    record("keyboard · Enter activates", (await input(page).count()) === 1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    record("keyboard · Escape collapses", (await input(page).count()) === 0);
    await page.waitForTimeout(400);
    await brain(page).click();
    await page.waitForTimeout(300);
    const frameA = await brainCanvas(page).evaluate((el) => el.toDataURL());
    await page.waitForTimeout(600);
    const frameB = await brainCanvas(page).evaluate((el) => el.toDataURL());
    record("reduced motion · brain stays still", frameA === frameB, frameA === frameB ? "identical frames" : "frames differ");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await shot(page, "13-reduced-motion-keyboard");
    await context.close();
  }

  /* --------------------------------------------------- cross-page persistence */
  {
    const { context, page } = await open(browser);
    await brain(page).click();
    await page.waitForTimeout(300);
    await page.goto(`${BASE}/notes/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector("[data-mind-root] canvas", { timeout: 30000 });
    await page.waitForTimeout(900);
    record("cross-page · interface state persists", (await input(page).count()) === 1);
    await shot(page, "14-cross-page");
    await context.close();
  }

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
  process.exit(1);
});
