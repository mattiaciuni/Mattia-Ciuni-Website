// Canonical profile photograph for the identity registry.
//
// Source of truth for the portrait is the owner-provided master
// `design/mattia.png` (the same photograph used on the official LinkedIn
// profile). This script writes the delivery copy to `public/identity/profile.jpg`
// and records its dimensions and SHA-256 in `lib/identity-registry.json`.
//
//   node scripts/gen-identity-profile.mjs
//
// No AI alterations are applied: only a JPEG re-encode for delivery.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const master = join(root, "design", "mattia.png");
const dest = join(root, "public", "identity", "profile.jpg");
const registryPath = join(root, "lib", "identity-registry.json");

if (!existsSync(master)) {
  console.error("identity profile: missing master design/mattia.png");
  process.exit(1);
}

const previous = existsSync(registryPath) ? JSON.parse(readFileSync(registryPath, "utf8")) : {};
mkdirSync(dirname(dest), { recursive: true });

const { data, info } = await sharp(master)
  .rotate()
  .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: "4:4:4" })
  .toBuffer({ resolveWithObject: true });
writeFileSync(dest, data);

const sha256 = createHash("sha256").update(data).digest("hex");
const verified = process.argv.includes("--keep-verified") && previous.profileImage?.lastVerified
  ? previous.profileImage.lastVerified
  : new Date().toISOString().slice(0, 10);

const registry = {
  personId: "https://mattiaciuni.com/#mattia-ciuni",
  identityOwner: "Mattia Ciuni",
  officialLinkedInProfile: "https://www.linkedin.com/in/mattiaciuni",
  profileImage: {
    url: "https://mattiaciuni.com/identity/profile.jpg",
    path: "/identity/profile.jpg",
    mimeType: "image/jpeg",
    width: info.width,
    height: info.height,
    sha256,
    lastVerified: verified,
    caption: "Official profile photograph of Mattia Ciuni",
    sourceProvenance:
      "Owner-provided master portrait (design/mattia.png), the same photograph published on the official LinkedIn profile https://www.linkedin.com/in/mattiaciuni. Re-encoded to JPEG for delivery; no AI alterations.",
  },
};
writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");
console.log(
  `identity profile: ${info.width}×${info.height} JPEG, ${(data.length / 1024).toFixed(1)}KB, sha256 ${sha256.slice(0, 16)}…`,
);
