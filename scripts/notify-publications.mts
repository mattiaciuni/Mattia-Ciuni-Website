/**
 * Private Telegram publication notifications for mattiaciuni.com.
 *
 *   npx tsx scripts/notify-publications.mts            # notify newly live articles
 *   npx tsx scripts/notify-publications.mts --poll     # also process bot commands
 *   npx tsx scripts/notify-publications.mts --dry-run  # print, do not send or write state
 *
 * Env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_ALLOWED_CHAT_IDS.
 * Without credentials every send is a clearly labelled dry run and state is not
 * advanced, so a later run with credentials delivers exactly once per article.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { posts, scheduledPosts } from "../lib/posts";
import { isPublished } from "../lib/publication";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATE_PATH = join(ROOT, "editorial", "distribution-state.json");
const SITE = "https://mattiaciuni.com";
const TZ = "Europe/Rome";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const poll = args.includes("--poll");
const baseline = args.includes("--baseline");
const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
const chatId = process.env.TELEGRAM_CHAT_ID ?? "";
const allowed = new Set(
  (process.env.TELEGRAM_ALLOWED_CHAT_IDS || chatId)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);
const live = Boolean(token && chatId);

type DistributionState = {
  telegram: {
    notified: Record<string, { message_id: number | null; sent_at: string }>;
    offset: number;
    last_poll: string | null;
    paused: boolean;
  };
  linkedin: { posted: Record<string, { id: string | null; mode: string; posted_at: string }> };
};

function loadState(): DistributionState {
  if (!existsSync(STATE_PATH)) {
    return { telegram: { notified: {}, offset: 0, last_poll: null, paused: false }, linkedin: { posted: {} } };
  }
  return JSON.parse(readFileSync(STATE_PATH, "utf8"));
}

function saveState(state: DistributionState) {
  if (dryRun) return;
  mkdirSync(dirname(STATE_PATH), { recursive: true });
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");
}

function romeDate(value = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const v = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { day: `${v("year")}-${v("month")}-${v("day")}`, time: `${v("hour")}:${v("minute")}` };
}

function esc(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function articleUrl(slug: string) {
  return `${SITE}/thoughts/${slug}/`;
}

async function telegram(method: string, payload: Record<string, unknown>) {
  if (!live || dryRun) return { ok: true, result: { message_id: null, dry_run: true } };
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = (await response.json()) as { ok: boolean; result?: { message_id?: number }; description?: string };
  if (!response.ok || !body.ok) throw new Error(`telegram_${method}_${response.status}: ${body.description ?? ""}`);
  return { ok: true, result: body.result ?? {} };
}

function articleCaption(post: (typeof posts)[number], linkedinStatus: string) {
  const when = `${post.date}${post.time ? ` ${post.time}` : ""} ${TZ}`;
  return [
    `<b>${esc(post.title)}</b>`,
    esc(post.description),
    "",
    `${esc(post.category)} · ${esc(when)}`,
    esc(articleUrl(post.slug)),
    `LinkedIn: ${esc(linkedinStatus)}`,
  ].join("\n");
}

async function notify() {
  const state = loadState();
  if (state.telegram.paused) {
    console.log("telegram: paused in state, no notifications sent");
    return;
  }
  if (baseline) {
    let marked = 0;
    for (const post of posts) {
      if (!state.telegram.notified[post.slug]) {
        state.telegram.notified[post.slug] = { message_id: null, sent_at: "baseline" };
        marked += 1;
      }
    }
    saveState(state);
    console.log(`telegram: baseline marked ${marked} already-live article(s); no messages sent`);
    return;
  }
  const livePosts = posts
    .filter((p) => isPublished(p.date, p.time))
    .sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
  let sent = 0;
  for (const post of livePosts) {
    if (state.telegram.notified[post.slug]) continue;
    const linkedinStatus = state.linkedin.posted[post.slug] ? "posted" : "not posted yet";
    const payload = {
      chat_id: chatId,
      photo: `${SITE}/thoughts/${post.slug}/cover.png`,
      caption: articleCaption(post, linkedinStatus).slice(0, 1024),
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [
            { text: "Open article", url: articleUrl(post.slug) },
            { text: "Markdown preview", url: `${SITE}/thoughts/${post.slug}.md` },
          ],
        ],
      },
    };
    if (!live || dryRun) {
      console.log(`[dry-run] telegram photo → ${post.slug}`);
      console.log(payload.caption);
      continue;
    }
    const response = await telegram("sendPhoto", payload);
    state.telegram.notified[post.slug] = {
      message_id: response.result?.message_id ?? null,
      sent_at: new Date().toISOString(),
    };
    sent += 1;
    saveState(state);
  }
  console.log(`telegram: ${sent} notification(s) sent${dryRun || !live ? " (dry-run)" : ""}`);
}

function helpText() {
  return [
    "Commands:",
    "/today — articles live today (Europe/Rome)",
    "/queue — next 10 scheduled articles",
    "/stats — published and scheduled counts",
    "/next — next scheduled article",
    "/pause — pause notifications (distribution only)",
    "/resume — resume notifications",
    "/status — paused state and counts",
  ].join("\n");
}

function commandReply(text: string, state: DistributionState) {
  const command = text.trim().split(/\s+/)[0].split("@")[0].toLowerCase();
  const today = romeDate().day;
  const todayPosts = posts.filter((p) => p.date === today && isPublished(p.date, p.time));
  const upcoming = [...scheduledPosts].sort((a, b) =>
    (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")),
  );
  if (command === "/today") {
    if (!todayPosts.length) return `No article published today (${today}, ${TZ}).`;
    return todayPosts.map((p) => `• ${p.title}\n${articleUrl(p.slug)}`).join("\n\n");
  }
  if (command === "/queue") {
    return (
      upcoming
        .slice(0, 10)
        .map((p) => `• ${p.date} ${p.time ?? ""} — ${p.title}`)
        .join("\n") || "Queue is empty."
    );
  }
  if (command === "/next") {
    const p = upcoming[0];
    return p ? `${p.date} ${p.time ?? ""} ${TZ}\n${p.title}\n${articleUrl(p.slug)}` : "Queue is empty.";
  }
  if (command === "/stats") {
    return `Published: ${posts.length}\nScheduled: ${scheduledPosts.length}\nTotal in register: ${posts.length + scheduledPosts.length}\nTelegram paused: ${state.telegram.paused ? "yes" : "no"}`;
  }
  if (command === "/pause") {
    state.telegram.paused = true;
    saveState(state);
    return "Notifications paused. Website publication is unaffected.";
  }
  if (command === "/resume") {
    state.telegram.paused = false;
    saveState(state);
    return "Notifications resumed.";
  }
  if (command === "/status") {
    return `Telegram notifications: ${state.telegram.paused ? "paused" : "active"}\nPublished: ${posts.length}\nScheduled: ${scheduledPosts.length}\nLinkedIn posts recorded: ${Object.keys(state.linkedin.posted).length}`;
  }
  return helpText();
}

async function pollCommands() {
  if (!live || dryRun) {
    console.log("telegram poll: dry-run (no credentials)");
    return;
  }
  const state = loadState();
  const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=0&offset=${state.telegram.offset}`);
  const body = (await response.json()) as {
    ok: boolean;
    result?: Array<{ update_id: number; message?: { chat?: { id?: number }; text?: string } }>;
  };
  if (!body.ok || !body.result) return;
  for (const update of body.result) {
    state.telegram.offset = Math.max(state.telegram.offset, update.update_id + 1);
    const message = update.message;
    if (!message?.text || !message.chat?.id) continue;
    if (!allowed.has(String(message.chat.id))) continue;
    if (!message.text.startsWith("/")) continue;
    const reply = commandReply(message.text, state);
    await telegram("sendMessage", { chat_id: message.chat.id, text: reply });
  }
  state.telegram.last_poll = new Date().toISOString();
  saveState(state);
}

await notify();
if (poll) await pollCommands();
