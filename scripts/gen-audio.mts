/**
 * Editorial audio pipeline: article -> speech-ready text -> local Piper neural
 * TTS -> MP3 -> sentence timestamps -> real waveform -> quality gate.
 *
 *   npx tsx scripts/gen-audio.mts                 # incremental: only changed articles
 *   npx tsx scripts/gen-audio.mts --force         # rebuild all episodes
 *   npx tsx scripts/gen-audio.mts --only=slug     # one article
 *   npx tsx scripts/gen-audio.mts --check         # publish gate, no synthesis
 *
 * Environment: PIPER_VOICE (path to en_US-joe-medium.onnx; default looks in the
 * system temp / cache folders), PIPER_PYTHON (default `python`), FFMPEG/FFPROBE.
 * Voice: Piper en_US-joe-medium, dataset CC0 (OHF-Voice/voice-datasets). Do not
 * switch to a non-commercial voice model as the default.
 * Audio is generated in the editorial workspace and committed, so production
 * builds never synthesize and never pay per-minute API costs.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { posts } from "../lib/posts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = join(ROOT, "content", "audio", "manifest.json");
const AUDIO_DIR = join(ROOT, "public", "audio");
const PY_SCRIPT = join(ROOT, "scripts", "piper_synth.py");

const VOICE = {
  provider: "piper",
  model: "en_US-joe-medium",
  language: "en",
  displayName: "Piper neural voice · en_US-joe-medium (local, offline, CC0 dataset)",
  disclosure: "AI-generated narration. Text by Mattia Ciuni, spoken by a local Piper neural voice.",
} as const;
const VOICE_CONFIG = { length_scale: 1.06, noise_scale: 0.5, noise_w_scale: 0.8 };
const PIPELINE_VERSION = 3;

type Sentence = { i: number; start: number; end: number; block: number; text: string };
type Episode = {
  slug: string;
  title: string;
  description: string;
  category: string;
  date: string;
  updated?: string;
  tags: string[];
  language: string;
  src: string;
  duration: number;
  durationSeconds: number;
  bytes: number;
  contentHash: string;
  voice: string;
  voiceDisplayName: string;
  disclosure: string;
  waveform: number[];
  sentences: Sentence[];
  generatedAt: string;
};
type Manifest = {
  version: number;
  voice: typeof VOICE;
  voiceConfig: typeof VOICE_CONFIG;
  pipelineVersion: number;
  generatedAt: string;
  episodes: Episode[];
};
type JobSentence = { block: number; text: string; speech: string };

const args = process.argv.slice(2);
const FORCE = args.includes("--force");
const CHECK = args.includes("--check") || Boolean(process.env.CI || process.env.CF_PAGES || process.env.GITHUB_ACTIONS);
const ONLY = args.find((a) => a.startsWith("--only="))?.slice(7);
const JOBS = Math.max(1, Number(args.find((a) => a.startsWith("--jobs="))?.slice(7) || 6));

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function plainText(markdown: string): string {
  return markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Pronunciation and text normalisation for speech only; display text stays verbatim. */
function speakable(text: string): string {
  let out = plainText(text);
  out = out
    .replace(/&/g, " and ")
    .replace(/%/g, " percent")
    .replace(/€/g, " euros")
    .replace(/£/g, " pounds")
    .replace(/\$(\d)/g, "$1 dollars")
    .replace(/→/g, " to ")
    .replace(/[—–]/g, ", ")
    .replace(/×/g, " times ")
    .replace(/\+/g, " plus ")
    .replace(/\s\/\s/g, " or ")
    .replace(/\be\.g\./gi, "for example")
    .replace(/\bi\.e\./gi, "that is")
    .replace(/\bvs\.?(?=\s)/gi, "versus")
    .replace(/\betc\./gi, "et cetera")
    .replace(/\bCiuni\b/g, "Chooni")
    .replace(/\bToMinds\b/g, "Too Minds")
    .replace(/\bAPIs\b/g, "A P I s")
    .replace(/\bAPI\b/g, "A P I")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\(/g, ", ")
    .replace(/\)/g, ", ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
  return out;
}

