/**
 * Build-time identity parity gate.
 *
 * Runs after every generator, against the final exported package in `out/`.
 * The human pages, AI View, Markdown cards, JSON-LD, llms files, RAG corpus,
 * sitemaps, feed and redirects must all describe the same identity, the same
 * published inventory and the same canonical routes. A generator that drifts
 * from lib/brand.ts (or a scheduled article that leaks into a machine index)
 * fails the build instead of shipping a contradiction.
 *
 * Historical prose and preserved articles keep their original wording; this
 * gate only checks current-identity surfaces and machine representations.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BRAND } from "../lib/brand";
import { identity } from "../lib/identity";
import { site } from "../lib/site";
import { isSearchArchive } from "../lib/seo";
import { posts, scheduledPosts } from "../lib/posts";
import { notes } from "../lib/notes";
import { feedback } from "../lib/feedback";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const base = site.url.replace(/\/$/, "");
const LOCALES = ["it", "fr", "es", "de"] as const;

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
};
const has = (rel: string) => existsSync(join(out, rel));
const read = (rel: string) => readFileSync(join(out, rel), "utf8");
const staleBrand = /ToMinds|To Minds/i;

if (!has("index.html")) {
  console.error("FAIL identity parity: out/index.html is missing; run npm run build first");
  process.exit(1);
}

const home = read("index.html");
const jsonLdBlocks = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
});
const person = jsonLdBlocks.find((g) => g?.["@type"] === "Person");
const organization = jsonLdBlocks.find((g) => g?.["@type"] === "Organization");
const website = jsonLdBlocks.find((g) => g?.["@type"] === "WebSite");

// --- canonical identity surfaces -----------------------------------------
const homeTitle = (home.match(/<title>([^<]*)<\/title>/)?.[1] ?? "").replace(/&amp;/g, "&");
check("home title uses the canonical role", homeTitle === identity.homeTitle, `"${homeTitle}" vs "${identity.homeTitle}"`);
check("home meta description uses the canonical profile descriptor", home.includes(identity.profileDescriptor));
check("home canonical is the personal origin", home.includes(`<link rel="canonical" href="${base}/"`));
check("Person JSON-LD jobTitle matches BRAND.role", person?.jobTitle === identity.role, String(person?.jobTitle));
check("Person JSON-LD lists every declared social profile", (person?.sameAs ?? []).length >= Object.keys(site.social).length);
check("Organization JSON-LD name matches BRAND.name", organization?.name === BRAND.name, String(organization?.name));
check("Organization JSON-LD url matches BRAND.website", organization?.url === BRAND.website, String(organization?.url));
check("Organization JSON-LD slogan matches BRAND.tagline", organization?.slogan === BRAND.tagline);
check("WebSite JSON-LD names the person", website?.name === identity.person);
check("home does not present the retired brand as current", !staleBrand.test(home));

for (const page of ["about/index.html", "work/index.html", "work/anyone/index.html"]) {
  const html = has(page) ? read(page) : "";
  check(`${page} exists and names ${BRAND.name}`, Boolean(html) && html.includes(BRAND.name));
  check(`${page} does not present the retired brand as current`, !staleBrand.test(html));
}
check("about page uses the canonical role", read("about/index.html").includes(identity.role));

// --- localized routes ------------------------------------------------------
for (const locale of LOCALES) {
  const homePath = `${locale}/index.html`;
  const workPath = `${locale}/work/anyone/index.html`;
  const workMd = `${locale}/work/anyone.md`;
  const html = has(homePath) ? read(homePath) : "";
  check(`${homePath} exists and names ${BRAND.name}`, Boolean(html) && html.includes(BRAND.name));
  check(`${homePath} does not present the retired brand as current`, !staleBrand.test(html));
  check(`${workPath} exists and links ${BRAND.name}`, has(workPath) && read(workPath).includes(BRAND.name));
  check(`${workMd} markdown card exists`, has(workMd));
  check(`no legacy /${locale}/work/tominds/ page is exported`, !has(`${locale}/work/tominds/index.html`));
}

// --- canonical project route and markdown cards ---------------------------
check("canonical /work/anyone/ page is exported", has("work/anyone/index.html"));
check("canonical /work/anyone.md card is exported", has("work/anyone.md"));
check("no legacy /work/tominds/ page is exported", !has("work/tominds/index.html"));
check("no legacy /work/to-minds/ page is exported", !has("work/to-minds/index.html"));
for (const md of ["index.md", "about.md", "work.md", "work/anyone.md"]) {
  const card = has(md) ? read(md) : "";
  check(`${md} names ${BRAND.name} and not the retired brand`, Boolean(card) && card.includes(BRAND.name) && !staleBrand.test(card));
}
check("work markdown card carries the canonical role", read("work.md").includes(identity.role) || read("work.md").includes(BRAND.name));

// --- AI View ----------------------------------------------------------------
check("AI View home exists", has("ai/index.html"));
const aiHome = has("ai/index.html") ? read("ai/index.html") : "";
check("AI View home is semantic HTML with no script", Boolean(aiHome) && !/<script\b/i.test(aiHome) && aiHome.includes(BRAND.name));
check("AI View home does not present the retired brand as current", !staleBrand.test(aiHome));
check("llms.txt exists and carries canonical brand", has("llms.txt") && read("llms.txt").includes(`Canonical brand: ${BRAND.name} — official domain ${BRAND.website}`));
check("llms.txt carries canonical role", has("llms.txt") && read("llms.txt").includes(BRAND.role));
const llmsFull = has("llms-full.txt") ? read("llms-full.txt") : "";
check("llms-full.txt exists and carries canonical brand", Boolean(llmsFull) && llmsFull.includes(BRAND.name));
check("llms-full.txt does not present the retired brand as current", !staleBrand.test(llmsFull));

const aiIndex = has("ai/index.json") ? JSON.parse(read("ai/index.json")) : null;
check("ai/index.json brand matches lib/brand.ts",
  aiIndex?.brand?.name === BRAND.name &&
    aiIndex?.brand?.domain === BRAND.domain &&
    aiIndex?.brand?.website === BRAND.website &&
    aiIndex?.brand?.founder === BRAND.founder,
  JSON.stringify(aiIndex?.brand));
check("ai/index.json counts match the published inventory",
  aiIndex?.counts?.articles === posts.length && aiIndex?.counts?.notes === notes.length && aiIndex?.counts?.feedback === feedback.length,
  `articles ${aiIndex?.counts?.articles}/${posts.length}, notes ${aiIndex?.counts?.notes}/${notes.length}, feedback ${aiIndex?.counts?.feedback}/${feedback.length}`);
check("ai/index.json page list length matches its count", aiIndex?.pages?.length === aiIndex?.counts?.aiPages);
check("ai/index.json does not present the retired brand as current", !staleBrand.test(has("ai/index.json") ? read("ai/index.json") : ""));

// Every published article has an AI View page; no scheduled article does.
const missingAiArticles = posts.filter((p) => !has(`ai/articles/${p.slug}/index.html`)).map((p) => p.slug);
check("every published article has an AI View page", missingAiArticles.length === 0, missingAiArticles.slice(0, 5).join(", "));
const leakedScheduledAi = scheduledPosts.filter((p) => has(`ai/articles/${p.slug}/index.html`)).map((p) => p.slug);
check("no scheduled article has an AI View page", leakedScheduledAi.length === 0, leakedScheduledAi.slice(0, 5).join(", "));
const leakedScheduledThinking = scheduledPosts.filter((p) => has(`thoughts/${p.slug}/index.html`)).map((p) => p.slug);
check("no scheduled article is exported as a Thought page", leakedScheduledThinking.length === 0, leakedScheduledThinking.slice(0, 5).join(", "));

// --- Markdown cards and RAG corpus -----------------------------------------
const missingCards = posts.filter((p) => !has(`thoughts/${p.slug}.md`)).map((p) => p.slug);
check("every published article has a markdown card", missingCards.length === 0, missingCards.slice(0, 5).join(", "));
const rag = has("rag/index.json") ? JSON.parse(read("rag/index.json")) : null;
const ragUrls = new Set((rag?.entries ?? []).map((e: { url: string }) => e.url));
const missingFromRag = posts.filter((p) => !ragUrls.has(`/thoughts/${p.slug}/`)).map((p) => p.slug);
check("RAG corpus includes every published article", missingFromRag.length === 0, missingFromRag.slice(0, 5).join(", "));
const scheduledInRag = scheduledPosts.filter((p) => ragUrls.has(`/thoughts/${p.slug}/`)).map((p) => p.slug);
check("RAG corpus includes no scheduled article", scheduledInRag.length === 0, scheduledInRag.slice(0, 5).join(", "));
const privateRag = [...ragUrls].filter((url) =>
  url === "/admin/" || url.startsWith("/admin/") || url === "/nda/" || /^\/(?:[a-z]{2}\/)?careers\/[^/]+\/(?:apply|confirmed|preview|thank-you)\/$/.test(url),
);
check("RAG corpus excludes private and application-only paths", privateRag.length === 0, privateRag.slice(0, 5).join(", "));
check("RAG corpus does not present the retired brand as current", !staleBrand.test(has("rag/index.json") ? read("rag/index.json") : ""));

// --- sitemaps and feeds ----------------------------------------------------
const locs = (rel: string) => [...read(rel).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().every((v, i) => v === [...b].sort()[i]);

const thoughtsMap = locs("sitemap-thoughts.xml");
const notesMap = locs("sitemap-notes.xml");
const feedbackMap = locs("sitemap-feedback.xml");
const ALL_LOCALES = ["en", "it", "fr", "es", "de"];
const variants = (path: string) => [`${base}${path}`, ...ALL_LOCALES.map((locale) => `${base}/${locale}${path}`)];
check("sitemap-thoughts matches the published article set in every language plus the /thoughts/ archive",
  sameSet(thoughtsMap, [`${base}/thoughts/`, ...posts.filter((p) => !isSearchArchive(`/thoughts/${p.slug}/`)).flatMap((p) => variants(`/thoughts/${p.slug}/`))]),
  `${thoughtsMap.length} sitemap vs ${posts.length * 6 + 1} expected`);
check("sitemap-notes matches the published note set in every language plus the /notes/ archive",
  sameSet(notesMap, [`${base}/notes/`, ...notes.filter((n) => !isSearchArchive(`/notes/${n.slug}/`)).flatMap((n) => variants(`/notes/${n.slug}/`))]),
  `${notesMap.length} sitemap vs ${notes.length * 6 + 1} expected`);
check("sitemap-feedback matches the published feedback set in every language plus the /feedback/ archive",
  sameSet(feedbackMap, [`${base}/feedback/`, ...feedback.flatMap((f) => variants(`/feedback/${f.slug}/`))]),
  `${feedbackMap.length} sitemap vs ${feedback.length * 6 + 1} expected`);
const allSitemapUrls = new Set([...thoughtsMap, ...notesMap, ...feedbackMap]);
const futureInSitemaps = scheduledPosts.filter((p) => allSitemapUrls.has(`${base}/thoughts/${p.slug}/`)).map((p) => p.slug);
check("no scheduled article appears in any sitemap", futureInSitemaps.length === 0, futureInSitemaps.slice(0, 5).join(", "));
const sitemapIndex = read("sitemap.xml");
check("sitemap index references the four content sitemaps",
  ["sitemap-home.xml", "sitemap-thoughts.xml", "sitemap-notes.xml", "sitemap-feedback.xml"].every((name) => sitemapIndex.includes(`${base}/${name}`)));
check("robots.txt declares the canonical sitemap", has("robots.txt") && read("robots.txt").includes(`Sitemap: ${base}/sitemap.xml`));
const feed = has("feed.xml") ? read("feed.xml") : "";
check("RSS feed exists and names the canonical site", Boolean(feed) && feed.includes(base) && !staleBrand.test(feed));

// --- redirects: one hop, old project routes only ---------------------------
const redirectSource = read("_redirects");
const rules = new Map<string, string>();
const statuses = new Map<string, string>();
for (const line of redirectSource.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const [from, to, status] = trimmed.split(/\s+/);
  if (!from || !to || !status) continue;
  if (!/^30[1278]$/.test(status)) continue;
  rules.set(from, to);
  statuses.set(from, status);
}
check("redirect rule count stays below the Cloudflare 100-rule limit", rules.size <= 100, `${rules.size} rules`);
const chain = [...rules].filter(([, to]) => rules.has(to));
check("no redirect target chains into another redirect", chain.length === 0, chain.slice(0, 5).map(([a]) => a).join(", "));
const redirectChecks: Array<[string, string]> = [];
for (const locale of ["", "en", ...LOCALES]) {
  const prefix = locale ? `/${locale}` : "";
  for (const old of ["/work/tominds", "/work/to-minds"]) {
    redirectChecks.push([`${prefix}${old}/`, `${prefix}/work/anyone/`]);
    redirectChecks.push([`${prefix}${old}`, `${prefix}/work/anyone/`]);
  }
  redirectChecks.push([`${prefix}/work/tominds.md`, `${prefix}/work/anyone.md`]);
}
const wrongRedirects = redirectChecks.filter(([from, to]) => rules.get(from) !== to || statuses.get(from) !== "301");
check("every legacy project route and markdown card redirects in one hop", wrongRedirects.length === 0, wrongRedirects.slice(0, 6).map(([from]) => from).join(", "));

// A scheduled post must not be a permanent redirect destination or a dead link.
const futureRedirectFailures: string[] = [];
for (const locale of ["", "en", ...LOCALES]) {
  const prefix = locale ? `/${locale}` : "";
  for (const [old, current] of [
    ["why-im-building-tominds", "why-im-building-anyone"],
    ["tominds-ambition-not-achievement", "anyone-ambition-not-achievement"],
  ]) {
    const article = `${prefix}/thoughts/${current}/`;
    const file = article.slice(1) + "index.html";
    const ready = has(file) && read(file).includes(`rel="canonical" href="${base}${article}"`);
    for (const suffix of ["/", "", ".md"]) {
      const from = `${prefix}/thoughts/${old}${suffix}`;
      const extension = suffix === ".md" ? ".md" : "/";
      const to = ready ? `${prefix}/thoughts/${current}${extension}` : `${prefix}/work/anyone${extension}`;
      const exported = extension === ".md" ? to.slice(1) : to.slice(1) + "index.html";
      if (rules.get(from) !== to || statuses.get(from) !== (ready ? "301" : "302") || !has(exported)) futureRedirectFailures.push(from);
    }
  }
}
check("legacy article redirects only target published content", futureRedirectFailures.length === 0, futureRedirectFailures.slice(0, 6).join(", "));

// --- generated files carry no stale current identity ----------------------
const staleOnCoreMachines = ["llms.txt", "ai/index.json", "sitemap-thoughts.xml", "sitemap-notes.xml", "sitemap-feedback.xml", "feed.xml", "robots.txt"]
  .filter((rel) => has(rel) && staleBrand.test(read(rel)));
check("current machine surfaces do not carry the retired brand", staleOnCoreMachines.length === 0, staleOnCoreMachines.join(", "));

// --- private paths are not exported ---------------------------------------
check("admin route is not exported", !has("admin/index.html") && !has("admin/feedback.md"));
check("issues index has no admin or application URLs",
  !(aiIndex?.pages ?? []).some((p: { humanUrl?: string }) => /\/(?:admin|nda)\/|careers\/[^/]+\/(?:apply|confirmed|preview|thank-you)\/$/.test(p.humanUrl ?? "")));

// --- public discovery artefacts that this repository actually ships -------
for (const rel of [".well-known/api-catalog", ".well-known/oauth-protected-resource", ".well-known/agent-skills/index.json"]) {
  check(`${rel} is exported`, has(rel));
}
const discovery = read(".well-known/api-catalog");
check("discovery catalogue uses the canonical origin", discovery.includes(base) && !staleBrand.test(discovery));

// --- middleware controls (source contract) --------------------------------
const middleware = readFileSync(join(root, "functions", "_middleware.ts"), "utf8");
check("middleware sets Vary: Accept on markdown negotiation", middleware.includes('Vary: "Accept"'));
check("middleware sets Vary: Accept on HTML responses", middleware.includes('headers.set("Vary", mergeVary(headers.get("Vary"), "Accept"))'));
check("middleware denies private paths before reading assets", middleware.includes("isPrivate") && middleware.includes("privatePath.endsWith(\".md\")"));

// --- public knowledge / MCP identity and protocol gates -------------------
const snapshot = has("knowledge/snapshot.json") ? JSON.parse(read("knowledge/snapshot.json")) : null;
const staleIdentity = /0AIDev|mciunim|m@knowcomputer\.com|x\.com\/mattiaciuni\b/;
check("knowledge snapshot carries the canonical contact email", snapshot?.identity?.email === identity.email, String(snapshot?.identity?.email));
const sameAs: string[] = Array.isArray(snapshot?.identity?.sameAs) ? snapshot.identity.sameAs : [];
const socialUrls = Object.values(identity.social);
check("knowledge snapshot carries every canonical social profile", socialUrls.every((url) => sameAs.includes(url)), sameAs.join(", "));
check("knowledge snapshot contains no stale identity", !staleIdentity.test(JSON.stringify(snapshot?.identity ?? {})));
const wellKnownOpenApi = has(".well-known/openapi.json") ? JSON.parse(read(".well-known/openapi.json")) : null;
check("well-known OpenAPI advertises implemented MCP and A2A", wellKnownOpenApi?.["x-protocols"]?.serverSideMcp === true && wellKnownOpenApi?.["x-protocols"]?.a2aAgent === true);
check("well-known OpenAPI does not deny MCP", !/no server-side MCP/i.test(wellKnownOpenApi?.info?.description || ""));
const aiProtocols = aiIndex?.representations?.protocols;
check("ai/index.json advertises implemented MCP and A2A", aiProtocols?.serverSideMcp === true && aiProtocols?.a2aAgent === true && aiProtocols?.mcp?.endpoint === `${base}/mcp`);
const llmsText = has("llms.txt") ? read("llms.txt") : "";
check("llms.txt advertises MCP instead of denying it", llmsText.includes(`${base}/mcp`) && !/no server-side MCP/i.test(llmsText));
const agentSkill = read(".well-known/agent-skills/read-and-cite-mattia-ciuni/SKILL.md");
check("agent skill advertises MCP without contradiction", agentSkill.includes("/mcp") && !/no server-side MCP server/i.test(agentSkill));
check("support page is exported", has("support/index.html"));
check("support page shows the canonical contact", has("support/index.html") && read("support/index.html").includes(identity.email));
const privacyHtml = has("privacy/index.html") ? read("privacy/index.html") : "";
check("privacy policy covers MCP query processing and logs", /mcp/i.test(privacyHtml) && /in-memory/i.test(privacyHtml));
const termsHtml = has("terms/index.html") ? read("terms/index.html") : "";
check("terms cover the read-only machine interfaces", /read-only/i.test(termsHtml) && /\/mcp/i.test(termsHtml));

// --- exported file count summary ------------------------------------------
const countHtml = (dir: string): number =>
  readdirSync(dir, { withFileTypes: true }).reduce((acc, entry) => {
    if (entry.isDirectory()) return acc + countHtml(join(dir, entry.name));
    return acc + (entry.name.endsWith(".html") ? 1 : 0);
  }, 0);

console.log(
  `identity parity: ${posts.length} published articles, ${scheduledPosts.length} scheduled, ` +
    `${notes.length} notes, ${feedback.length} feedback, ${countHtml(out)} exported HTML files`,
);
process.exit(failures ? 1 : 0);
