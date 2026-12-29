import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve, dirname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { onRequest } from "../functions/_middleware";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const BASE = "https://mattiaciuni.com";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jsonld": "application/ld+json; charset=utf-8",
};
function ext(path: string) { return path.slice(path.lastIndexOf(".")).toLowerCase(); }
const env = {
  ASSETS: {
    async fetch(request: Request) {
      const url = new URL(request.url);
      let rel = decodeURIComponent(url.pathname);
      if (!rel.startsWith("/")) rel = `/${rel}`;
      const target = resolve(OUT, `.${normalize(rel)}`);
      if (!target.startsWith(OUT)) return new Response("Forbidden", { status: 403 });
      let file = target;
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
      if (!existsSync(file) || statSync(file).isDirectory()) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      const body = readFileSync(file);
      const headers = new Headers({ "Content-Type": MIME[ext(file)] || "application/octet-stream", "Last-Modified": statSync(file).mtime.toUTCString() });
      return new Response(body, { status: 200, headers });
    },
  },
};

let failures = 0;
const check = (name: string, condition: boolean, detail = "") => {
  console.log(`${condition ? "PASS" : "FAIL"} ${name}${condition || !detail ? "" : ` — ${detail}`}`);
  if (!condition) failures += 1;
};

const ask = async (path: string, init: RequestInit = {}) => {
  const url = `${BASE}${path}`;
  return onRequest({
    request: new Request(url, init),
    env,
    async next() { return env.ASSETS.fetch(new Request(url, { headers: { Accept: "*/*" } })); },
    waitUntil: () => {},
  });
};

// Negotiation on the home page.
const html = await ask("/", { headers: { Accept: "text/html" } });
check("machine: HTML representation is 200 text/html", html.status === 200 && (html.headers.get("Content-Type") || "").startsWith("text/html"), `${html.status} ${html.headers.get("Content-Type")}`);
check("machine: HTML has Vary: Accept", html.headers.get("Vary") === "Accept", html.headers.get("Vary") || "");
const md = await ask("/", { headers: { Accept: "text/markdown" } });
check("machine: Markdown representation is 200 text/markdown", md.status === 200 && (md.headers.get("Content-Type") || "").startsWith("text/markdown"), `${md.status} ${md.headers.get("Content-Type")}`);
check("machine: Markdown has Vary: Accept", md.headers.get("Vary") === "Accept", md.headers.get("Vary") || "");
const plain = await ask("/", { headers: { Accept: "text/plain" } });
check("machine: Plain representation is 200 text/plain", plain.status === 200 && (plain.headers.get("Content-Type") || "").startsWith("text/plain"), `${plain.status} ${plain.headers.get("Content-Type")}`);
const json = await ask("/", { headers: { Accept: "application/json" } });
check("machine: JSON representation is 200 application/json", json.status === 200 && (json.headers.get("Content-Type") || "").startsWith("application/json"), `${json.status} ${json.headers.get("Content-Type")}`);
const jsonld = await ask("/", { headers: { Accept: "application/ld+json" } });
check("machine: JSON-LD representation is 200 application/ld+json", jsonld.status === 200 && (jsonld.headers.get("Content-Type") || "").startsWith("application/ld+json"), `${jsonld.status} ${jsonld.headers.get("Content-Type")}`);

// Quality and wildcard fallback.
const q = await ask("/", { headers: { Accept: "text/markdown;q=0.5, text/html;q=1" } });
check("machine: q values choose HTML", q.headers.get("Content-Type")?.startsWith("text/html") === true, q.headers.get("Content-Type") || "");
const star = await ask("/", { headers: { Accept: "*/*" } });
check("machine: wildcard chooses HTML", star.headers.get("Content-Type")?.startsWith("text/html") === true, star.headers.get("Content-Type") || "");
const four06 = await ask("/", { headers: { Accept: "image/png" } });
check("machine: unsupported Accept returns 406", four06.status === 406, `${four06.status}`);

// Representation-specific ETags and conditional requests.
const htmlEtag = html.headers.get("ETag");
const mdEtag = md.headers.get("ETag");
check("machine: HTML and Markdown ETags differ", !!htmlEtag && htmlEtag !== mdEtag, `${htmlEtag} vs ${mdEtag}`);
const notModified = await ask("/", { headers: { Accept: "text/html", "If-None-Match": htmlEtag || "" } });
check("machine: conditional If-None-Match returns 304", notModified.status === 304, `${notModified.status}`);
const head = await ask("/", { method: "HEAD", headers: { Accept: "text/html" } });
check("machine: HEAD returns 200 with Content-Length and no body", head.status === 200 && !!head.headers.get("Content-Length") && (await head.text()) === "", `${head.status} ${head.headers.get("Content-Length")}`);

