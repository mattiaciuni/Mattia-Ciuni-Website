import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const failures = [];
const fail = (message) => failures.push(message);
const read = (path) => readFileSync(join(root, path), "utf8");

const headers = read("public/_headers");
for (const required of [
  "Content-Security-Policy:",
  "Strict-Transport-Security:",
  "X-Frame-Options: DENY",
  "X-Content-Type-Options: nosniff",
  "Referrer-Policy:",
  "Permissions-Policy:",
]) {
  if (!headers.includes(required)) fail(`missing security header: ${required}`);
}
if (!headers.includes("frame-ancestors 'none'")) fail("CSP must deny framing");
if (!headers.includes("base-uri 'none'")) fail("CSP must deny base URI");
if (!headers.includes("object-src 'none'")) fail("CSP must deny plugins");
if (!headers.includes("frame-src 'none'")) fail("CSP must deny frames");
if (!headers.includes("script-src-attr 'none'")) fail("CSP must deny inline event handlers");
if (!headers.includes("'wasm-unsafe-eval'")) fail("CSP must allow WebAssembly without full eval");
if (headers.includes("'unsafe-eval'")) fail("CSP must not allow unsafe-eval");
if (!/script-src-elem[^;]*https:\/\/scripts\.clarity\.ms/.test(headers)) fail("script-src-elem must allow the Clarity recorder host");
if (!/connect-src[^;]*https:\/\/gateway\.umami\.is/.test(headers)) fail("connect-src must allow the Umami Cloud collector");
if (!/connect-src[^;]*https:\/\/huggingface\.co/.test(headers) || !/connect-src[^;]*https:\/\/cdn\.jsdelivr\.net/.test(headers)) fail("connect-src must preserve Hugging Face and WASM runtime access");
if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(read("app/globals.css"))) fail("globals.css must not import external Google Fonts");
if (!/Pixelify_Sans/.test(read("app/layout.tsx"))) fail("Pixelify Sans must stay self-hosted through next/font");
if (!/data-host-url="https:\/\/gateway\.umami\.is"/.test(read("components/UmamiAnalytics.tsx"))) fail("Umami tracker must pin the gateway collector");
if (/default-src 'none'; style-src 'unsafe-inline'/.test(read("functions/media/[[path]].ts"))) fail("media CSP must not allow unnecessary inline styles");

const sourceRoots = ["app", "components", "functions", "lib", "scripts", "public"];
const files = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(ts|tsx|js|mjs|json|md|txt|css)$/.test(entry.name)) files.push(path);
  }
}
sourceRoots.forEach((dir) => walk(join(root, dir)));

const secretPatterns = [
  /(?:sk_live|rk_live|AKIA)[A-Za-z0-9_-]{12,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:password|secret|api[_-]?key)\s*[:=]\s*["'`](?!re_test_key|your_|change-me|example)[^"'`\n]{16,}["'`]/i,
];
for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (secretPatterns.some((pattern) => pattern.test(text))) fail(`possible secret in ${file}`);
  if (file.endsWith(".map")) fail(`source map tracked in ${file}`);
}

for (const forbidden of ["public/.env", "public/.env.local", "public/.dev.vars", "public/admin/feedback.md"]) {
  if (existsSync(join(root, forbidden))) fail(`private artifact exists: ${forbidden}`);
}
if (!existsSync(join(root, "app/.well-known/security.txt/route.ts"))) fail("security.txt route is missing");

if (failures.length) {
  console.error(failures.map((item) => `FAIL ${item}`).join("\n"));
  process.exit(1);
}
console.log(`PASS security audit (${files.length} source files checked)`);
