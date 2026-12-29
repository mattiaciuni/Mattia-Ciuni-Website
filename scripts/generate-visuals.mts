/**
 * Deterministic visual engine for mattiaciuni.com.
 *
 * Generates the 1200x630 Open Graph card, the 1200x630 article cover and a
 * 1600x900 editorial illustration for every published Thought and Note, plus
 * the home / Thoughts / Notes cards.
 *
 *   npx tsx scripts/generate-visuals.mts                  # everything
 *   npx tsx scripts/generate-visuals.mts --preview 8     # 8 OG samples in ../visual-preview
 *   npx tsx scripts/generate-visuals.mts --only <slug>   # one article (all three images)
 *   npx tsx scripts/generate-visuals.mts --scheduled     # scheduled pieces, before their date
 *   npx tsx scripts/generate-visuals.mts --og-only       # only the OG cards
 *   npx tsx scripts/generate-visuals.mts --skip-illustration
 *
 * Stack: shared math from lib/generative-dots.ts -> Canvas 2D in headless
 * Chromium (Playwright is already a dev dependency) -> PNG. No image model,
 * no new dependency, no network. Typography is Instrument Serif Regular +
 * Inter Light from scripts/fonts/, the personal logo mask from public/logo.svg.
 */
import { chromium, type Browser, type Page } from "playwright";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  DOT_CONCEPTS,
  buildDots,
  conceptFromText,
  pickCta,
  seedFor,
  type DotConcept,
  type DotVariant,
} from "../lib/generative-dots";
import { posts, scheduledPosts } from "../lib/posts";
import { notes } from "../lib/notes";
import { isPublished } from "../lib/publication";

const ROOT = process.cwd();
const W = 1200;
const H = 630;
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const valueOf = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const previewCount = Number(valueOf("--preview") ?? 0);
const only = valueOf("--only");
const ogOnly = flag("--og-only");
const scheduled = flag("--scheduled");
const skipIllustration = flag("--skip-illustration");
const outRoot = previewCount ? resolve(ROOT, "..", "visual-preview") : ROOT;

type CardSpec = {
  out: string;
  width: number;
  height: number;
  kind: "og" | "cover" | "illustration";
  title?: string;
  cta?: string;
  concept: DotConcept;
  seed: number;
  variant: DotVariant;
  layout?: "identity" | "mirror-x" | "mirror-y" | "swap" | "rotate-180";
  densityScale?: number;
  logo?: boolean;
};

