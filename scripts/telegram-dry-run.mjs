// La prova a vuoto della notifica Telegram.
//
// Perche' esiste: un canale privato che sbaglia non si accorge nessuno finche'
// non e' il giorno in cui serve. Questo script stampa **esattamente** il
// messaggio che partirebbe per i prossimi pezzi in coda — stesso oggetto, stessa
// funzione che lo costruisce, `buildReleaseMessage` di `functions/api/telegram.ts`
// — e non invia niente: nessuna credenziale, nessuna rete, nessun token.
//
// E' anche il posto dove si dimostra che la Function si comporta come promette
// quando la configurazione manca: la sezione finale la chiama per davvero, con
// un `fetch` finto e un KV in memoria, e controlla che senza token non esca
// niente, che un secondo invio della stessa uscita non riparta, e che il
// payload sia quello stampato qui sopra. Senza credenziali questa e' l'unica
// prova possibile, ed e' una prova vera: la Function e' quella di produzione,
// non una copia.
//
//   node scripts/telegram-dry-run.mjs
//   node scripts/telegram-dry-run.mjs --at 2026-03-29T07:30:00Z --limit 2
//   node scripts/telegram-dry-run.mjs --no-selftest
//
// Nota: gli import .ts richiedono Node 22.18+ (o 24) senza flag. Su versioni
// precedenti: `node --experimental-strip-types scripts/telegram-dry-run.mjs`.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const schedule = await import(new URL("../lib/publication-schedule.ts", import.meta.url).href);
const telegram = await import(new URL("../functions/api/telegram.ts", import.meta.url).href);

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Gli stessi registri che esportano pagine (vedi `lib/publication.ts`). */
const REGISTRIES = ["lib/posts.ts", "lib/notes.ts", "lib/feedback.ts"];

function parseArgs(argv) {
  const args = { at: null, limit: 4, selftest: true };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    if (value === "--at") args.at = argv[++i] ?? null;
    else if (value === "--limit") args.limit = Number(argv[++i] ?? 4) || 4;
    else if (value === "--no-selftest") args.selftest = false;
  }
  return args;
}

/**
 * I pezzi come li legge il sito, ma dal testo.
 *
 * Stessa finestra di `scripts/is-anything-due-today.mjs`: da uno `slug` alla
 * prossima voce. Un pezzo e' `slug` + `title` + `description` + `category` +
 * `date`, e i blocchi del corpo non servono a una notifica.
 */
function scanPieces() {
  const pieces = [];
  for (const file of REGISTRIES) {
    const source = readFileSync(join(root, file), "utf8");
    const starts = [...source.matchAll(/slug:\s*"([^"]+)"/g)];
    for (let i = 0; i < starts.length; i += 1) {
      const from = starts[i].index;
      const to = i + 1 < starts.length ? starts[i + 1].index : source.length;
      const chunk = source.slice(from, to);
      const field = (name) => {
        const match = chunk.match(new RegExp(`${name}:\\s*\\n?\\s*"((?:[^"\\\\]|\\\\.)*)"`));
        return match ? match[1].replace(/\\"/g, '"') : "";
      };
      const slug = starts[i][1];
      const date = field("date");
      // Il registro decide anche la rotta: un pensiero esce sotto `/thoughts/`,
      // una nota sotto `/notes/`, uno scambio pubblico sotto `/feedback/`. Il
      // link in un messaggio e' un'affermazione sul posto dove la pagina esiste:
      // sbagliarlo qui vorrebbe dire mandare Mattia su un 404.
      const kind = file === "lib/notes.ts" ? "notes" : file === "lib/feedback.ts" ? "feedback" : "thoughts";
      pieces.push({
        file: file.replace("lib/", "").replace(".ts", ""),
        kind,
        slug,
        date,
        title: field("title"),
        summary: field("description"),
        category: field("category") || (kind === "thoughts" ? "Thoughts" : kind === "notes" ? "Notes" : "Feedback"),
      });
    }
  }
  return pieces;
}

/**
 * La coda con gli istanti: corsia = posizione fra i pezzi con la stessa data.
 * E' la stessa regola di `scripts/is-anything-due-today.mjs` e di
 * `lib/publication-schedule.ts`: le tre copie sono confrontate dal test.
 */
function scheduleQueue(pieces) {
  const byDay = new Map();
  for (const piece of pieces) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(piece.date)) continue;
    if (!byDay.has(piece.date)) byDay.set(piece.date, []);
    byDay.get(piece.date).push(piece);
  }
  const queue = [];
  for (const [date, dayPieces] of byDay) {
    dayPieces.slice(0, schedule.MAX_RELEASES_PER_DAY).forEach((piece, index) => {
      const release = schedule.scheduledRelease(date, index + 1);
      if (!release) return;
      queue.push({
        ...piece,
        lane: release.lane,
        label: release.label,
        editorialLane: release.editorialLane,
        instant: release.instant,
        path: `/${piece.kind}/${piece.slug}/`,
      });
    });
  }
  return queue.sort((a, b) => a.instant.getTime() - b.instant.getTime());
}

