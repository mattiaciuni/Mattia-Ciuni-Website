// @ts-expect-error Pages bundles extensionless function imports; Node's offline loader needs `.ts`.
import { supabaseKv } from "../lib/supabase-kv.ts";

/**
 * POST /api/telegram: la notifica privata di un'uscita, e i comandi che la
 * governano.
 *
 * Perché esiste. Il sito si pubblica da solo: una build esporta tutto quello che
 * ha la data di oggi, e nessuno se ne accorge finché qualcuno non apre la
 * pagina. Questa Function è il pezzo che lo dice a Mattia — un messaggio su
 * Telegram per ogni pezzo uscito, con il titolo, la riga di riepilogo, il link
 * canonico e lo stato LinkedIn — e nello stesso tempo il posto da cui si mette
 * in pausa la coda senza toccare il repository.
 *
 * Un canale privato, non un servizio. È il fondatore che riceve un messaggio su
 * una chat allowlisted: nessun utente del sito entra qui, nessun dato di
 * visitatore passa di qui, e chi non è nella allowlist non ottiene nemmeno una
 * risposta oltre a un 200 vuoto (Telegram ritenterebbe su un codice diverso, e
 * ritentare non serve a niente a chi non deve parlare con noi).
 *
 * Le tre regole che non si negoziano:
 *
 *   1. **Niente segreti nel codice.** Il token del bot e la chat id stanno in
 *      `.dev.vars` in locale e fra le variabili del progetto su Cloudflare
 *      (vedi `.dev.vars.example`). Se una delle due manca, questa Function
 *      risponde con un JSON che dice quale manca e **non scrive e non invia
 *      nulla**: un messaggio che parte senza allowlist sarebbe un messaggio che
 *      parte verso chiunque.
 *   2. **Una uscita si notifica una volta sola.** La chiave di idempotenza è
 *      `tg:release:<data>:<slug>` e sta nel KV che il sito usa già
 *      (`supabase-kv`, la stessa tabella del rate limit e delle corse). Se la
 *      chiave c'è, la Function non chiama Telegram: un retry di chi invia, o
 *      una seconda build dello stesso giorno, non producono due messaggi. Se il
 *      KV non è configurato la Function **rifiuta** di inviare, perché senza lo
 *      store non può promettere che il messaggio sia il primo.
 *   3. **La notifica non pubblica niente.** Il pezzo è già uscito quando questo
 *      endpoint viene chiamato: la pubblicazione è del build, l'ora è del cron
 *      (`.github/workflows/publish-scheduled.yml`), e qui c'è solo il messaggio
 *      che lo annuncia. Nessun contenuto viene pubblicato, modificato o
 *      riprogrammato da questa Function.
 *
 * Il mittente è l'unico ammesso: `jobs/telegram-notify` (o un `curl` a mano)
 * deve mandare l'intestazione con il segreto condiviso. Telegram, quando il
 * webhook è registrato con `secret_token`, manda lo stesso valore
 * nell'intestazione `X-Telegram-Bot-Api-Secret-Token`: sono accettate tutte e
 * due, con lo stesso segreto in `TELEGRAM_WEBHOOK_SECRET`, così un solo valore
 * è sbagliato o giusto in un posto solo.
 */

/** L'origine pubblica. Scritta qui e non importata da `lib/site-origin.ts`
 *  per la stessa ragione per cui la scrive `functions/_middleware.ts`: quel
 *  modulo valida `NEXT_PUBLIC_SITE_URL` al caricamento e una Function non deve
 *  poter fallire l'intero endpoint per una variabile del build. È l'unica
 *  origine che un link in un messaggio può avere. */
const SITE_ORIGIN = "https://mattiaciuni.com";

/** Il fuso della coda editoriale: le quattro uscite sono ore di Roma. */
const RELEASE_TIME_ZONE = "Europe/Rome";

/** Le cartelle da cui un pezzo può arrivare. Il percorso viene validato contro
 *  questa forma e nient'altro: un link in un messaggio non può puntare fuori
 *  dal sito, e una `path` che non è un pezzo viene rifiutata invece di essere
 *  inventata. Le tre cartelle sono le tre rotte che il sito esporta davvero
 *  (`app/thoughts/`, `app/notes/`, `app/feedback/`): ognuna ha la sua pagina
 *  statica, quindi ognuna ha il diritto di finire in un messaggio. */
const ARTICLE_PATH = /^\/(thoughts|notes|feedback)\/[a-z0-9-]{1,80}\/$/;

/** Gli stati che la notifica sa raccontare. Fuori da questa lista il campo viene
 *  letto come "pending": uno stato LinkedIn che non sappiamo leggere non deve
 *  diventare un'affermazione. */