function findBrowser(): string | undefined {
  const explicit = process.env.CHROMIUM_PATH;
  if (explicit && existsSync(explicit)) return explicit;
  const local = process.env.LOCALAPPDATA;
  if (local) {
    for (const version of ["1259", "1254"]) {
      for (const rel of [
        `ms-playwright/chromium-${version}/chrome-win64/chrome.exe`,
        `ms-playwright/chromium_headless_shell-${version}/chrome-headless-shell-win64/chrome-headless-shell.exe`,
      ]) {
        const candidate = join(local, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

function makeSpecs(): CardSpec[] {
  const specs: CardSpec[] = [];
  const pushOg = (out: string, title: string, concept: DotConcept, seedKey: string, explicitCta?: string, layout?: CardSpec["layout"], densityScale?: number) => {
    specs.push({
      out,
      width: W,
      height: H,
      kind: "og",
      title,
      cta: explicitCta ?? pickCta(title),
      concept,
      seed: seedFor(seedKey),
      variant: "og",
      logo: true,
      layout,
      densityScale,
    });
  };

  // Index cards.
  pushOg("public/og.png", "Founder & CEO of\nToMinds", "collective", "home:ToMinds", "Discover the thesis ↗");
  pushOg("public/thoughts/og.png", "Thoughts", "emergence", "index:thoughts", "Read the essays ↗");
  pushOg("public/notes/og.png", "Notes", "convergence", "index:notes", "Read the notes ↗");

  const addArticle = (kind: "thoughts" | "notes", slug: string, title: string, description: string, extra: string) => {
    const baseKey = `${kind}/${slug}`;
    const source = kind === "thoughts" ? [...posts, ...scheduledPosts].find((p) => p.slug === slug) : notes.find((n) => n.slug === slug);
    const blocks = source?.content ?? [];
    const headings = blocks.filter((b: any) => b.type === "h2").map((b: any) => b.text).join(" ");
    const firstPara = blocks.find((b: any) => b.type === "p")?.text ?? "";
    const richText = `${title} ${description} ${firstPara} ${headings} ${extra}`;
    const primary = conceptFromText(richText);
    // Agent-payment / agent-authorization essays read best as exchange or
    // fragmentation; keep the concept tied to the subject, not only the slug.
    const descWords = `${description} ${headings}`.toLowerCase();
    const concept: DotConcept =
      /agent|payment|wallet|checkout|authoriz|permission|policy|mandate|security|audit|revocation|credit card|budget|merchant|money/.test(descWords)
        ? (seedFor(baseKey) % 2 === 0 ? "exchange" : "fragmentation")
        : primary;
    const seed = seedFor(baseKey);
    const cta = pickCta(`${title} ${description}`);
    const layouts = ["identity", "mirror-x", "mirror-y", "swap", "rotate-180"] as const;
    const layout = layouts[seed % layouts.length];
    const densityScale = 0.85 + ((seed >> 3) % 31) / 100;
    if (only && slug !== only) return;
    pushOg(`public/${kind}/${slug}/og.png`, title, concept, baseKey, cta, layout, densityScale);
    if (!ogOnly) {
      const coverConcept: DotConcept =
        concept === "exchange" ? "convergence" : concept === "fragmentation" ? "collective" : concept;
      specs.push({
        out: `public/${kind}/${slug}/cover.png`,
        width: W,
        height: H,
        kind: "cover",
        title,
        concept: coverConcept,
        seed: seed + 101,
        variant: "cover",
        layout,
        densityScale,
      });
      if (!skipIllustration) {
        const altConcept = DOT_CONCEPTS[(DOT_CONCEPTS.indexOf(concept) + 3) % DOT_CONCEPTS.length];
        specs.push({
          out: `public/${kind}/${slug}/illustration.png`,
          width: 1600,
          height: 900,
          kind: "illustration",
          concept: altConcept,
          seed: seed + 211,
          variant: "illustration",
          layout,
          densityScale,
        });
      }
    }
  };

  for (const p of scheduled ? scheduledPosts : posts) {
    if (!scheduled && !isPublished(p.date, p.time)) continue;
    addArticle("thoughts", p.slug, p.title, p.description, `${p.category} ${p.tags.join(" ")}`);
  }
  for (const n of notes) {
    if (!isPublished(n.date)) continue;
    addArticle("notes", n.slug, n.title, n.description, n.keywords.join(" "));
  }

  // Index specs are only for the full run; preview mode takes the articles.
  if (previewCount) {
    const articleSpecs = specs.filter((s) => s.kind === "og" && (s.out.includes("/thoughts/") || s.out.includes("/notes/")) && !/\/og\.png$/.test(dirname(s.out).split("public/")[1] ?? ""));
    const picked: CardSpec[] = [];
    const seenConcepts = new Set<string>();
    for (const s of articleSpecs) {
      if (seenConcepts.has(s.concept)) continue;
      seenConcepts.add(s.concept);
      picked.push(s);
      if (picked.length >= previewCount) break;
    }
    for (const s of articleSpecs) {
      if (picked.length >= previewCount) break;
      if (!picked.includes(s)) picked.push(s);
    }
    return picked.map((s) => ({ ...s, out: join(outRoot, `${s.out.split("/")[1]}-${s.out.split("/").slice(-2, -1)[0]}.png`) }));
  }
  return specs.filter((s) => !only || s.out.includes(`/${only}/`));
}

function hashFor(seed: number): number {
  return seed;
}

const PAGE_CSS = (fontSerif: string, fontInter: string) => `
@font-face { font-family: 'Instrument Serif'; src: url(data:font/ttf;base64,${fontSerif}) format('truetype'); font-weight: 400; font-style: normal; font-display: block; }
@font-face { font-family: 'Inter'; src: url(data:font/ttf;base64,${fontInter}) format('truetype'); font-weight: 300; font-style: normal; font-display: block; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #FCFCFC; overflow: hidden; }
.card { position: relative; overflow: hidden; background: #FCFCFC; }
.card canvas { position: absolute; inset: 0; display: block; }
.stage { position: absolute; inset: 0; display: grid; grid-template-rows: 104px 1fr 56px; justify-items: center; text-align: center; padding: 0 120px 168px; }
.title-wrap { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 0; }
h1 { margin: 0; font-family: 'Instrument Serif', serif; font-weight: 400; color: #111111; letter-spacing: -0.018em; line-height: 0.98; max-width: 900px; white-space: pre-wrap; text-wrap: balance; }
.cta { display: inline-flex; align-items: center; gap: 12px; font-family: 'Instrument Serif', serif; font-size: 34px; line-height: 1; color: #111111; letter-spacing: -0.005em; }
.cta svg { width: 26px; height: 26px; display: block; margin-top: 1px; }
`;

async function main() {
  const fontsDir = join(ROOT, "scripts", "fonts");
  const serif = readFileSync(join(fontsDir, "InstrumentSerif-Regular.ttf")).toString("base64");
  const inter = readFileSync(join(fontsDir, "Inter-Light.ttf")).toString("base64");
  const logo = readFileSync(join(ROOT, "public", "logo.svg")).toString("base64");

  const specs = makeSpecs();
  if (!specs.length) {
    console.log("No visual specs matched.");
    return;
  }

  const browser: Browser = await chromium.launch({
    executablePath: findBrowser(),
    args: ["--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none"],
  });
  const page: Page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><style>${PAGE_CSS(serif, inter)}</style></head><body>
    <div class="card" id="card"><canvas id="field"></canvas>
      <div class="stage" id="stage">
        <div></div>
        <div class="title-wrap"><h1 id="title"></h1></div>
        <div class="cta" id="cta"><span id="cta-text"></span><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 18L18 6M8.5 6H18v9.5" stroke="#111111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      </div>
    </div>
    <script>
      window.__logo = new Image();
      window.__logoReady = new Promise((res) => { window.__logo.onload = () => res(true); window.__logo.onerror = () => res(false); window.__logo.src = "data:image/svg+xml;base64,${logo}"; });
      const PALETTE_LIGHT = [[230,245,255],[143,205,244],[105,184,237],[57,142,213],[8,119,216]];
      function colorFor(heat, alpha) {
        const h = Math.max(0, Math.min(1, heat)) * 4, i = Math.min(3, Math.floor(h)), f = h - i;
        const a = PALETTE_LIGHT[i], b = PALETTE_LIGHT[i+1];
        return "rgba(" + Math.round(a[0]+(b[0]-a[0])*f) + "," + Math.round(a[1]+(b[1]-a[1])*f) + "," + Math.round(a[2]+(b[2]-a[2])*f) + "," + alpha + ")";
      }
      let logoCanvas = null;
      function logoMask() {
        if (logoCanvas) return logoCanvas;
        const S = 320;
        const c = document.createElement("canvas"); c.width = S; c.height = S;
        const x = c.getContext("2d"); x.drawImage(window.__logo, 0, 0, S, S);
        logoCanvas = { data: x.getImageData(0, 0, S, S).data, S };
        return logoCanvas;
      }
      function drawLogo(ctx, W) {
        const mask = logoMask();
        const cropX0 = 0.02, cropY0 = 0.03, cropW = 0.96, cropH = 0.43;
        const targetW = 168, targetH = Math.round(targetW * (cropH * mask.S) / (cropW * mask.S));
        const startX = Math.round((W - targetW) / 2), startY = 20;
        const cell = 4.2;
        for (let py = 0; py <= targetH; py += cell) {
          for (let px = 0; px <= targetW; px += cell) {
            const sx = Math.floor((cropX0 + (px / targetW) * cropW) * mask.S);
            const sy = Math.floor((cropY0 + (py / targetH) * cropH) * mask.S);
            if (sx < 0 || sy < 0 || sx >= mask.S || sy >= mask.S) continue;
            const alpha = mask.data[(sy * mask.S + sx) * 4 + 3];
            if (alpha < 40) continue;
            const t = px / targetW;
            const dot = 1.05 + 0.95 * (alpha / 255);
            ctx.fillStyle = colorFor(0.28 + t * 0.45, 0.82);
            ctx.fillRect(Math.round(startX + px), Math.round(startY + py), Math.ceil(dot), Math.ceil(dot));
          }
        }
      }
      window.renderCard = async (spec, dots) => {
        const card = document.getElementById("card");
        const canvas = document.getElementById("field");
        const stage = document.getElementById("stage");
        const title = document.getElementById("title");
        const cta = document.getElementById("cta");
        card.style.width = spec.width + "px"; card.style.height = spec.height + "px";
        canvas.width = spec.width; canvas.height = spec.height;
        canvas.style.width = spec.width + "px"; canvas.style.height = spec.height + "px";
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#FCFCFC"; ctx.fillRect(0, 0, spec.width, spec.height);
        for (const d of dots) {
          ctx.fillStyle = colorFor(d.heat, d.alpha);
          ctx.fillRect(d.x - d.size / 2, d.y - d.size / 2, d.size, d.size);
        }
        if (spec.kind === "og" || spec.kind === "cover") {
          if (spec.kind === "og") {
            await window.__logoReady;
            drawLogo(ctx, spec.width);
            stage.style.gridTemplateRows = "104px 1fr 56px";
            stage.style.padding = spec.width > 1300 ? "0 200px 200px" : "0 120px 168px";
          } else {
            // Cover: no logo, title centered in the frame.
            stage.style.gridTemplateRows = "1fr";
            stage.style.padding = "0 120px";
          }
          stage.style.display = "grid";
          title.textContent = spec.title || "";
          title.style.fontSize = "88px";
          title.style.maxWidth = (spec.width - 260) + "px";
          const maxH = spec.kind === "cover" ? 360 : 285;
          const maxW = spec.width - 280;
          let size = 88;
          while (size > 42 && (title.scrollHeight > maxH || title.scrollWidth > maxW)) {
            size -= 2;
            title.style.fontSize = size + "px";
          }
          if (spec.kind === "og") {
            const ctaText = (spec.cta || "").replace(/\\s*↗\\s*$/, "");
            document.getElementById("cta-text").textContent = ctaText;
            cta.style.fontSize = (spec.width > 1300 ? 38 : 34) + "px";
            cta.style.display = "inline-flex";
          } else {
            cta.style.display = "none";
          }
        } else {
          stage.style.display = "none";
        }
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      };
    </script></body></html>`, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  let done = 0;
  for (const spec of specs) {
    const dots = buildDots({
      width: spec.width,
      height: spec.height,
      seed: spec.seed,
      concept: spec.concept,
      variant: spec.variant,
      layout: spec.layout,
      densityScale: spec.densityScale,
    });
    await page.setViewportSize({ width: spec.width, height: spec.height });
    await page.evaluate(
      ({ spec, dots }) => (window as unknown as { renderCard: (s: CardSpec, d: typeof dots) => Promise<void> }).renderCard(spec, dots),
      { spec, dots },
    );
    const outPath = previewCount ? spec.out : join(ROOT, spec.out);
    mkdirSync(dirname(outPath), { recursive: true });
    await page.screenshot({
      path: outPath,
      clip: { x: 0, y: 0, width: spec.width, height: spec.height },
      type: "png",
    });
    done += 1;
    console.log(`${String(done).padStart(3)}/${specs.length}  ${spec.kind.padEnd(12)} ${spec.concept.padEnd(13)} ${spec.out}  (${dots.length} dots)`);
  }

  await browser.close();
  console.log(`\nDone: ${done} image(s).`);
  if (previewCount) console.log(`Preview folder: ${outRoot}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
