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
 */

export type TtsState = "unloaded" | "loading" | "ready" | "failed";

type KokoroModel = {
  generate: (text: string, options: { voice: string; speed?: number }) => Promise<{ audio: Float32Array; sampling_rate: number }>;
};

const NEURAL_VOICES: Record<string, string> = { en: "am_michael" };
const NEURAL_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

let state: TtsState = "unloaded";
let model: KokoroModel | null = null;
let loading: Promise<boolean> | null = null;
let context: AudioContext | null = null;
let activeSources: AudioBufferSourceNode[] = [];
let speakToken = 0;

export function ttsState(): TtsState {
  return state;
}

/** True when a local neural voice exists for this language. */
export function hasNeuralVoice(language: string): boolean {
  return Boolean(NEURAL_VOICES[language.split("-")[0].toLowerCase()]);
}

export function ttsEngineFor(language: string): "neural" | "system" {
  return model && hasNeuralVoice(language) ? "neural" : "system";
}

function audioContext(): AudioContext {
  if (!context) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    context = new Ctor();
  }
  return context;
}

/** Download (once, cached by the browser) and warm the neural voice. */
export function loadTTS(onProgress?: (ratio: number) => void): Promise<boolean> {
  if (state === "ready") return Promise.resolve(true);
  if (loading) return loading;
  state = "loading";
  loading = (async () => {
    try {
      const { KokoroTTS } = await import("kokoro-js");
      const device = (navigator as unknown as { gpu?: unknown }).gpu ? "webgpu" : "wasm";
      const instance = await KokoroTTS.from_pretrained(NEURAL_MODEL, {
        dtype: "q8",
        device,
        progress_callback: (event: { status?: string; progress?: number }) => {
          if (event?.status === "progress" && typeof event.progress === "number") {
            onProgress?.(Math.max(0, Math.min(100, event.progress)));
          }
        },
      } as never);
      model = instance as unknown as KokoroModel;
      state = "ready";
      return true;
    } catch {
      state = "failed";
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

function stopSources() {
  for (const source of activeSources) {
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source.disconnect();
  }
  activeSources = [];
}

export function stopSpeaking() {
  speakToken += 1;
  stopSources();
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

async function speakNeural(chunk: string, language: string, token: number, onChunk: (chunk: string) => void): Promise<void> {
  if (!model) return;
  onChunk(chunk);
  const voice = NEURAL_VOICES[language.split("-")[0].toLowerCase()];
  if (!voice) return;
  const result = await model.generate(chunk, { voice, speed: 1.02 });
  if (token !== speakToken) return;
  const ctx = audioContext();
  if (ctx.state === "suspended") await ctx.resume().catch(() => undefined);
  const buffer = ctx.createBuffer(1, result.audio.length, result.sampling_rate);
  buffer.copyToChannel(result.audio as unknown as Float32Array<ArrayBuffer>, 0);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  activeSources.push(source);
  await new Promise<void>((resolve) => {
    source.onended = () => {
      activeSources = activeSources.filter((item) => item !== source);
      resolve();
    };
    source.start();
  });
}

async function speakSystem(chunk: string, language: string, token: number, onChunk: (chunk: string) => void): Promise<void> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  onChunk(chunk);
  await new Promise<void>((resolve) => {
    if (token !== speakToken) return resolve();
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = language === "it" ? "it-IT" : language === "es" ? "es-ES" : language === "fr" ? "fr-FR" : language === "de" ? "de-DE" : "en-US";
    utterance.rate = 1.02;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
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
  options: { onSentence?: (sentence: string) => void; onEngine?: (engine: "neural" | "system") => void } = {},
): Promise<void> {
  stopSpeaking();
  const token: number = speakToken;
  const chunks = speechChunks(text);
  if (!chunks.length) return;
  const engine = ttsEngineFor(language);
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