const args = parseArgs(process.argv.slice(2));
const at = args.at ? new Date(args.at) : new Date();
if (Number.isNaN(at.getTime())) {
  console.error(`telegram-dry-run: --at ${args.at} non e' un istante ISO leggibile`);
  process.exit(1);
}

const queue = scheduleQueue(scanPieces());
const upcoming = queue.filter((piece) => piece.instant.getTime() >= at.getTime()).slice(0, args.limit);
const passed = queue.filter((piece) => piece.instant.getTime() < at.getTime()).length;

console.log("=== telegram dry run: nessun messaggio viene inviato ===");
console.log(`now: ${at.toISOString()} (${schedule.romeDayOf(at)} ${"Europe/Rome"})`);
console.log(`queue: ${queue.length} scheduled releases, ${passed} already past, ${upcoming.length} shown below`);
console.log("credentials: TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID / TELEGRAM_WEBHOOK_SECRET read from env at runtime, never printed");
console.log("");

for (const piece of upcoming) {
  console.log(`--- ${piece.date} ${piece.label} Europe/Rome (${piece.instant.toISOString()}) lane ${piece.lane} ${piece.editorialLane}`);
  console.log(`POST https://mattiaciuni.com/api/telegram`);
  console.log("Content-Type: application/json");
  console.log("X-Telegram-Secret: <TELEGRAM_WEBHOOK_SECRET>");
  console.log(
    JSON.stringify(
      {
        release: {
          date: piece.date,
          slug: piece.slug,
          title: piece.title,
          summary: piece.summary,
          category: piece.category,
          path: piece.path,
          publishedAt: piece.instant.toISOString(),
          lane: piece.lane,
          linkedin: "pending",
          linkedinUrl: "",
        },
      },
      null,
      2,
    ),
  );
  console.log("");
  console.log("response would be: {\"ok\":true,\"key\":\"tg:release:" + piece.date + ":" + piece.slug + "\",\"sent\":true}");
  console.log("telegram sendMessage payload:");
  console.log(
    JSON.stringify(
      telegram.buildReleaseMessage(
        {
          date: piece.date,
          slug: piece.slug,
          title: piece.title,
          summary: piece.summary,
          category: piece.category,
          path: piece.path,
          publishedAt: piece.instant.toISOString(),
          lane: piece.lane,
          linkedin: "pending",
          linkedinUrl: "",
        },
        "<TELEGRAM_CHAT_ID>",
      ),
      null,
      2,
    ),
  );
  console.log("");
}

if (upcoming.length === 0) console.log("nothing scheduled from now on in the registers\n");

