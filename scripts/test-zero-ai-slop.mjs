// Scoped regression checks for the zero-AI-slop editorial audit.
// Static checks always run. Live checks run when the base URL answers.
// Usage: node scripts/test-zero-ai-slop.mjs [--base=http://localhost:3001]
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (rel) => readFileSync(join(root, rel), "utf8");

const home = read("app/page.tsx");
const localizedHome = read("app/[locale]/[slug]/page.tsx");
const identityPages = read("lib/identity-pages.ts");
const about = read("app/about/page.tsx");
const newsletter = read("lib/newsletter-copy.ts");
const newsletterComponent = read("components/NewsletterSection.tsx");
const feedbackForm = read("components/FeedbackForm.tsx");
const careersForm = read("components/CareersApplicationForm.tsx");
const projectPageSource = read("components/ToMindsPage.tsx");

// 01 - Retired generic or aphoristic homepage copy does not come back.
for (const retired of [
  "Verification over vibes",
  "Small teams, heavy leverage",
  "AI tools multiplied my output",
  "The best ideas survive attack",
]) {
  assert.ok(!home.includes(retired), `homepage still contains retired copy: ${retired}`);
  assert.ok(!localizedHome.includes(retired), `localized homepage still contains retired copy: ${retired}`);
}
for (const kept of [
  "Start with the part that can fail.",
  "Check claims before publishing.",
  "Keep the team small.",
  "Publish the architecture first.",
]) {
  assert.ok(home.includes(kept), `homepage is missing the rewritten principle: ${kept}`);
}

// 02 - Forced-contrast identity copy is removed in every language.
for (const retired of [
  "ToMinds is not a traditional social network",
  "ToMinds non è un social network tradizionale",
  "ToMinds n'est pas un réseau social traditionnel",
  "ToMinds no es una red social tradicional",
  "kein klassisches soziales Netzwerk",
  "An Intelligence Network, not another assistant",
  "non un altro assistente",
  "pas un assistant de plus",
  "no otro asistente",
  "kein weiterer Assistent",
]) {
  assert.ok(!identityPages.includes(retired), `identity pages still contain forced contrast: ${retired}`);
  assert.ok(!about.includes(retired), `about page still contains forced contrast: ${retired}`);
  assert.ok(!localizedHome.includes(retired), `localized home still contains forced contrast: ${retired}`);
}

// 03 - Feedback copy is specific and the modal renders its reviewed note.
assert.ok(!home.includes("You share what you see"));
assert.ok(!read("lib/i18n-ui.ts").includes("You share what you see"));
assert.ok(!feedbackForm.includes('"{text.reviewed}"'), "feedback modal still renders a literal placeholder");
assert.ok(feedbackForm.includes('{state === "error" ? error : text.reviewed}'));

// 04 - Newsletter copy states the terms once and localizes the policy link.
for (const retired of ["No spam, no growth hacks", "Niente spam", "Pas de spam", "Sin spam ni growth", "Kein Spam"]) {
  assert.ok(!newsletter.includes(retired), `newsletter copy still contains: ${retired}`);
}
assert.ok(newsletter.includes("Unsubscribe at any time. Your address is not shared."));
assert.ok(newsletterComponent.includes("showHeading = true"));
assert.ok(newsletterComponent.includes("confidentialité"));

// 05 - Stale company label removed from the application form.
assert.ok(!careersForm.includes("Why Noesia"), "application form still says Why Noesia");
assert.ok(careersForm.includes("Why this role, why you"));

// 06 - Ordinary components do not scale images or slide chevrons on hover.
const protectedFiles = new Set([
  "components/SiteRagChat.tsx", "components/DeferredSiteRagChat.tsx", "components/BrainEntity.tsx",
  "components/MindBubbles.tsx", "components/MindComposer.tsx", "components/MindCursor.tsx",
  "components/MindTooltip.tsx", "components/MindVoiceBar.tsx", "components/TopicDotArt.tsx",
]);
function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry !== "admin" && entry !== "ui") yield* walk(path);
    } else if ([".tsx", ".ts"].includes(extname(path))) {
      yield path;
    }
  }
}
const motionOffenders = [];
for (const file of [...walk(join(root, "app")), ...walk(join(root, "components"))]) {
  const rel = file.slice(root.length + 1).split("\\").join("/");
  if (protectedFiles.has(rel)) continue;
  readFileSync(file, "utf8").split("\n").forEach((line, index) => {
    if (/group-hover:scale|group-hover:translate-x|hover:scale/.test(line)) motionOffenders.push(`${rel}:${index + 1}`);
  });
}
assert.deepEqual(motionOffenders, [], `hover scaling or sliding is still present: ${motionOffenders.join(", ")}`);

// 07 - Person and Organization entities agree across pages.
assert.ok(home.includes('"@id": `${base}/#organization`'));
assert.ok(home.includes("Object.values(site.social)"));
assert.ok(projectPageSource.includes('"@id": `${base}/#organization`'));
assert.ok(projectPageSource.includes('"@id": `${base}/#mattia-ciuni`'));
assert.ok(about.includes('"@id": `${base}/#organization`'));

// 08 - Link labels match the actual collections and section headings are specific.
assert.ok(!read("app/feedback/page.tsx").includes("What people are saying"));
assert.ok(!read("app/link/page.tsx").includes("Short logs, built in public"));
assert.ok(!about.includes('previousWorkNote.replace("public archive"'), "about page splits the archive sentence around the link");
assert.ok(!newsletterComponent.includes('"privacy" : "privacy"'), "newsletter policy link label is not localized");

// 09 - Empty states describe reality without placeholder phrasing.
assert.ok(!read("app/videos/page.tsx").includes("The camera is waiting."));
assert.ok(!read("app/voice-notes/page.tsx").includes("The microphone is on its way."));

// Optional live checks when the local server answers.
const baseArg = process.argv.find((arg) => arg.startsWith("--base="));
const base = (baseArg ? baseArg.slice(7) : "http://localhost:3001").replace(/\/$/, "");
async function live() {
  let homeHtml;
  try {
    const response = await fetch(`${base}/`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) return;
    homeHtml = await response.text();
  } catch {
    return;
  }
  assert.ok(homeHtml.includes("Start with the part that can fail."), "served homepage is missing the rewritten principles");
  assert.ok(!homeHtml.includes("Verification over vibes"), "served homepage still contains retired copy");
  assert.ok(!homeHtml.includes("Small teams, heavy leverage"), "served homepage still contains retired copy");
  assert.ok(!homeHtml.includes("The camera is waiting."));
  const aboutResponse = await fetch(`${base}/about/`);
  if (aboutResponse.ok) {
    assert.ok(!(await aboutResponse.text()).includes("not a traditional social network"), "served about page still contains the forced contrast");
  }
  const locales = ["/it/", "/fr/", "/es/", "/de/"];
  for (const locale of locales) {
    const response = await fetch(`${base}${locale}`);
    assert.ok(response.ok, `localized home did not answer: ${locale}`);
    const html = await response.text();
    assert.ok(!html.includes("Verification over vibes"), `localized home still contains retired copy: ${locale}`);
  }
  console.log(`live: rendered pages at ${base} match the editorial changes`);
}
await live();
console.log("PASS zero-AI-slop regression checks");