// Cache isolation: sequential different Accept values must not leak.
const firstHtml = await ask("/", { headers: { Accept: "text/html" } });
const thenMd = await ask("/", { headers: { Accept: "text/markdown" } });
const thenHtml = await ask("/", { headers: { Accept: "text/html" } });
check("machine: no representation leakage after sequential requests", firstHtml.headers.get("Content-Type")?.startsWith("text/html") === true && thenMd.headers.get("Content-Type")?.startsWith("text/markdown") === true && thenHtml.headers.get("Content-Type")?.startsWith("text/html") === true, "leakage");

// Private and NDA gates.
const admin = await ask("/admin/", { headers: { Accept: "text/html" } });
check("machine: /admin/ is 404", admin.status === 404, `${admin.status}`);
const adminMd = await ask("/admin/feedback.md", { headers: { Accept: "text/markdown" } });
check("machine: private markdown is 404", adminMd.status === 404, `${adminMd.status}`);
const nda = await ask("/nda/", { headers: { Accept: "text/html" } });
check("machine: bare /nda/ is 404", nda.status === 404, `${nda.status}`);

// WebFinger.
const wf = await ask("/.well-known/webfinger?resource=acct:anyone@mattiaciuni.com", { headers: { Accept: "application/jrd+json" } });
check("machine: WebFinger known resource is 200", wf.status === 200 && (wf.headers.get("Content-Type") || "").includes("jrd+json"), `${wf.status} ${wf.headers.get("Content-Type")}`);
const wfBody = await wf.text();
check("machine: WebFinger subject is correct", wfBody.includes("acct:anyone@mattiaciuni.com") || wfBody.includes("https://mattiaciuni.com/"), "subject");
const wfUnknown = await ask("/.well-known/webfinger?resource=acct:nope@example.com", { headers: { Accept: "application/jrd+json" } });
check("machine: WebFinger unknown resource is 404", wfUnknown.status === 404, `${wfUnknown.status}`);

// Direct machine files and AI View.
const directMd = await ask("/index.md", { headers: { Accept: "text/markdown" } });
check("machine: /index.md is text/markdown", directMd.status === 200 && (directMd.headers.get("Content-Type") || "").startsWith("text/markdown"), `${directMd.status} ${directMd.headers.get("Content-Type")}`);
const directJson = await ask("/ai/data/index.json", { headers: { Accept: "application/json" } });
check("machine: /ai/data/index.json is application/json", directJson.status === 200 && (directJson.headers.get("Content-Type") || "").startsWith("application/json"), `${directJson.status} ${directJson.headers.get("Content-Type")}`);
const ai = await ask("/ai/", { headers: { Accept: "text/html" } });
const aiText = await ai.text();
check("machine: AI View has one inline style and no scripts", (aiText.match(/<style\b/g) || []).length === 1 && !/<script\b/i.test(aiText), `styles=${(aiText.match(/<style\b/g) || []).length} scripts=${(aiText.match(/<script\b/g) || []).length}`);
check("machine: AI View has HUMAN / AI / RAW selector", /aria-label="HUMAN \/ AI \/ RAW"/.test(aiText) && aiText.includes(">HUMAN<") && aiText.includes(">AI<") && aiText.includes(">RAW<"), "selector");
check("machine: AI View has announcement bar", /class="announcement"/.test(aiText), "announcement");
check("machine: AI View has no external font requests", !/fonts\.googleapis|fonts\.gstatic/i.test(aiText), "external fonts");

// Content parity sample.
const indexJson = JSON.parse(readFileSync(join(OUT, "ai", "index.json"), "utf8"));
check("machine: structured index brand is Anyone", indexJson.brand?.name === "Anyone" && indexJson.brand?.domain === "anyoneis.com", JSON.stringify(indexJson.brand));
check("machine: structured index has 63 AI pages", Array.isArray(indexJson.pages) && indexJson.pages.length === 63, `pages=${indexJson.pages?.length}`);
const indexMd = readFileSync(join(OUT, "index.md"), "utf8");
check("machine: Markdown contains title and canonical URL", /^# /m.test(indexMd) && indexMd.includes("Canonical URL:") && indexMd.includes(BASE), "markdown");
const plainIndex = readFileSync(join(OUT, "ai", "plain", "index.txt"), "utf8");
check("machine: Plain text is non-empty", plainIndex.trim().length > 100, `length=${plainIndex.length}`);

console.log(failures ? `FAIL machine: ${failures} check(s) failed` : "PASS machine: representation negotiation, cache isolation, Markdown, structured data and AI View checks passed");
process.exit(failures ? 1 : 0);