// La fotografia che i comandi /today, /queue, /stats e /next leggono dalla
// chiave `tg:queue`. La Function non legge i registri (un Worker non ha un
// filesystem), quindi questa e' la coda che quei comandi conoscono.
const snapshot = {
  generatedAt: new Date().toISOString(),
  pieces: queue.map((piece) => ({
    date: piece.date,
    slug: piece.slug,
    title: piece.title,
    category: piece.category,
    path: piece.path,
    lane: piece.lane,
    label: piece.label,
  })),
};
console.log("=== KV key tg:queue (the snapshot the commands read) ===");
console.log(JSON.stringify(snapshot));

if (!args.selftest) process.exit(0);

// --- la Function, chiamata per davvero ma senza rete -------------------------
console.log("");
console.log("=== selftest: functions/api/telegram.ts with a fake fetch and a KV in memory ===");

const calls = [];
globalThis.fetch = async (url, init) => {
  calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
  return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

function memoryKv() {
  const map = new Map();
  return {
    map,
    async get(key) {
      return map.has(key) ? map.get(key) : null;
    },
    async put(key, value) {
      map.set(key, value);
    },
    async delete(key) {
      map.delete(key);
    },
  };
}

let failures = 0;
function check(name, condition, detail = "") {
  console.log((condition ? "PASS" : "FAIL") + " " + name + (condition || !detail ? "" : ` -> ${detail}`));
  if (!condition) failures += 1;
}

const ORIGIN = "https://mattiaciuni.com";
const sample = upcoming[0] ?? null;
const releaseBody = sample
  ? {
      release: {
        date: sample.date,
        slug: sample.slug,
        title: sample.title,
        summary: sample.summary,
        category: sample.category,
        path: sample.path,
        publishedAt: sample.instant.toISOString(),
        lane: sample.lane,
        linkedin: "pending",
      },
    }
  : null;

function postRequest(body, headers = {}) {
  return new Request(`${ORIGIN}/api/telegram`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

// 1. senza configurazione: errore chiaro, nessuna scrittura, nessun invio.
{
  const kv = memoryKv();
  const response = await telegram.onRequestPost({
    request: postRequest(releaseBody ?? {}, { "X-Telegram-Secret": "whatever" }),
    env: { RATE_LIMIT: kv },
  });
  const body = await response.json();
  check("senza token e chat la Function rifiuta con un JSON che dice cosa manca",
    response.status === 503 && body.code === "not_configured" && Array.isArray(body.missing) && body.missing.length === 3,
    JSON.stringify(body));
  check("senza configurazione non scrive nel KV e non chiama Telegram", kv.map.size === 0 && calls.length === 0);
}

// 2. con la configurazione ma senza store: nessun invio (l'idempotenza non si
//    puo' promettere, quindi non si manda).
{
  const before = calls.length;
  const response = await telegram.onRequestPost({
    request: postRequest(releaseBody ?? {}, { "X-Telegram-Secret": "s3cret" }),
    env: { TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "12345", TELEGRAM_WEBHOOK_SECRET: "s3cret" },
  });
  const body = await response.json();
  check("senza KV la Function non invia e lo dice", response.status === 503 && body.code === "no_kv" && calls.length === before, JSON.stringify(body));
}

// 3. segreto sbagliato: 403, niente invio.
{
  const before = calls.length;
  const kv = memoryKv();
  const response = await telegram.onRequestPost({
    request: postRequest(releaseBody ?? {}, { "X-Telegram-Secret": "sbagliato" }),
    env: { TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "12345", TELEGRAM_WEBHOOK_SECRET: "s3cret", RATE_LIMIT: kv },
  });
  check("con il segreto sbagliato non parte niente", response.status === 403 && calls.length === before && kv.map.size === 0);
}

// 4. chat non allowlisted: 200 e nessun invio.
{
  const before = calls.length;
  const kv = memoryKv();
  const response = await telegram.onRequestPost({
    request: postRequest({ message: { chat: { id: 999 }, text: "/status" } }, { "X-Telegram-Bot-Api-Secret-Token": "s3cret" }),
    env: { TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "12345", TELEGRAM_WEBHOOK_SECRET: "s3cret", RATE_LIMIT: kv },
  });
  check("una chat fuori allowlist non ottiene risposta e non fa partire nulla", response.status === 200 && calls.length === before);
}

// 5. la notifica vera: stesso payload stampato sopra, e una volta sola.
if (releaseBody) {
  const kv = memoryKv();
  const env = { TELEGRAM_BOT_TOKEN: "test-token", TELEGRAM_CHAT_ID: "12345", TELEGRAM_WEBHOOK_SECRET: "s3cret", RATE_LIMIT: kv };
  const before = calls.length;
  const first = await telegram.onRequestPost({
    request: postRequest(releaseBody, { "X-Telegram-Secret": "s3cret" }),
    env,
  });
  const firstBody = await first.json();
  check("la prima notifica parte e scrive la chiave di idempotenza",
    first.status === 200 && firstBody.sent === true && kv.map.has(`tg:release:${releaseBody.release.date}:${releaseBody.release.slug}`),
    JSON.stringify(firstBody));
  check("il messaggio inviato e' quello costruito da buildReleaseMessage",
    JSON.stringify(calls[before].body) ===
      JSON.stringify(telegram.buildReleaseMessage(releaseBody.release, "12345")),
    JSON.stringify(calls[before].body));
  check("l'URL chiamato e' api.telegram.org con il token, non un altro host",
    /^https:\/\/api\.telegram\.org\/bot.+\.\.\.|^https:\/\/api\.telegram\.org\/bot/.test(calls[before].url) &&
      calls[before].url.endsWith("/sendMessage"),
    calls[before].url.replace(/bot[^/]+\//, "bot<token>/"));

  const second = await telegram.onRequestPost({ request: postRequest(releaseBody, { "X-Telegram-Secret": "s3cret" }), env });
  const secondBody = await second.json();
  check("la seconda volta la stessa uscita non viene rinotificata",
    second.status === 200 && secondBody.code === "already_sent" && calls.length === before + 1,
    JSON.stringify(secondBody));

  // 6. /pause ferma la coda e /resume la riapre.
  await telegram.onRequestPost({
    request: postRequest({ message: { chat: { id: 12345 }, text: "/pause" } }, { "X-Telegram-Bot-Api-Secret-Token": "s3cret" }),
    env,
  });
  const paused = await telegram.onRequestPost({
    request: postRequest({ release: { ...releaseBody.release, slug: "another-piece", path: "/thoughts/another-piece/" } }, { "X-Telegram-Secret": "s3cret" }),
    env,
  });
  const pausedBody = await paused.json();
  check("/pause ferma la notifica senza consumare la chiave", pausedBody.code === "paused", JSON.stringify(pausedBody));
  await telegram.onRequestPost({
    request: postRequest({ message: { chat: { id: 12345 }, text: "/resume" } }, { "X-Telegram-Bot-Api-Secret-Token": "s3cret" }),
    env,
  });
  const resumed = await telegram.onRequestPost({
    request: postRequest({ release: { ...releaseBody.release, slug: "another-piece", path: "/thoughts/another-piece/" } }, { "X-Telegram-Secret": "s3cret" }),
    env,
  });
  const resumedBody = await resumed.json();
  check("/resume riapre e la stessa uscita puo' partire", resumedBody.sent === true, JSON.stringify(resumedBody));

  // 7. un percorso che non e' un pezzo viene rifiutato.
  const bad = await telegram.onRequestPost({
    request: postRequest({ release: { ...releaseBody.release, path: "https://example.com/x" } }, { "X-Telegram-Secret": "s3cret" }),
    env,
  });
  check("un link che non e' un pezzo del sito viene rifiutato", bad.status === 400, String(bad.status));
}

console.log(failures === 0 ? "SELFTEST: ALL PASS" : `SELFTEST: ${failures} FAIL`);
process.exit(failures === 0 ? 0 : 1);