function splitSentences(text: string): string[] {
  const clean = plainText(text);
  if (!clean) return [];
  const raw = clean.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [clean];
  const out: string[] = [];
  for (const piece of raw.map((s) => s.trim()).filter(Boolean)) {
    if (piece.length <= 260) {
      out.push(piece);
      continue;
    }
    // Long sentence: split at natural punctuation, then at whitespace, so Piper
    // keeps natural prosody and timestamps stay granular.
    let rest = piece;
    while (rest.length > 260) {
      let cut = Math.max(rest.lastIndexOf("; ", 250), rest.lastIndexOf(", ", 250), rest.lastIndexOf(": ", 250));
      if (cut < 100) cut = rest.lastIndexOf(" ", 250);
      if (cut < 40) cut = 250;
      const head = rest.slice(0, cut + 1).trim();
      if (head) out.push(head);
      rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

function sentencesForPost(post: (typeof posts)[number]): JobSentence[] {
  const result: JobSentence[] = [];
  const add = (block: number, text: string) => {
    for (const piece of splitSentences(text)) result.push({ block, text: piece, speech: speakable(piece) });
  };
  add(-1, post.title);
  post.content.forEach((block, index) => {
    if (block.type === "p" || block.type === "quote" || block.type === "h2") add(index, block.text);
    else if (block.type === "list") for (const item of block.items) add(index, item);
    else if (block.type === "code") {
      // Code is shown on the page; read a short spoken marker instead of raw symbols.
      if (block.code.trim()) add(index, `Code example in ${block.lang || "the article"}.`);
    }
  });
  return result;
}

function hashFor(post: (typeof posts)[number], sentences: JobSentence[]): string {
  return sha256(JSON.stringify({ v: PIPELINE_VERSION, slug: post.slug, title: post.title, sentences, voice: VOICE.model, config: VOICE_CONFIG }));
}

function loadManifest(): Manifest {
  if (!existsSync(MANIFEST_PATH)) {
    return { version: 1, voice: VOICE, voiceConfig: VOICE_CONFIG, pipelineVersion: PIPELINE_VERSION, generatedAt: new Date().toISOString(), episodes: [] };
  }
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf-8")) as Manifest;
}

function saveManifest(manifest: Manifest) {
  mkdirSync(dirname(MANIFEST_PATH), { recursive: true });
  manifest.voice = VOICE;
  manifest.voiceConfig = VOICE_CONFIG;
  manifest.pipelineVersion = PIPELINE_VERSION;
  manifest.episodes.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf-8");
}

function validateEpisode(ep: Episode, label: string): string[] {
  const errors: string[] = [];
  const file = join(ROOT, "public", ep.src.replace(/^\//, ""));
  if (!ep.src.startsWith("/audio/") || !ep.src.endsWith(".mp3")) errors.push(`${label}: bad src ${ep.src}`);
  if (!existsSync(file)) errors.push(`${label}: missing audio file ${ep.src}`);
  else if (statBytes(file) < 4096) errors.push(`${label}: audio file too small (${statBytes(file)} bytes)`);
  if (!(ep.durationSeconds > 5)) errors.push(`${label}: invalid duration ${ep.durationSeconds}`);
  if (!Array.isArray(ep.waveform) || ep.waveform.length !== 72) errors.push(`${label}: waveform must have 72 real buckets`);
  else if (ep.waveform.some((v) => !Number.isFinite(v) || v < 0 || v > 1)) errors.push(`${label}: waveform out of range`);
  else if (Math.max(...ep.waveform) <= 0) errors.push(`${label}: waveform is empty`);
  if (!ep.sentences.length) errors.push(`${label}: no sentence timestamps`);
  let prevEnd = -1;
  ep.sentences.forEach((s, i) => {
    if (s.i !== i) errors.push(`${label}: sentence index gap at ${i}`);
    if (!(s.start >= 0 && s.end > s.start && s.end <= ep.durationSeconds + 0.05)) errors.push(`${label}: bad timing at sentence ${i}`);
    if (s.start < prevEnd - 0.01) errors.push(`${label}: overlapping timing at sentence ${i}`);
    if (!s.text.trim()) errors.push(`${label}: empty sentence ${i}`);
    prevEnd = s.end;
  });
  if (ep.sentences.length && ep.durationSeconds - ep.sentences[ep.sentences.length - 1].end > 2.5) errors.push(`${label}: trailing audio beyond last timestamp`);
  if (!ep.disclosure || !/AI-generated/i.test(ep.disclosure)) errors.push(`${label}: missing AI narration disclosure`);
  if (!ep.language) errors.push(`${label}: missing language`);
  return errors;
}

function statBytes(file: string) {
  return readFileSync(file).length;
}

function missingVoiceMessage() {
  return [
    "Editorial audio: Piper voice model not found.",
    "Set PIPER_VOICE to en_US-joe-medium.onnx (local, no API costs, CC0 dataset).",
    "Download: https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/joe/medium/en_US-joe-medium.onnx",
    "and the matching .onnx.json next to it. Python package: python -m pip install --user piper-tts",
  ].join("\n");
}

async function synthesizePost(post: (typeof posts)[number], sentences: JobSentence[], hash: string): Promise<Episode> {
  const work = join(tmpdir(), `tominds-audio-${post.slug}-${process.pid}`);
  mkdirSync(work, { recursive: true });
  const wav = join(work, "speech.wav");
  const timings = join(work, "timings.json");
  const job = join(work, "job.json");
  writeFileSync(job, JSON.stringify({ sentences, wav, timings }), "utf-8");

  const python = process.env.PIPER_PYTHON || "python";
  await run(python, [PY_SCRIPT, job], "piper");

  const timingData = JSON.parse(readFileSync(timings, "utf-8")) as {
    duration: number;
    sentences: Sentence[];
    waveform: number[];
  };

  const relDir = join("public", "audio", post.slug);
  const absDir = join(ROOT, relDir);
  mkdirSync(absDir, { recursive: true });
  const relFile = `audio/${post.slug}/${hash.slice(0, 10)}.mp3`;
  const absFile = join(ROOT, "public", relFile);
  const ffmpeg = process.env.FFMPEG || "ffmpeg";
  await run(
    ffmpeg,
    [
      "-y", "-hide_banner", "-loglevel", "error",
      "-i", wav,
      "-ac", "1", "-ar", "24000",
      "-c:a", "libmp3lame", "-b:a", "64k",
      "-write_xing", "1", "-id3v2_version", "3",
      "-metadata", `title=${post.title}`,
      "-metadata", "artist=Mattia Ciuni",
      "-metadata", "album=ToMinds Editorial Audio",
      "-metadata", `comment=${VOICE.disclosure}`,
      absFile,
    ],
    "ffmpeg",
  );

  const ffprobe = process.env.FFPROBE || "ffprobe";
  const probed = spawnSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", absFile], { encoding: "utf-8" });
  const probedDuration = Number((probed.stdout || "").trim());
  const durationSeconds = Number.isFinite(probedDuration) && probedDuration > 0 ? probedDuration : timingData.duration;

  // Keep only the current content-hash file for this slug.
  for (const name of readdirSync(absDir)) {
    if (name !== `${hash.slice(0, 10)}.mp3`) rmSync(join(absDir, name), { force: true });
  }
  rmSync(work, { recursive: true, force: true });

  return {
    slug: post.slug,
    title: post.title,
    description: post.description,
    category: post.category,
    date: post.date,
    updated: post.updated,
    tags: post.tags,
    language: VOICE.language,
    src: `/${relFile}`,
    duration: Math.round(durationSeconds),
    durationSeconds: Number(durationSeconds.toFixed(3)),
    bytes: statBytes(absFile),
    contentHash: hash,
    voice: VOICE.model,
    voiceDisplayName: VOICE.displayName,
    disclosure: VOICE.disclosure,
    waveform: timingData.waveform,
    sentences: timingData.sentences,
    generatedAt: new Date().toISOString(),
  };
}

function run(command: string, cmdArgs: string[], label: string): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, cmdArgs, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (d) => { stderr += String(d); });
    child.on("error", (err) => reject(new Error(`${label}: ${err.message}`)));
    child.on("close", (code) => {
      if (code === 0) resolvePromise();
      else reject(new Error(`${label} failed (exit ${code}): ${stderr.trim().slice(0, 800)}`));
    });
  });
}

async function main() {
  const manifest = loadManifest();
  const bySlug = new Map(manifest.episodes.map((ep) => [ep.slug, ep]));
  const targets = posts.filter((p) => !ONLY || p.slug === ONLY);

  if (CHECK) {
    const errors: string[] = [];
    let withoutAudio = 0;
    for (const post of posts) {
      const sentences = sentencesForPost(post);
      const hash = hashFor(post, sentences);
      const ep = bySlug.get(post.slug);
      // The voice player is retired from view: a new article publishes without
      // narration. Episodes that exist must still match their article, and
      // every manifest episode must still belong to a published article.
      if (!ep) {
        withoutAudio++;
        continue;
      }
      if (ep.contentHash !== hash) errors.push(`${post.slug}: audio is stale for current article content`);
      if (ep.title !== post.title || ep.language !== VOICE.language) errors.push(`${post.slug}: manifest metadata mismatch`);
      if (ep.sentences.length !== sentences.length) errors.push(`${post.slug}: sentence count mismatch (${ep.sentences.length} vs ${sentences.length})`);
      errors.push(...validateEpisode(ep, post.slug));
    }
    for (const ep of manifest.episodes) {
      if (!posts.some((p) => p.slug === ep.slug)) errors.push(`${ep.slug}: manifest episode has no published article`);
    }
    if (errors.length) {
      console.error(`Editorial audio gate FAILED (${errors.length}):\n- ${errors.join("\n- ")}`);
      process.exit(1);
    }
    const withAudio = posts.length - withoutAudio;
    const total = posts.reduce((sum, p) => sum + (bySlug.get(p.slug)?.durationSeconds ?? 0), 0);
    console.log(`Editorial audio gate PASS: ${withAudio}/${posts.length} published articles with narration · ${withoutAudio} without (audio retired from view) · ${(total / 3600).toFixed(2)} h audio · voice ${VOICE.model}`);
    return;
  }

  const hasVoice = (() => {
    if (process.env.PIPER_VOICE) return existsSync(process.env.PIPER_VOICE);
    const temp = tmpdir();
    return existsSync(join(temp, "piper-voices", "en_US-joe-medium.onnx"));
  })();
  if (!hasVoice) {
    console.error(missingVoiceMessage());
    process.exit(2);
  }

  const todo: { post: (typeof posts)[number]; sentences: JobSentence[]; hash: string }[] = [];
  for (const post of targets) {
    const sentences = sentencesForPost(post);
    const hash = hashFor(post, sentences);
    const existing = bySlug.get(post.slug);
    if (!FORCE && existing && existing.contentHash === hash && existsSync(join(ROOT, "public", existing.src.replace(/^\//, "")))) {
      continue;
    }
    todo.push({ post, sentences, hash });
  }
  console.log(`Editorial audio: ${targets.length} article(s), ${todo.length} to generate, ${targets.length - todo.length} unchanged (hash match).`);
  if (!todo.length) return;

  let next = 0;
  let done = 0;
  let failed = false;
  const workers = Array.from({ length: Math.min(JOBS, todo.length) }, async () => {
    while (next < todo.length) {
      const item = todo[next++];
      const started = Date.now();
      try {
        const episode = await synthesizePost(item.post, item.sentences, item.hash);
        bySlug.set(episode.slug, episode);
        done++;
        console.log(`[${done}/${todo.length}] ${item.post.slug} · ${episode.durationSeconds.toFixed(1)}s · ${(episode.bytes / 1024).toFixed(0)} KB · ${episode.sentences.length} sentences · ${((Date.now() - started) / 1000).toFixed(1)}s`);
        saveManifest({ ...manifest, episodes: [...bySlug.values()], generatedAt: new Date().toISOString() });
      } catch (error) {
        failed = true;
        console.error(`FAILED ${item.post.slug}: ${(error as Error).message}`);
      }
    }
  });
  await Promise.all(workers);
  if (failed) process.exit(1);
  console.log("Editorial audio generation complete.");
}

await main();