const LINKEDIN_STATES = new Set(["posted", "pending", "skipped"]);

const KV_STATE = "tg:state";
const KV_LAST = "tg:last";
const KV_QUEUE = "tg:queue";
const RELEASE_KEY_PREFIX = "tg:release:";

const MAX_BODY_BYTES = 16384;
const MAX_TITLE = 200;
const MAX_SUMMARY = 300;
const MAX_QUEUE_LINES = 10;

interface KvStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete?(key: string): Promise<void>;
}

interface Env {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  RATE_LIMIT?: KvStore;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

/** Il pezzo che è appena uscito. Arriva come corpo della richiesta. */
export interface ReleasePayload {
  date: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  /** Il percorso canonico sul sito, `/thoughts/<slug>/`. */
  path: string;
  /** L'ora del slot, ISO: è il momento che il messaggio dichiara. */
  publishedAt: string;
  /** 1-4, la corsia della giornata (09:00, 12:00, 15:00, 18:00). */
  lane?: number;
  /** `posted` | `pending` | `skipped`. */
  linkedin?: string;
  /** L'indirizzo del post LinkedIn, quando esiste. */
  linkedinUrl?: string;
}

/** Le tre variabili che fanno esistere il canale, lette una volta sola.
 *
 * Stanno insieme qui perché leggerle in tre punti diversi è il modo in cui un
 * controllo di presenza finisce per essere fatto su una variabile e l'invio su
 * un'altra. `has*` dice se c'è, senza mai far uscire il valore: nemmeno nei log.
 */
function readSettings(env: Env) {
  const botToken = (env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (env.TELEGRAM_CHAT_ID || "").trim();
  const sharedSecret = (env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  return {
    botToken,
    chatId,
    sharedSecret,
    hasToken: botToken !== "",
    hasChat: chatId !== "",
    hasSecret: sharedSecret !== "",
  };
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

/**
 * Confronto a tempo costante.
 *
 * Un `===` fra due stringhe esce al primo carattere diverso, e il tempo che ci
 * mette è un'informazione: qui si confrontano gli hash, che hanno la stessa
 * lunghezza, quindi il ciclo fa sempre lo stesso numero di passi.
 */
async function secretMatches(provided: string | null, expected: string): Promise<boolean> {
  if (!provided) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** La data e l'ora come le legge una persona: `2026-03-29 18:00 Europe/Rome`. */
function localStamp(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return iso;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: RELEASE_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant);
  const got: Record<string, string> = {};
  for (const part of parts) if (part.type !== "literal") got[part.type] = part.value;
  return `${got.year}-${got.month}-${got.day} ${got.hour}:${got.minute} ${RELEASE_TIME_ZONE}`;
}

/** La chiave di idempotenza di un'uscita. Una uscita è la coppia data + slug:
 *  è l'indirizzo del pezzo, quindi non cambia se il resto del messaggio cambia. */
export function releaseKey(release: Pick<ReleasePayload, "date" | "slug">): string {
  return `${RELEASE_KEY_PREFIX}${release.date}:${release.slug}`;
}

/**
 * Il messaggio che parte verso il bot.
 *
 * Funzione pura, esportata perché `scripts/telegram-dry-run.mjs` deve poter
 * mostrare **esattamente** questo oggetto senza che nessuno lo riscriva a mano:
 * un dry run che compone un payload suo non dimostra niente sul payload vero.
 *
 * I bottoni sono due righe: la prima apre l'articolo, la seconda mette in pausa
 * o riprende la coda. Non c'è un bottone che pubblica qualcosa, perché non c'è
 * niente da pubblicare: il pezzo è già uscito.
 */
export function buildReleaseMessage(release: ReleasePayload, chatId: string) {
  const linkedin = release.linkedin && LINKEDIN_STATES.has(release.linkedin) ? release.linkedin : "pending";
  const url = `${SITE_ORIGIN}${release.path}`;
  const lines = [
    `<b>${escapeHtml(release.title)}</b>`,
    escapeHtml(release.summary),
    "",
    `Category: ${escapeHtml(release.category || "Thoughts")}`,
    `Published: ${escapeHtml(localStamp(release.publishedAt))}`,
    `LinkedIn: ${linkedin}`,
    escapeHtml(url),
  ];
  if (linkedin === "posted" && release.linkedinUrl) {
    lines.push(`LinkedIn post: ${escapeHtml(release.linkedinUrl)}`);
  }
  return buildMessage(chatId, lines.join("\n"), [
    [{ text: "Read the article", url }],
    [
      { text: "Pause the queue", callback_data: "pause" },
      { text: "Resume", callback_data: "resume" },
    ],
  ]);
}

/** Il corpo di una `sendMessage`. Un posto solo, così il dry run e l'invio
 *  vero non possono divergere nella forma. */
export function buildMessage(
  chatId: string,
  html: string,
  inlineKeyboard: Array<Array<Record<string, string>>> = [],
) {
  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: false,
  };
  if (inlineKeyboard.length > 0) payload.reply_markup = { inline_keyboard: inlineKeyboard };
  return payload;
}

async function sendTelegram(env: Env, payload: Record<string, unknown>): Promise<boolean> {
  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    // Il corpo di errore di Telegram può contenere la descrizione ma non il
    // token: si registra lo stato, non il messaggio.
    console.log(JSON.stringify({ event: "telegram_send", outcome: `telegram_${response.status}` }));
    return false;
  }
  return true;
}

interface TelegramState {
  paused: boolean;
  updatedAt?: string;
}

async function readState(kv: KvStore): Promise<TelegramState> {
  try {
    const raw = await kv.get(KV_STATE);
    if (!raw) return { paused: false };
    const parsed = JSON.parse(raw) as TelegramState;
    return { paused: parsed.paused === true, updatedAt: parsed.updatedAt };
  } catch {
    // Uno stato illeggibile non deve fermare la coda: si legge come "non in
    // pausa" e la notifica parte. Il contrario — una coda che si ferma perché
    // una riga del KV è scritta male — sarebbe un guasto silenzioso.
    return { paused: false };
  }
}

/** La fotografia della coda. Chi la scrive è `scripts/telegram-dry-run.mjs`
 *  (che stampa il JSON da mettere in `tg:queue`): la Function non legge i
 *  registri, perché un Worker non ha un filesystem e i registri sono TypeScript
 *  che importa `node:fs`. Se la fotografia non c'è, i comandi che la leggono lo
 *  dicono invece di inventare una coda. */
interface QueueSnapshot {
  generatedAt?: string;
  pieces?: Array<{
    date?: string;
    slug?: string;
    title?: string;
    category?: string;
    path?: string;
    lane?: number;
    label?: string;
  }>;
}

async function readQueue(kv: KvStore): Promise<QueueSnapshot | null> {
  try {
    const raw = await kv.get(KV_QUEUE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QueueSnapshot;
    return Array.isArray(parsed.pieces) ? parsed : null;
  } catch {
    return null;
  }
}

function nowInRome(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: RELEASE_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const got: Record<string, string> = {};
  for (const part of parts) if (part.type !== "literal") got[part.type] = part.value;
  return `${got.year}-${got.month}-${got.day}`;
}

/** Il testo dei comandi. Ogni comando risponde con una cosa vera: quello che
 *  manca, lo dice invece di far credere che la coda sia vuota. */
async function commandReply(
  command: string,
  env: Env,
  kv: KvStore,
  state: TelegramState,
): Promise<string> {
  const queue = await readQueue(kv);
  const pieces = queue?.pieces ?? [];
  const today = nowInRome();

  switch (command) {
    case "/pause": {
      await kv.put(KV_STATE, JSON.stringify({ paused: true, updatedAt: new Date().toISOString() }));
      return escapeHtml("Queue paused. Release notifications are held until /resume.");
    }
    case "/resume": {
      await kv.put(KV_STATE, JSON.stringify({ paused: false, updatedAt: new Date().toISOString() }));
      return escapeHtml("Queue resumed. The next release will be notified.");
    }
    case "/status": {
      const last = await kv.get(KV_LAST);
      const lines = [
        `Paused: ${state.paused ? "yes" : "no"}`,
        `Bot configured: yes`,
        `Chat allowlist: ${env.TELEGRAM_CHAT_ID ? "yes" : "no"}`,
        // Il segreto c'è per costruzione: senza, questa richiesta non sarebbe
        // nemmeno arrivata qui (vedi il controllo in testa a `onRequestPost`).
        `Shared secret: yes`,
        `Queue snapshot: ${queue ? `${pieces.length} pieces, ${queue.generatedAt ?? "no timestamp"}` : "missing"}`,
        `Last release notified: ${last ?? "none"}`,
        `Now in Rome: ${today}`,
      ];
      return escapeHtml(lines.join("\n"));
    }
    case "/today": {
      if (!queue) return escapeHtml("No queue snapshot in KV (tg:queue). Nothing to report.");
      const day = pieces.filter((piece) => piece.date === today);
      if (day.length === 0) return escapeHtml(`Nothing carries the date ${today}.`);
      return escapeHtml(
        [`${today}: ${day.length} piece(s)`, ...day.map((p) => `${p.label ?? "?"} ${p.path ?? p.slug ?? "?"} — ${p.title ?? ""}`)].join("\n"),
      );
    }
    case "/queue": {
      if (!queue) return escapeHtml("No queue snapshot in KV (tg:queue). Nothing to report.");
      const upcoming = pieces.slice(0, MAX_QUEUE_LINES);
      if (upcoming.length === 0) return escapeHtml("The queue snapshot is empty.");
      return escapeHtml(
        [
          `Next ${upcoming.length} of ${pieces.length} in the queue:`,
          ...upcoming.map((p) => `${p.date ?? "?"} ${p.label ?? "?"} — ${p.title ?? p.slug ?? "?"}`),
        ].join("\n"),
      );
    }
    case "/next": {
      if (!queue) return escapeHtml("No queue snapshot in KV (tg:queue). Nothing to report.");
      const next = pieces.find((piece) => (piece.date ?? "") >= today);
      if (!next) return escapeHtml("Nothing left in the queue snapshot.");
      return escapeHtml(
        `Next: ${next.date ?? "?"} ${next.label ?? "?"} — ${next.title ?? next.slug ?? "?"}\n${SITE_ORIGIN}${next.path ?? ""}`,
      );
    }
    case "/stats": {
      if (!queue) return escapeHtml("No queue snapshot in KV (tg:queue). Nothing to report.");
      const byLane = new Map<number, number>();
      for (const piece of pieces) {
        const lane = typeof piece.lane === "number" ? piece.lane : 0;
        byLane.set(lane, (byLane.get(lane) ?? 0) + 1);
      }
      const lanes = [...byLane.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([lane, count]) => `lane ${lane}: ${count}`)
        .join("\n");
      const days = new Set(pieces.map((piece) => piece.date)).size;
      return escapeHtml([`Queued pieces: ${pieces.length}`, `Days: ${days}`, lanes, `Today (${today}) in queue: ${pieces.filter((p) => p.date === today).length}`].join("\n"));
    }
    default:
      return escapeHtml(
        ["Commands: /today /queue /stats /next /pause /resume /status"].join("\n"),
      );
  }
}

/** Un aggiornamento di Telegram: un messaggio con un comando, o la pressione di
 *  un bottone. Si guarda solo la chat allowlisted e si risponde solo a lei. */
interface TelegramUpdate {
  message?: { chat?: { id?: number | string }; text?: string };
  callback_query?: { id?: string; data?: string; message?: { chat?: { id?: number | string } } };
}

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  const started = Date.now();
  const finish = (response: Response, outcome: string) => {
    console.log(JSON.stringify({ event: "telegram_notify", outcome, latency_ms: Date.now() - started }));
    return response;
  };

  // 1. Configurazione. Senza token, senza chat allowlisted o senza segreto non
  //    si invia e non si scrive: la risposta dice cosa manca, non quanto vale.
  const settings = readSettings(env);
  const missing: string[] = [];
  if (!settings.hasToken) missing.push("TELEGRAM_BOT_TOKEN");
  if (!settings.hasChat) missing.push("TELEGRAM_CHAT_ID");
  if (!settings.hasSecret) missing.push("TELEGRAM_WEBHOOK_SECRET");
  if (missing.length > 0) {
    return finish(json({ code: "not_configured", missing }, 503), "not_configured");
  }

  const kv = env.RATE_LIMIT || supabaseKv(env);
  if (!kv) {
    // Senza KV non c'è chiave di idempotenza, e senza chiave la promessa "una
    // uscita, un messaggio" non esiste. Meglio un errore che un doppione.
    return finish(json({ code: "no_kv", detail: "supabase-kv or RATE_LIMIT binding required for idempotency" }, 503), "no_kv");
  }

  // 2. Il segreto condiviso. Due intestazioni accettate, un solo valore atteso.
  const provided =
    request.headers.get("X-Telegram-Bot-Api-Secret-Token") || request.headers.get("X-Telegram-Secret");
  if (!(await secretMatches(provided, settings.sharedSecret))) {
    return finish(json({ code: "forbidden" }, 403), "forbidden");
  }

  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") {
    return finish(json({ code: "invalid_request" }, 415), "invalid_content_type");
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return finish(json({ code: "invalid_request" }, 400), "unreadable_body");
  }
  if (raw.length > MAX_BODY_BYTES) return finish(json({ code: "invalid_request" }, 413), "body_too_large");

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return finish(json({ code: "invalid_request" }, 400), "invalid_json");
  }

