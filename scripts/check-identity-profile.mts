/**
 * Identity profile-image gate.
 *
 * One canonical photograph, one registry, every representation. Runs after the
 * generators against the exported package (`out/`) and exercises the MCP
 * identity tools against the shipped snapshot.
 */
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import registry from "../lib/identity-registry.json";
import { getContact, getContext, getProfile } from "../functions/lib/knowledge";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const imageUrl = registry.profileImage.url;
let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok || !detail ? "" : ` — ${detail}`}`);
  if (!ok) failures += 1;
};
const has = (rel: string) => existsSync(join(out, rel));
const read = (rel: string) => readFileSync(join(out, rel), "utf8");

if (!has("index.html")) {
  console.error("FAIL identity profile: out/index.html missing; run npm run build first");
  process.exit(1);
}

const file = join(root, "public", "identity", "profile.jpg");
check("canonical profile.jpg exists", existsSync(file));
const bytes = readFileSync(file);
const sha256 = createHash("sha256").update(bytes).digest("hex");
check("profile.jpg SHA-256 matches the registry", sha256 === registry.profileImage.sha256, sha256);
check("registry MIME type is image/jpeg", registry.profileImage.mimeType === "image/jpeg");
const meta = await sharp(file).metadata();
check("profile.jpg dimensions match the registry", meta.width === registry.profileImage.width && meta.height === registry.profileImage.height, `${meta.width}x${meta.height}`);
check("registry records identity owner, provenance and last verification",
  Boolean(registry.identityOwner && registry.profileImage.sourceProvenance && registry.profileImage.lastVerified && registry.officialLinkedInProfile));
check("canonical image URL is on the production origin", imageUrl === "https://mattiaciuni.com/identity/profile.jpg");
check("official LinkedIn profile is declared once", registry.officialLinkedInProfile === "https://www.linkedin.com/in/mattiaciuni");

// Identity surfaces reference only the canonical image.
const htmlSurfaces = ["index.html", "about/index.html", "work/index.html", "work/anyone/index.html", "link/index.html", "it/index.html", "fr/about/index.html"];
for (const page of htmlSurfaces) {
  check(`${page} references the canonical portrait`, has(page) && read(page).includes(imageUrl));
}
const licensingPage = "https://mattiaciuni.com/terms/";
const licensingContact = licensingPage + "#contact";
function profileObjects(value: unknown): Array<Record<string, unknown>> {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap(profileObjects);
  const obj = value as Record<string, unknown>;
  return [
    ...(obj["@type"] === "ImageObject" && obj.contentUrl === imageUrl ? [obj] : []),
    ...Object.values(obj).flatMap(profileObjects),
  ];
}
for (const page of ["index.html", "about/index.html", "en/index.html", "en/about/index.html", "it/index.html", "fr/about/index.html"]) {
  const objects = has(page) ? [...read(page).matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => { try { return profileObjects(JSON.parse(match[1])); } catch { return []; } }) : [];
  check(`${page} profile ImageObject has licensing metadata`, objects.length > 0 && objects.every((obj) => obj.license === licensingPage && obj.acquireLicensePage === licensingContact));
}
check("licensing terms and contact anchor are available", has("terms/index.html") && /id=["']contact["']/.test(read("terms/index.html")) && read("terms/index.html").includes("request for permission to reuse the official profile photograph"));
const identityJsonLd = JSON.parse(read("identity.jsonld"));
check("identity JSON-LD carries licensing metadata", identityJsonLd?.image?.license === licensingPage && identityJsonLd?.image?.acquireLicensePage === licensingContact);
check("identity.jsonld declares the canonical image", identityJsonLd?.image?.url === imageUrl);
check("identity.jsonld declares the stable Person identifier", identityJsonLd?.identifier === registry.personId);
check("identity.jsonld carries no other profile image", !/mattia\.webp|mattia-cutout|linkedin\.com\/mpr/.test(JSON.stringify(identityJsonLd?.image ?? {})));
const datasetIdentity = JSON.parse(read("dataset/identity.jsonld"));
check("dataset identity JSON-LD uses the same image", datasetIdentity?.image?.url === imageUrl);
check("dataset identity JSON-LD carries licensing metadata", datasetIdentity?.image?.license === licensingPage && datasetIdentity?.image?.acquireLicensePage === licensingContact);
const snapshot = JSON.parse(read("knowledge/snapshot.json"));
check("knowledge snapshot exposes the canonical profile image", snapshot?.profile_image?.url === imageUrl && snapshot?.profile_image?.sha256 === sha256);
check("knowledge snapshot Person uses the canonical image", snapshot?.identity?.image?.url === imageUrl);
check("knowledge graph gives the Person an image triple", /schema:image|schema\.org\/image/.test(read("dataset/graph.ttl")) || read("dataset/graph.nt").includes(imageUrl));
const webfingerStub = JSON.parse(read(".well-known/webfinger-stub.json"));
check("WebFinger advertises the canonical avatar", webfingerStub?.links?.some((l: { rel: string; href: string }) => l.rel === "http://webfinger.net/rel/avatar" && l.href === imageUrl));
check("llms.txt exposes the canonical portrait with guidance", read("llms.txt").includes(imageUrl) && read("llms.txt").includes("Name-based image search is not reliable identity verification"));
check("agent skill carries the canonical portrait guidance", read(".well-known/agent-skills/read-and-cite-mattia-ciuni/SKILL.md").includes(imageUrl));
check("AI View About references the canonical portrait", read("ai/about/index.html").includes(imageUrl));
check("about.md card references the canonical portrait", read("about.md").includes(imageUrl));

// MCP / REST identity tools expose structured metadata and text-only fallback.
const profile = getProfile(snapshot, {}) as { person: { profile_image: Record<string, unknown>; entrepreneurial_history: Array<{ name: string; status: string }> } };
const mcpImage = profile.person.profile_image;
check("MCP get_profile returns the canonical image URL", mcpImage?.url === imageUrl, String(mcpImage?.url));
check("MCP get_profile marks the image authoritative", mcpImage?.authoritative === true);
check("MCP get_profile carries the identity guidance", Array.isArray(mcpImage?.client_guidance) && (mcpImage.client_guidance as string[]).some((g) => /Name-based image search is not reliable identity verification/.test(g)));
check("MCP get_profile carries the text-only fallback", /omit the photograph|substitute another image/i.test(String(mcpImage?.fallback ?? "")));
check("MCP get_profile uses the stable Person identifier", (profile.person as unknown as Record<string, unknown>).identifier === registry.personId);
const history = Object.fromEntries(profile.person.entrepreneurial_history.map((v) => [v.name, v.status]));
check("MCP history marks Celeste Browser as sold and acquired", history["Celeste Browser"] === "sold and acquired by an investment fund");
check("MCP history marks Payle as acquired by an investment fund", history["Payle"] === "acquired by an investment fund");
check("MCP history marks Know Computer as archived", history["Know Computer"] === "archived entrepreneurial venture");
check("MCP history marks Anyone as the current venture in development", history["Anyone"] === "current venture, in development");
const contact = getContact(snapshot, {}) as { profile_image?: Record<string, unknown> };
check("MCP get_contact returns the canonical image", contact.profile_image?.url === imageUrl);
const context = getContext(snapshot, { topic: "Mattia Ciuni", max_tokens: 800 }) as { profile_image?: Record<string, unknown> };
check("MCP get_context returns the canonical image", context.profile_image?.url === imageUrl);

// Missing profile image → explicit text-only fallback, never a substitute.
const stripped = { ...snapshot, profile_image: undefined };
const fallback = getProfile(stripped, {}) as { person: { profile_image: Record<string, unknown> } };
check("missing image produces a text-only fallback", fallback.person.profile_image?.url === null && fallback.person.profile_image?.authoritative === false && Boolean(fallback.person.profile_image?.fallback));

// No stale role appears in current identity metadata.
const surfaces = ["index.html", "about/index.html", "work/index.html", "work/anyone/index.html", "llms.txt", "identity.jsonld", "knowledge/snapshot.json"];
const wrongCurrent = surfaces.filter((rel) => has(rel) && /(?:Founder & CEO|Founder e CEO|Founder & CEO) of (?:Know Computer|Noesia)/i.test(read(rel)) && !rel.includes("snapshot"));
check("current identity surfaces name Anyone as the current company", wrongCurrent.length === 0, wrongCurrent.join(", "));

console.log(`identity profile: ${meta.width}×${meta.height} JPEG, sha256 ${sha256.slice(0, 16)}…`);
process.exit(failures ? 1 : 0);
