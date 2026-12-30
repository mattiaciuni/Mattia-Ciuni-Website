/**
 * Strip Node-only eval probes from the static client bundle.
 *
 * @xenova/transformers bundles protobufjs, whose Node helper `inquire` calls
 * eval() and whose global shim uses `new Function("return this")`. Neither is
 * useful in the browser, and both trigger the site's CSP (which intentionally
 * forbids unsafe-eval). Replacing them keeps the local model working while
 * preserving the strict script-src policy.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(process.cwd(), "out", "_next", "static", "chunks");
let changed = 0;

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(file);
      continue;
    }
    if (!entry.name.endsWith(".js")) continue;
    let source = readFileSync(file, "utf8");
    const before = source;
    source = source.replace(
      /try\{var mod=eval\("quire"\.replace\(\/\^\/,"re"\)\)\(moduleName\);if\(mod&&\(mod\.length\|\|Object\.keys\(mod\)\.length\)\)return mod\}catch\(t\)\{\}return null/g,
      "return null",
    );
    source = source.replace(/new Function\("return this"\)\(\)/g, "globalThis");
    if (source !== before) {
      writeFileSync(file, source, "utf8");
      changed += 1;
    }
  }
}

try {
  walk(root);
  console.log(`csp-eval: sanitized ${changed} client chunk(s)`);
} catch (error) {
  if (String(error).includes("ENOENT")) {
    console.log("csp-eval: out/_next/static/chunks missing; skipped");
  } else {
    throw error;
  }
}