  const chatId = settings.chatId;
  const state = await readState(kv);

  // 3. Un aggiornamento di Telegram (comando o bottone).
  const update = body as TelegramUpdate;
  const updateChat = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
  if (updateChat !== undefined) {
    if (String(updateChat) !== String(chatId)) {
      // Non è la chat allowlisted: si risponde 200 e non si fa niente, così
      // Telegram non ritenta e chi scrive non ottiene nessuna informazione.
      return finish(json({ ok: true, ignored: "chat_not_allowlisted" }, 200), "chat_not_allowlisted");
    }
    const data = update.callback_query?.data ?? update.message?.text ?? "";
    const command = data.trim().split(/\s+/)[0].replace(/@[\w_]+$/, "").toLowerCase();
    const reply = await commandReply(command, env, kv, state);
    const sent = await sendTelegram(env, buildMessage(chatId, reply));
    return finish(json({ ok: sent, command }, sent ? 200 : 502), sent ? `command_${command}` : "send_failed");
  }

  // 4. La notifica di un'uscita.
  const release = body.release as ReleasePayload | undefined;
  if (!release || typeof release !== "object") {
    return finish(json({ code: "invalid_request", detail: "release payload required" }, 400), "missing_release");
  }
  const date = clip(release.date, 10);
  const slug = clip(release.slug, 80);
  const path = clip(release.path, 120);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[a-z0-9-]{1,80}$/.test(slug) || !ARTICLE_PATH.test(path)) {
    return finish(json({ code: "invalid_request", detail: "date, slug and a canonical path are required" }, 400), "invalid_release");
  }
  const publishedAt = new Date(clip(release.publishedAt, 40) || `${date}T09:00:00Z`);
  if (Number.isNaN(publishedAt.getTime())) {
    return finish(json({ code: "invalid_request", detail: "publishedAt must be an ISO instant" }, 400), "invalid_release");
  }

  const payload: ReleasePayload = {
    date,
    slug,
    title: clip(release.title, MAX_TITLE),
    summary: clip(release.summary, MAX_SUMMARY),
    category: clip(release.category, 40),
    path,
    publishedAt: publishedAt.toISOString(),
    lane: typeof release.lane === "number" ? release.lane : undefined,
    linkedin: clip(release.linkedin, 20),
    linkedinUrl: clip(release.linkedinUrl, 200),
  };

  if (state.paused) {
    // In pausa si risponde 200: chi invia non deve riprovare all'infinito, e la
    // notifica non è persa — la chiave non viene scritta, quindi la stessa
    // uscita può essere rinotificata dopo /resume.
    return finish(json({ code: "paused", key: releaseKey(payload) }, 200), "paused");
  }

  const key = releaseKey(payload);
  const already = await kv.get(key);
  if (already) {
    return finish(json({ code: "already_sent", key, at: already }, 200), "already_sent");
  }

  const sent = await sendTelegram(env, buildReleaseMessage(payload, chatId));
  if (!sent) return finish(json({ code: "telegram_error", key }, 502), "send_failed");

  // Solo dopo l'invio: se la scrittura fallisce il messaggio è già partito, e
  // allora lo si dice invece di far credere che la chiave ci sia.
  try {
    await kv.put(key, new Date().toISOString());
    await kv.put(KV_LAST, `${key} ${payload.title}`.slice(0, 200));
  } catch {
    return finish(json({ code: "kv_write_failed", key, sent: true }, 200), "kv_write_failed");
  }

  return finish(json({ ok: true, key, sent: true }, 200), "sent");
};

/**
 * GET /api/telegram: "la configurazione c'è?".
 *
 * Non invia e non scrive: dice solo se token, chat, segreto e store sono
 * presenti. Serve a sapere se il canale esiste senza dover mandare un messaggio
 * di prova, che è esattamente la cosa che non si vuole fare per scoprirlo.
 */
export const onRequestGet = async ({ request, env }: PagesContext): Promise<Response> => {
  const settings = readSettings(env);
  const provided = request.headers.get("X-Telegram-Secret") || request.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!settings.hasSecret || !(await secretMatches(provided, settings.sharedSecret))) {
    return json({ code: "forbidden" }, 403);
  }
  const kv = env.RATE_LIMIT || supabaseKv(env);
  const state = kv ? await readState(kv) : { paused: false };
  return json({
    ok: true,
    configured: {
      token: settings.hasToken,
      chat: settings.hasChat,
      secret: settings.hasSecret,
      kv: Boolean(kv),
    },
    paused: state.paused,
    // `release` vuol dire "c'è tutto e si può inviare".
    release: settings.hasToken && settings.hasChat && settings.hasSecret && Boolean(kv),
  });
};
