import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "C:/Users/Mattia Ciuni/AppData/Local/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-win64/chrome-headless-shell.exe", args: ["--hide-scrollbars"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await page.waitForTimeout(2000);

async function sample(x, y) {
  return await page.evaluate(({ x, y }) => {
    const canvas = document.querySelector("[data-generative-dots] canvas");
    const ctx = canvas.getContext("2d");
    // sample a 40x40 region
    const img = ctx.getImageData(x, y, 40, 40);
    let sum = 0;
    for (let i = 0; i < img.data.length; i += 4) sum += img.data[i] + img.data[i + 1] + img.data[i + 2];
    return sum;
  }, { x, y });
}

// left edge region
const before = await sample(20, 400);
await page.mouse.move(20, 400);
await page.waitForTimeout(800);
const after = await sample(20, 400);
console.log("left edge before:", before, "after:", after, "delta:", after - before);

// right edge
const b2 = await sample(1400, 400);
await page.mouse.move(1400, 400);
await page.waitForTimeout(800);
const a2 = await sample(1400, 400);
console.log("right edge before:", b2, "after:", a2, "delta:", a2 - b2);

// top edge
const b3 = await sample(720, 20);
await page.mouse.move(720, 20);
await page.waitForTimeout(800);
const a3 = await sample(720, 20);
console.log("top edge before:", b3, "after:", a3, "delta:", a3 - b3);

// bottom edge
const b4 = await sample(720, 880);
await page.mouse.move(720, 880);
await page.waitForTimeout(800);
const a4 = await sample(720, 880);
console.log("bottom edge before:", b4, "after:", a4, "delta:", a4 - b4);

await browser.close();
