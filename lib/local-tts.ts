/**
 * Local text-to-speech.
 *
 * Primary engine: Kokoro-82M (q8, operazioni locali, nessuna rete a runtime
 * dopo il primo scaricamento) with the masculine `am_michael` voice.
 *
 * Honest limitation: the bundled phonemizer ships English espeak data only, so
 * Italian neural synthesis is not available offline in this environment. When
 * the neural engine cannot speak a language, the browser voice is used and the
 * UI marks it as a system-voice fallback. The audio never leaves the device.
 *
 * Playback reliability:
 * - The AudioContext is created and resumed synchronously inside the first user
 *   gesture (global capture listener + start of speak()) so browsers never keep
 *   it suspended behind an await, and it is resumed again before every source.
 * - The Web Audio queue is stopped and its pending waiters resolved together,
 *   so a new speak() or stopSpeaking() never leaves the pipeline hanging.
 * - WebGPU q8 inference produced sporadic extreme samples (up to ~1e15); the
 *   WASM backend is used for clean, deterministic waveforms, and samples are
 *   sanitised defensively before they reach the destination.
 */

export type TtsState = "unloaded" | "loading" | "ready" | "failed";
export type TtsEngine = "neural" | "system";

type KokoroModel = {
  generate: (text: string, options: { voice: string; speed?: number }) => Promise<{ audio: Float32Array; sampling_rate: number }>;
};

const NEURAL_VOICES: Record<string, string> = { en: "am_michael" };
const NEURAL_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
// q8 on WebGPU corrupts occasional samples; the WASM backend is clean.
const NEURAL_DEVICE = "wasm" as const;

let state: TtsState = "unloaded";
let model: KokoroModel | null = null;
let loading: Promise<boolean> | null = null;
let context: AudioContext | null = null;
let activeSources: AudioBufferSourceNode[] = [];
const activeWaiters = new Set<() => void>();
let speakToken = 0;
let lastError: string | null = null;
let gestureUnlockBound = false;

function recordError(error: unknown) {
  lastError = error instanceof Error ? error.message : String(error);
}

export function ttsState(): TtsState {
  return state;
}

/** True when a local neural voice exists for this language. */
export function hasNeuralVoice(language: string): boolean {
  return Boolean(NEURAL_VOICES[language.split("-")[0].toLowerCase()]);
}

export function ttsEngineFor(language: string): TtsEngine {
  return model && hasNeuralVoice(language) ? "neural" : "system";
}

function audioContext(): AudioContext {
  if (context && context.state !== "closed") return context;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) throw new Error("web_audio_unavailable");
  context = new Ctor({ latencyHint: "interactive" });
  return context;
}

/**
 * Create/resume the playback context immediately. Call it synchronously from a
 * user gesture (speak() does, and a capture listener calls it on the first
 * pointer/key gesture) so the browser grants playback permission.
 */
export function unlockTTS(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const ctx = audioContext();
    if (ctx.state !== "running") void ctx.resume().catch((error) => recordError(error));
    return ctx;
  } catch (error) {
    recordError(error);
    return null;
  }
}

function bindGestureUnlock() {
  if (gestureUnlockBound || typeof window === "undefined") return;
  gestureUnlockBound = true;
  const unlock = () => {
    if (state !== "failed") unlockTTS();
  };
  const options: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener("pointerdown", unlock, options);
  window.addEventListener("touchstart", unlock, options);
  window.addEventListener("keydown", unlock, options);
}

/**
 * Wait briefly for a suspended/interrupted context to resume. Never blocks
 * playback indefinitely: if the browser refuses (no gesture yet), the source is
 * still scheduled and plays as soon as the gesture unlock resumes the context.
 */
async function ensureRunning(ctx: AudioContext): Promise<void> {
  if (ctx.state === "running" || ctx.state === "closed") return;
  try {
    const resuming = ctx.resume();
    await Promise.race([
      resuming.catch((error) => recordError(error)),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, 350);
      }),
    ]);
  } catch (error) {
    recordError(error);
  }
}

