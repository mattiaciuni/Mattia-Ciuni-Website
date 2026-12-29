/**
 * LinkedIn distribution for mattiaciuni.com: at most two posts per day
 * (Europe/Rome), idempotent, with a UTM-tagged link to the live article.
 *
 *   npx tsx scripts/distribute-linkedin.mts             # publish or draft for today
 *   npx tsx scripts/distribute-linkedin.mts --dry-run   # print drafts, write nothing
 *
 * Env: LINKEDIN_ACCESS_TOKEN, LINKEDIN_AUTHOR_URN (for example urn:li:person:xxxx).
 * Without credentials the script writes human-reviewable drafts under
 * editorial/linkedin-drafts/ and reports them as drafts, never as published.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { posts } from "../lib/posts";
import { isPublished } from "../lib/publication";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATE_PATH = join(ROOT, "editorial", "distribution-state.json");
const DRAFT_DIR = join(ROOT, "editorial", "linkedin-drafts");
const SITE = "https://mattiaciuni.com";
const TZ = "Europe/Rome";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const token = process.env.LINKEDIN_ACCESS_TOKEN ?? "";
const author = process.env.LINKEDIN_AUTHOR_URN ?? "";
const live = Boolean(token && author);

type State = {
  telegram: { notified: Record<string, unknown>; offset: number; last_poll: string | null; paused: boolean };
  linkedin: { posted: Record<string, { id: string | null; mode: string; posted_at: string }> };
};

function loadState(): State {
  if (!existsSync(STATE_PATH)) {
    return { telegram: { notified: {}, offset: 0, last_poll: null, paused: false }, linkedin: { posted: {} } };
  }
  return JSON.parse(readFileSync(STATE_PATH, "utf8"));
}
function saveState(state: State) {
  if (dryRun) return;
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");
}
function romeDay() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function romeMinutes() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return Number(v("hour")) * 60 + Number(v("minute"));
}

function utmUrl(slug: string) {
  return `${SITE}/thoughts/${slug}/?utm_source=linkedin&utm_medium=social&utm_campaign=thoughts`;
}

function draftText(post: (typeof posts)[number]) {
  const headings = post.content.filter((b) => b.type === "h2").slice(0, 3).map((b) => (b.type === "h2" ? b.text : ""));
  const points = headings.length
    ? headings.map((h) => `• ${h}`).join("\n")
    : "• The argument, the countercase and the practical consequence.";
  return [
    post.description,
    "",
    "Three questions the piece works through:",
    points,
    "",
    `Full argument, sources and countercase: ${utmUrl(post.slug)}`,
    "",
    "#KnowledgeEconomy #AI #Anyone",
  ].join("\n");
}

function saveDraft(day: string, post: (typeof posts)[number]) {
  mkdirSync(DRAFT_DIR, { recursive: true });
  const path = join(DRAFT_DIR, `${day}-${post.slug}.md`);
  const body = [
    `# LinkedIn draft — ${post.title}`,
    "",
    `- Article: ${SITE}/thoughts/${post.slug}/`,
    `- Canonical UTM link: ${utmUrl(post.slug)}`,
    `- Cover asset: public/thoughts/${post.slug}/cover.png`,
    `- Status: draft for review (no LinkedIn credentials configured)`,
    "",
    "---",
    "",
    draftText(post),
    "",
  ].join("\n");
  writeFileSync(path, body, "utf8");
  return path;
}

async function postToLinkedIn(post: (typeof posts)[number]) {
  const response = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "LinkedIn-Version": "202411",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author,
      commentary: draftText(post),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      content: { article: { source: utmUrl(post.slug), title: post.title, description: post.description } },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });
  if (!response.ok) throw new Error(`linkedin_post_${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.headers.get("x-restli-id") ?? null;
}

const state = loadState();
const day = romeDay();
const nowMinutes = romeMinutes();
const todaysPublished = posts
  .filter((p) => p.date === day && isPublished(p.date, p.time))
  .filter((p) => p.time ? nowMinutes >= Number(p.time.slice(0, 2)) * 60 + Number(p.time.slice(3)) : true)
  .filter((p) => !state.linkedin.posted[p.slug]);

// Cap: two per day. Drafts are only created for the day's published pieces.
const draftedToday = Object.keys(state.linkedin.posted).filter((slug) => state.linkedin.posted[slug].posted_at.startsWith(day)).length;

if (state.telegram.paused) {
  console.log("linkedin: distribution paused in state, no posts or drafts created");
  process.exit(0);
}

let remaining = Math.max(0, 2 - draftedToday);
const chosen = todaysPublished.slice(0, remaining);
if (!chosen.length) {
  console.log(`linkedin: no eligible unpublished article for ${day} (cap ${draftedToday}/2)`);
  process.exit(0);
}
for (const post of chosen) {
  if (!live || dryRun) {
    const path = dryRun ? "(dry-run, not written)" : saveDraft(day, post);
    console.log(`[${live ? "dry-run" : "draft"}] ${post.slug} → ${path}`);
    console.log(draftText(post));
    console.log("---");
    if (!dryRun) {
      state.linkedin.posted[post.slug] = { id: null, mode: "draft", posted_at: new Date().toISOString() };
      saveState(state);
    }
    continue;
  }
  const id = await postToLinkedIn(post);
  state.linkedin.posted[post.slug] = { id, mode: "published", posted_at: new Date().toISOString() };
  saveState(state);
  console.log(`linkedin: published ${post.slug} (${id ?? "no id returned"})`);
}
