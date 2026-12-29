import { pipeline } from "@xenova/transformers";
import fs from "fs";

const MODEL = "Xenova/all-MiniLM-L6-v2";

async function main() {
  const indexPath = "out/rag/index.json";
  if (!fs.existsSync(indexPath)) {
    console.log("No index found, skipping embeddings.");
    return;
  }
  const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const entries = index.entries || [];
  console.log("Generating embeddings for", entries.length, "entries...");

  let extractor;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      extractor = await pipeline("feature-extraction", MODEL);
      break;
    } catch (error) {
      // Only a confirmed upstream rate limit may degrade the optional semantic
      // index. All other errors still fail the build.
      if (!/\b429\b/.test(String(error))) throw error;
      if (attempt < 2) {
        const delay = 10000 * (attempt + 1);
        console.warn("Embedding model rate-limited (HTTP 429); retrying in " + delay + "ms.");
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      // Never ship vectors copied from an older corpus. The client already
      // supports BM25 without semantic vectors; report this degraded artifact.
      const fallback = JSON.stringify({ model: MODEL, dim: 384, embeddings: [], degraded: true, reason: "upstream_rate_limit" });
      fs.writeFileSync("out/rag/embeddings.json", fallback);
      console.warn("DEGRADED: upstream HTTP 429 persisted; deploying lexical BM25 retrieval without semantic embeddings.");
      return;
    }
  }
  const embeddings = [];
  for (let i = 0; i < entries.length; i++) {
    const text = entries[i].title + ". " + entries[i].description + ". " + entries[i].content.slice(0, 500);
    const output = await extractor(text, { pooling: "mean", normalize: true });
    embeddings.push(Array.from(output.data));
    if (i % 50 === 0) console.log("  " + i + "/" + entries.length);
  }

  const outPath = "out/rag/embeddings.json";
  fs.writeFileSync(outPath, JSON.stringify({ model: MODEL, dim: embeddings[0] ? embeddings[0].length : 384, embeddings: embeddings }));
  console.log("Wrote", outPath, "with", embeddings.length, "embeddings");

  const publicPath = "public/rag/embeddings.json";
  if (fs.existsSync("public/rag")) {
    fs.writeFileSync(publicPath, JSON.stringify({ model: MODEL, dim: embeddings[0] ? embeddings[0].length : 384, embeddings: embeddings }));
  }
}

main().catch(function(e) { console.error(e); process.exit(1); });