/** Download (once, cached by the browser) and warm the neural voice. */
export function loadTTS(onProgress?: (ratio: number) => void): Promise<boolean> {
  if (state === "ready" && model) return Promise.resolve(true);
  if (loading) return loading;
  state = "loading";
  loading = (async () => {
    try {
      const { KokoroTTS } = await import("kokoro-js");
      const instance = await KokoroTTS.from_pretrained(NEURAL_MODEL, {
        dtype: "q8",
        device: NEURAL_DEVICE,
        progress_callback: (event: { status?: string; progress?: number }) => {
          if (event?.status === "progress" && typeof event.progress === "number") {
            onProgress?.(Math.max(0, Math.min(100, event.progress)));
          }
        },
      } as never);
      model = instance as unknown as KokoroModel;
      state = "ready";
      return true;
    } catch (error) {
      recordError(error);
      state = "failed";
      loading = null;
      return false;
    }
  })();
  return loading;
}

export function unloadTTS() {
  model = null;
  state = "unloaded";
  loading = null;
  stopSpeaking();
  context?.close().catch(() => undefined);
  context = null;
}

/** Split into speakable sentences: short first chunk for a fast start. */
export function speechChunks(text: string): string[] {
  const clean = text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_#`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?;]+[.!?;]?/g) ?? [clean];
  const chunks: string[] = [];
  let buffer = "";
  for (const sentence of sentences) {
    const next = buffer ? `${buffer} ${sentence.trim()}` : sentence.trim();
    // Keep chunks short so the first audio arrives early and interruption is cheap.
    if (next.length > 150 && buffer) {
      chunks.push(buffer);
      buffer = sentence.trim();
    } else {
      buffer = next;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.filter((chunk) => chunk.length > 1);
}

function resolveWaiters() {
  const waiters = [...activeWaiters];
  activeWaiters.clear();
  for (const resolve of waiters) resolve();
}

function stopSources() {
  const sources = activeSources;
  activeSources = [];
  for (const source of sources) {
    source.onended = null;
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    try {
      source.disconnect();
    } catch {
      /* already disconnected */
    }
  }
  resolveWaiters();
}

export function stopSpeaking() {
  speakToken += 1;
  stopSources();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** Remove non-finite values and isolated extreme spikes from generated audio. */
function sanitiseSamples(audio: Float32Array): Float32Array {
  const out = new Float32Array(audio.length);
  for (let i = 0; i < audio.length; i++) {
    let value = audio[i];
    if (!Number.isFinite(value)) {
      value = 0;
    } else if (value > 1 || value < -1) {
      const prev = i > 0 ? out[i - 1] : 0;
      const rawNext = i + 1 < audio.length ? audio[i + 1] : prev;
      const next = Number.isFinite(rawNext) ? rawNext : prev;
      if (Math.abs(prev) <= 1 && Math.abs(next) <= 1 && Math.abs(prev) + Math.abs(next) < 0.5) {
        value = (prev + next) / 2;
      } else {
        value = Math.max(-1, Math.min(1, value));
      }
    }
    out[i] = value;
  }
  return out;
}

async function speakNeural(chunk: string, language: string, token: number, onChunk: (chunk: string) => void): Promise<void> {
  if (!model) return;
  onChunk(chunk);
  const voice = NEURAL_VOICES[language.split("-")[0].toLowerCase()];
  if (!voice) return;
  let result: { audio: Float32Array; sampling_rate: number };
  try {
    result = await model.generate(chunk, { voice, speed: 1.02 });
  } catch (error) {
    recordError(error);
    return;
  }
  if (token !== speakToken) return;
  if (!result?.audio?.length || !result.sampling_rate) {
    recordError(new Error("empty_neural_audio"));
    return;
  }
  let ctx: AudioContext;
  try {
    ctx = audioContext();
  } catch (error) {
    recordError(error);
    return;
  }
  await ensureRunning(ctx);
  if (token !== speakToken) return;
  if (ctx.state === "closed") {
    context = null;
    try {
      ctx = audioContext();
    } catch (error) {
      recordError(error);
      return;
    }
    await ensureRunning(ctx);
    if (token !== speakToken) return;
  }
  const samples = sanitiseSamples(result.audio);
  const buffer = ctx.createBuffer(1, samples.length, result.sampling_rate);
  buffer.copyToChannel(samples as unknown as Float32Array<ArrayBuffer>, 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  activeSources.push(source);
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      activeWaiters.delete(finish);
      activeSources = activeSources.filter((item) => item !== source);
      resolve();
    };
    activeWaiters.add(finish);
    source.onended = finish;
    try {
      source.start();
    } catch (error) {
      recordError(error);
      finish();
    }
  });
  // If the context was still suspended when start() was scheduled, keep trying
  // to resume so the queued buffer is not lost once a gesture unlocks audio.
  if (ctx.state === "suspended") void ensureRunning(ctx);
}

async function speakSystem(chunk: string, language: string, token: number, onChunk: (chunk: string) => void): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    recordError(new Error("speech_synthesis_unavailable"));
    return;
  }
  onChunk(chunk);
  await new Promise<void>((resolve) => {
    if (token !== speakToken) return resolve();
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang =
      language === "it" ? "it-IT" : language === "es" ? "es-ES" : language === "fr" ? "fr-FR" : language === "de" ? "de-DE" : "en-US";
    utterance.rate = 1.02;
    const base = utterance.lang.split("-")[0].toLowerCase();
    const match = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().split("-")[0] === base);
    if (match) utterance.voice = match;
    else if (base !== "en") lastError = `no_system_voice_for_${base}`;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      activeWaiters.delete(finish);
      resolve();
    };
    activeWaiters.add(finish);
    utterance.onend = finish;
    utterance.onerror = (event) => {
      recordError(new Error(`speech_error:${event.error ?? "unknown"}`));
      finish();
    };
    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Speak an answer. Chunks are synthesized one at a time (early start, low peak
 * memory) and cancelled immediately by stopSpeaking().
 */
