#!/usr/bin/env node
// Validates the OpenAI plugin submission package against the current public
// submission rules (Agent Plugins format: plugin.json + mcp.json + assets).
// These are local checks, not official OpenAI approval.
import { existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = process.argv[2] ? resolve(process.argv[2]) : join(root, "release/mattia-ciuni-chatgpt-plugin");
let failures = 0;
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
};

const pluginPath = join(pkgDir, "plugin.json");
const mcpPath = join(pkgDir, "mcp.json");
check("plugin.json exists", existsSync(pluginPath));
check("mcp.json exists", existsSync(mcpPath));
if (!existsSync(pluginPath) || !existsSync(mcpPath)) process.exit(1);

const plugin = JSON.parse(readFileSync(pluginPath, "utf8"));
const mcp = JSON.parse(readFileSync(mcpPath, "utf8"));
const openai = plugin.extensions?.["com.openai"] || {};
const iface = openai.interface || {};
const review = openai.review || {};
const publication = openai.publication || {};

check("Agent Plugins schema declared", plugin.$schema === "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
check("package name is valid kebab-case <= 64 chars", /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plugin.name || "") && plugin.name.length <= 64, plugin.name);
check("semantic version present", /^\d+\.\d+\.\d+$/.test(plugin.version || ""), plugin.version);
check("description within 4000 chars", typeof plugin.description === "string" && plugin.description.length > 0 && plugin.description.length <= 4000);
check("author identity present", plugin.author?.name === "Mattia Ciuni" && plugin.author?.email === "anyone@mattiaciuni.com" && String(plugin.author?.url).startsWith("https://"));
check("homepage is HTTPS", String(plugin.homepage).startsWith("https://"));

check("displayName <= 30 chars", typeof iface.displayName === "string" && iface.displayName.length > 0 && iface.displayName.length <= 30, iface.displayName);
check("shortDescription <= 30 chars", typeof iface.shortDescription === "string" && iface.shortDescription.length > 0 && iface.shortDescription.length <= 30, iface.shortDescription);
check("longDescription <= 4000 chars", typeof iface.longDescription === "string" && iface.longDescription.length > 0 && iface.longDescription.length <= 4000);
check("developerName <= 80 chars", typeof iface.developerName === "string" && iface.developerName.length > 0 && iface.developerName.length <= 80, iface.developerName);
check("category is Education & Research", iface.category === "Education & Research");
const urls = ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"];
for (const key of urls) {
  check(`${key} is HTTPS`, typeof iface[key] === "string" && iface[key].startsWith("https://") && iface[key].length <= 1024, iface[key]);
}
check("defaultPrompt has at most 3 unique prompts <= 128 chars", Array.isArray(iface.defaultPrompt) && iface.defaultPrompt.length > 0 && iface.defaultPrompt.length <= 3 && new Set(iface.defaultPrompt).size === iface.defaultPrompt.length && iface.defaultPrompt.every((p) => typeof p === "string" && p.length <= 128));
check("brandColor format #RRGGBB", /^#[0-9A-Fa-f]{6}$/.test(iface.brandColor || ""));
if (iface.brandColorDark) check("brandColorDark format #RRGGBB", /^#[0-9A-Fa-f]{6}$/.test(iface.brandColorDark));

// Icons
for (const key of ["logo", "composerIcon"]) {
  const rel = iface[key];
  check(`${key} path present`, typeof rel === "string" && rel.startsWith("./"), String(rel));
  if (typeof rel !== "string") continue;
  const file = join(pkgDir, rel);
  check(`${key} file exists`, existsSync(file));
  if (!existsSync(file)) continue;
  const size = statSync(file).size;
  check(`${key} <= 5 MiB`, size <= 5 * 1024 * 1024, `${size} bytes`);
  const buf = readFileSync(file);
  const isPng = buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  check(`${key} is PNG`, isPng);
  if (isPng) {
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    check(`${key} is square and >= 48px and <= 4096px`, w === h && w >= 48 && w <= 4096, `${w}x${h}`);
  }
}
for (const key of ["logoDark", "composerIconDark"]) {
  if (iface[key]) check(`${key} file exists`, existsSync(join(pkgDir, iface[key])));
}

// MCP configuration
const server = mcp.mcpServers?.["mattia-ciuni"];
check("single remote MCP server configured", Object.keys(mcp.mcpServers || {}).length === 1 && Boolean(server));
check("MCP transport is streamable-http", server?.type === "streamable-http");
check("MCP URL is the production endpoint", server?.url === "https://mattiaciuni.com/mcp");
check("MCP auth type is none", server?.extensions?.["com.openai"]?.auth?.type === "none");
check("no auth headers or credentials in package", !/authorization|bearer|api[_-]?key|client_secret|password/i.test(readFileSync(mcpPath, "utf8") + readFileSync(pluginPath, "utf8")));

// Review cases
const pos = review.test_cases?.positive || [];
const neg = review.test_cases?.negative || [];
check("exactly 5 positive review cases", pos.length === 5, String(pos.length));
check("exactly 3 negative review cases", neg.length === 3, String(neg.length));
check("positive cases have prompt, tools and expected behavior", pos.every((c) => c.description && c.prompt && c.tools_triggered && c.expected_behavior));
check("negative cases have description and prompt", neg.every((c) => c.description && c.prompt));
check("commerce is declared false", review.commerce === false && typeof review.commerce_description === "string");
check("country availability unrestricted (empty allowlist)", Array.isArray(publication.countries) && publication.countries.length === 0);
check("release notes present", typeof publication.release_notes === "string" && publication.release_notes.length > 10);
const hasDemo = typeof review.demo_recording_url === "string" && /^https:\/\//.test(review.demo_recording_url);
check("demo recording URL present (required for MCP review)", hasDemo, hasDemo ? review.demo_recording_url : "MISSING — package is incomplete until Mattia records and uploads the walkthrough");
check("no reviewer credentials inside package", !review.test_credentials && !review.reviewer_instructions);
check("no lifecycle hooks or app references in package", !plugin.hooks && !plugin.apps && !existsSync(join(pkgDir, "hooks")) && !existsSync(join(pkgDir, ".app.json")));
const forbiddenFiles = readdirSync(pkgDir).filter((name) => /\.env|secret|credential/i.test(name));
check("no secrets or environment files in package", forbiddenFiles.length === 0, forbiddenFiles.join(", "));
check("no repository source tree in package", !existsSync(join(pkgDir, "app")) && !existsSync(join(pkgDir, "node_modules")) && !existsSync(join(pkgDir, "public")));

console.log(`\n${results.filter((r) => r.ok).length} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
