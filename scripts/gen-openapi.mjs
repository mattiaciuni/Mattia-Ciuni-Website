// OpenAPI 3.1 contract for the public read-only REST API.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");
const PUB = join(ROOT, "public");
if (!existsSync(OUT)) process.exit(0);

let snapshotVersion = "unknown";
try {
  const manifest = JSON.parse(readFileSync(join(OUT, "knowledge/manifest.json"), "utf8"));
  snapshotVersion = manifest.snapshot_version;
} catch {
  /* openapi can still describe the contract */
}

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = { "application/json": { schema: ref("Envelope") } };
const errorResponse = { description: "Error envelope", content: json };

const queryParams = [
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
  { name: "cursor", in: "query", schema: { type: "string" } },
  { name: "language", in: "query", schema: { type: "string", enum: ["en", "it", "fr", "es", "de"] } },
  { name: "max_tokens", in: "query", schema: { type: "integer", minimum: 100, maximum: 8000 } },
];
const byName = Object.fromEntries(queryParams.map((p) => [p.name, p]));

const paths = {
  "/api/v1/health": {
    get: {
      operationId: "health",
      summary: "Service status and snapshot version",
      responses: { "200": { description: "Health", content: json } },
    },
  },
  "/api/v1/profile": {
    get: {
      operationId: "getProfile",
      summary: "Verified professional profile",
      parameters: [byName.max_tokens],
      responses: { "200": { description: "Profile", content: json }, "400": errorResponse },
    },
  },
  "/api/v1/company": {
    get: {
      operationId: "getCompany",
      summary: "Verified public company information",
      parameters: [byName.max_tokens],
      responses: { "200": { description: "Company", content: json } },
    },
  },
  "/api/v1/search": {
    get: {
      operationId: "search",
      summary: "Search public knowledge",
      parameters: [
        { name: "q", in: "query", required: true, schema: { type: "string", maxLength: 240 } },
        { name: "type", in: "query", schema: { type: "string", enum: ["article", "note", "feedback", "page", "profile", "company", "archive", "index"] } },
        byName.limit,
        byName.cursor,
        byName.language,
        byName.max_tokens,
      ],
      responses: { "200": { description: "Search results", content: json }, "400": errorResponse },
    },
  },
  "/api/v1/articles": {
    get: {
      operationId: "listArticles",
      summary: "List published articles",
      parameters: [byName.limit, byName.cursor, byName.language, { name: "q", in: "query", schema: { type: "string" } }],
      responses: { "200": { description: "Articles", content: json } },
    },
  },
  "/api/v1/articles/{id}": {
    get: {
      operationId: "getArticle",
      summary: "Retrieve one article",
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, byName.max_tokens],
      responses: { "200": { description: "Article", content: json }, "404": errorResponse },
    },
  },
  "/api/v1/notes": {
    get: {
      operationId: "listNotes",
      summary: "List published notes",
      parameters: [byName.limit, byName.cursor, byName.language],
      responses: { "200": { description: "Notes", content: json } },
    },
  },
  "/api/v1/research": {
    get: {
      operationId: "getResearch",
      summary: "Published research, essays and notes",
      parameters: [{ name: "q", in: "query", schema: { type: "string" } }, byName.limit, byName.language, byName.max_tokens],
      responses: { "200": { description: "Research", content: json } },
    },
  },
  "/api/v1/perspectives": {
    get: {
      operationId: "getPerspective",
      summary: "Documented statements on a topic",
      parameters: [{ name: "topic", in: "query", required: true, schema: { type: "string", maxLength: 240 } }, byName.limit, byName.language],
      responses: { "200": { description: "Perspectives", content: json }, "400": errorResponse },
    },
  },
  "/api/v1/entities": {
    get: {
      operationId: "listEntities",
      summary: "List knowledge graph entities",
      parameters: [{ name: "type", in: "query", schema: { type: "string" } }, byName.limit, byName.cursor],
      responses: { "200": { description: "Entities", content: json } },
    },
  },
  "/api/v1/entities/{id}": {
    get: {
      operationId: "getEntity",
      summary: "Retrieve one entity and its relationships",
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      responses: { "200": { description: "Entity", content: json }, "404": errorResponse },
    },
  },
  "/api/v1/relationships": {
    get: {
      operationId: "listRelationships",
      summary: "List documented relationships",
      parameters: [{ name: "entity", in: "query", schema: { type: "string" } }, { name: "predicate", in: "query", schema: { type: "string" } }, byName.limit, byName.cursor],
      responses: { "200": { description: "Relationships", content: json } },
    },
  },
  "/api/v1/explore": {
    get: {
      operationId: "explore",
      summary: "Bounded knowledge graph traversal",
      parameters: [{ name: "entity", in: "query", schema: { type: "string" } }, { name: "topic", in: "query", schema: { type: "string" } }, { name: "depth", in: "query", schema: { type: "integer", minimum: 1, maximum: 3 } }, { name: "relation", in: "query", schema: { type: "string" } }, byName.limit],
      responses: { "200": { description: "Subgraph", content: json } },
    },
  },
  "/api/v1/timeline": {
    get: {
      operationId: "getTimeline",
      summary: "Chronological published developments",
      parameters: [{ name: "topic", in: "query", schema: { type: "string" } }, byName.limit, byName.cursor],
      responses: { "200": { description: "Timeline", content: json } },
    },
  },
  "/api/v1/context": {
    get: {
      operationId: "getContext",
      summary: "Deterministic context package within a token budget",
      parameters: [{ name: "topic", in: "query", required: true, schema: { type: "string" } }, byName.language, byName.max_tokens],
      responses: { "200": { description: "Context package", content: json }, "400": errorResponse },
    },
  },
  "/api/v1/updates": {
    get: {
      operationId: "getUpdates",
      summary: "Published, modified and removed knowledge",
      parameters: [{ name: "since", in: "query", schema: { type: "string", format: "date-time" } }, byName.limit, byName.cursor],
      responses: { "200": { description: "Updates", content: json } },
    },
  },
  "/api/v1/manifest": {
    get: {
      operationId: "getManifest",
      summary: "Knowledge snapshot manifest",
      responses: { "200": { description: "Manifest", content: json } },
    },
  },
  "/api/v1/datasets": {
    get: {
      operationId: "getDatasets",
      summary: "Public dataset manifest",
      responses: { "200": { description: "Dataset manifest", content: json } },
    },
  },
  "/api/v1/graph": {
    get: {
      operationId: "getGraph",
      summary: "Knowledge graph metadata and formats",
      responses: { "200": { description: "Graph metadata", content: json } },
    },
  },
};

const spec = {
  openapi: "3.1.0",
  info: {
    title: "Mattia Ciuni — Public Knowledge API",
    version: `1.0.0+${String(snapshotVersion).replace(/^k-/, "")}`,
    description: "Read-only, anonymous public knowledge API built from a versioned snapshot. Public retrieval with attribution; redistribution and training rights are not granted.",
    license: { name: "Public read-only retrieval with attribution; redistribution and training not granted" },
    contact: { name: "Mattia Ciuni", url: "https://mattiaciuni.com/" },
  },
  servers: [{ url: "https://mattiaciuni.com", description: "Production" }],
  externalDocs: { url: "https://mattiaciuni.com/intelligence/", description: "Public knowledge infrastructure documentation" },
  paths,
  components: {
    schemas: {
      Envelope: {
        type: "object",
        additionalProperties: true,
        description: "Endpoint-specific JSON object. List endpoints include items, total and next_cursor; errors use { error: { code, message } }.",
      },
    },
  },
};

const body = JSON.stringify(spec, null, 2) + "\n";
for (const dir of [OUT, PUB]) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "openapi.json"), body, "utf8");
}
console.log("openapi: written out/openapi.json + public/openapi.json");