export async function speak(
  text: string,
  language: string,
  options: { onSentence?: (sentence: string) => void; onEngine?: (engine: TtsEngine) => void } = {},
): Promise<void> {
  const engine = ttsEngineFor(language);
  // Must run synchronously in the caller's user-gesture stack, before any await.
  if (engine === "neural") unlockTTS();
  stopSpeaking();
  const token: number = speakToken;
  const chunks = speechChunks(text);
  if (!chunks.length) return;
  options.onEngine?.(engine);
  for (const chunk of chunks) {
    if (token !== speakToken) return;
    if (engine === "neural") await speakNeural(chunk, language, token, (value) => options.onSentence?.(value));
    else await speakSystem(chunk, language, token, (value) => options.onSentence?.(value));
  }
}

/** Voices that exist locally in the browser, for the fallback picker. */
export function systemVoices(): { name: string; lang: string }[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices().map((voice) => ({ name: voice.name, lang: voice.lang }));
}

/** Verification hook for automated tests (reads no component state). */
export function getTTSDiagnostics() {
  return {
    contextState: context ? context.state : "none",
    voices: systemVoices(),
    engine: (state === "ready" && model ? "neural" : "system") as TtsEngine,
    lastError,
    state,
    modelLoaded: Boolean(model),
    device: NEURAL_DEVICE,
    activeSources: activeSources.length,
  };
}

if (typeof window !== "undefined") {
  bindGestureUnlock();
  const probeWindow = window as unknown as {
    __noesiaTTS?: { diagnostics: typeof getTTSDiagnostics; getTTSDiagnostics: typeof getTTSDiagnostics; unlock: typeof unlockTTS };
    getTTSDiagnostics?: typeof getTTSDiagnostics;
  };
  probeWindow.getTTSDiagnostics = getTTSDiagnostics;
  probeWindow.__noesiaTTS = { diagnostics: getTTSDiagnostics, getTTSDiagnostics, unlock: unlockTTS };
}
