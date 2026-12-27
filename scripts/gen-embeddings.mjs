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

  const extractor = await pipeline("feature-extraction", MODEL);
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