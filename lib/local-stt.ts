/**
 * Local speech-to-text.
 *
 * Primary engine: Whisper (ONNX, quantised) running entirely in the browser
 * through `@huggingface/transformers` v3. One single inference runtime is
 * loaded (the same one kokoro-js uses for the neural voice) so the page never
 * pays for two ONNX runtimes or two copies of the WASM binary.
 *
 * The multilingual checkpoint is used for every language: the model detects
 * the spoken language itself, so an Italian visitor speaking into the English
 * interface is transcribed in Italian without any UI switch.
 */

export type STTLanguage = "en" | "it" | "es" | "fr" | "de";

import { clearCachedModel, withModelLock } from "./model-cache";

export type STTProgressCallback = (pct: number, status?: string) => void;

export interface TranscriptionResult {
  text: string;
  ms: number;
  language?: STTLanguage;
}

type Transcriber = ((
  audio: Blob | string | Float32Array,
  options?: Record<string, unknown>,
) => Promise<string | { text?: string }>) & {
  dispose?: () => Promise<void>;
};

/** Multilingual checkpoint that resolves on the official Hugging Face hub. */
const MULTILINGUAL_MODEL_ID = "onnx-community/whisper-tiny";
/** Kept for backwards compatibility with callers that still pass the old ids. */
const LEGACY_MODEL_ALIASES: Record<string, string> = {
  "Xenova/whisper-tiny": MULTILINGUAL_MODEL_ID,
  "Xenova/whisper-tiny.en": MULTILINGUAL_MODEL_ID,
  "Xenova/whisper-base": "onnx-community/whisper-base",
  "whisper-tiny": MULTILINGUAL_MODEL_ID,
  "whisper-base": "onnx-community/whisper-base",
};

// Whisper language tokens accepted by the multilingual model.
const WHISPER_LANGUAGE_TOKENS: Record<STTLanguage, string> = {
  en: "<|en|>",
  it: "<|it|>",
  es: "<|es|>",
  fr: "<|fr|>",
  de: "<|de|>",
};

const SUPPORTED_LANGUAGES = new Set<STTLanguage>(["en", "it", "es", "fr", "de"]);

/** Whisper always consumes 16 kHz mono PCM. */
const TARGET_SAMPLE_RATE = 16000;
/** Hard cap: anything longer is truncated to keep the UI responsive. */
const MAX_AUDIO_SECONDS = 120;

/** Below this RMS the recording is silence and is never sent to the model. */
const MIN_RMS = 0.0008;
const MIN_SPEECH_SAMPLES = Math.round(TARGET_SAMPLE_RATE * 0.1);

let language: STTLanguage = "en";
let forcedLanguage: STTLanguage | null = null;
let configuredModelId: string | null = null;
let transcriber: Transcriber | null = null;
let loadedModelId: string | null = null;
let loadingPromise: Promise<Transcriber | null> | null = null;
let loadingModelId: string | null = null;

function normalizeLanguage(lang: string): STTLanguage {
  const base = lang.toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGUAGES.has(base as STTLanguage) ? (base as STTLanguage) : "en";
}

/**
 * Records the caller's preferred language. The multilingual model already
 * detects the spoken language, so this is a hint used for reporting and for
 * {@link setSTTForceLanguage}; it never prevents another language from being
 * transcribed.
 */
export function setSTTLanguage(lang: string): void {
  language = normalizeLanguage(lang);
}

export function getSTTLanguage(): STTLanguage {
  return language;
}

export function getWhisperLanguageToken(): string {
  return WHISPER_LANGUAGE_TOKENS[forcedLanguage ?? language];
}

/**
 * Forces the decoder language instead of letting Whisper detect it. Only ever
 * do this when the speaker's language is known for certain; auto-detection is
 * more reliable for a voice-first surface. `null` restores auto-detection.
 */
export function setSTTForceLanguage(lang: string | null): void {
  forcedLanguage = lang ? normalizeLanguage(lang) : null;
}

/**
 * Optionally overrides the checkpoint. Legacy `Xenova/*` ids are remapped to
 * the current `onnx-community/*` repositories so old callers keep working.
 */
export function setSTTModel(modelId: string | null): void {
  configuredModelId = modelId ? LEGACY_MODEL_ALIASES[modelId] ?? modelId : null;
  if (transcriber && loadedModelId !== resolveModelId()) {
    transcriber = null;
    loadedModelId = null;
  }
}

function resolveModelId(): string {
  return configuredModelId ?? MULTILINGUAL_MODEL_ID;
}

export async function loadSTT(onProgress?: STTProgressCallback): Promise<boolean> {
  const desiredModel = resolveModelId();

  if (transcriber && loadedModelId === desiredModel) return true;
  if (transcriber && loadedModelId !== desiredModel) {
    transcriber = null;
    loadedModelId = null;
  }

  if (loadingPromise) {
    const inFlightModel = loadingModelId;
    await loadingPromise.catch(() => null);
    if (transcriber && loadedModelId === desiredModel) return true;
    if (inFlightModel !== desiredModel) return loadSTT(onProgress);
    return false;
  }

  loadingModelId = desiredModel;
  loadingPromise = withModelLock(`stt:${desiredModel}`, async () => {
    const create = async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      // Local-first: weights come from the browser cache after the first load.
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      return pipeline("automatic-speech-recognition", desiredModel, {
        dtype: "q8",
        progress_callback: (data: { progress?: number; status?: string }) => {
          if (typeof data?.progress === "number") {
            const pct = Math.max(0, Math.min(100, Math.round(data.progress)));
            onProgress?.(pct, data.status || "downloading");
          }
        },
      });
    };
    try {
      return (await create()) as unknown as Transcriber;
    } catch (error) {
      // Interrupted or corrupted artifacts: drop only this model's cached files
      // and try once more before giving up.
      const removed = await clearCachedModel(desiredModel);
      if (removed > 0) {
        try {
          return (await create()) as unknown as Transcriber;
        } catch (retryError) {
          if (typeof console !== "undefined") console.warn("[stt] model load failed after cache recovery", retryError);
          return null;
        }
      }
      if (typeof console !== "undefined") console.warn("[stt] model load failed", error);
      return null;
    }
  });

  try {
    const result = await loadingPromise;
    if (result) {
      transcriber = result;
      loadedModelId = desiredModel;
      return true;
    }
    return false;
  } finally {
    loadingPromise = null;
    loadingModelId = null;
  }
}

export function isSTTLoaded(): boolean {
  return !!transcriber;
}

type AudioSource = Blob | ArrayBuffer | Float32Array | Float64Array;

/**
 * Decodes any browser recording (webm/opus, wav, mp3…) into the 16 kHz mono
 * Float32Array that Whisper requires. This is the step that was missing: the
 * transformers pipeline rejects a `Blob` outright
 * ("expects input to be a Float32Array … but got Blob instead"), so every
 * transcription silently failed.
 */
export async function decodeAudioForSTT(input: AudioSource): Promise<Float32Array> {
  if (input instanceof Float32Array) return input;
  if (input instanceof Float64Array) return new Float32Array(input);

  const bytes = input instanceof ArrayBuffer ? input : await input.arrayBuffer();
  if (!bytes || bytes.byteLength === 0) return new Float32Array(0);

  const AudioCtor =
    typeof window !== "undefined"
      ? window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AudioCtor) throw new Error("stt_no_audio_context");

  const decoder = new AudioCtor();
  let decoded: AudioBuffer;
  try {
    // decodeAudioData detaches the buffer, so hand it a copy.
    decoded = await decoder.decodeAudioData(bytes.slice(0));
  } finally {
    if (decoder.state !== "closed") void decoder.close().catch(() => undefined);
  }

  const seconds = Math.min(MAX_AUDIO_SECONDS, decoded.duration || 0);
  const frames = Math.max(1, Math.round(seconds * TARGET_SAMPLE_RATE));

  // OfflineAudioContext resamples and downmixes to mono with the browser's own
  // (high quality) resampler — no hand-rolled decimation artefacts.
  const OfflineCtor =
    typeof OfflineAudioContext !== "undefined"
      ? OfflineAudioContext
      : (globalThis as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (OfflineCtor) {
    const offline = new OfflineCtor(1, frames, TARGET_SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    const channel = rendered.getChannelData(0);
    return channel instanceof Float32Array ? channel : new Float32Array(channel);
  }

  return downmixAndResample(decoded, TARGET_SAMPLE_RATE, frames);
}

/** Fallback resampler for browsers without OfflineAudioContext. */
function downmixAndResample(buffer: AudioBuffer, targetRate: number, frames: number): Float32Array {
  const channels = buffer.numberOfChannels;
  const mono = new Float32Array(buffer.length);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) mono[i] += data[i] / channels;
  }
  if (Math.abs(buffer.sampleRate - targetRate) < 1) return mono;
  const ratio = targetRate / buffer.sampleRate;
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const pos = i / ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(mono.length - 1, i0 + 1);
    const t = pos - i0;
    out[i] = mono[i0] * (1 - t) + mono[i1] * t;
  }
  return out;
}

function rms(audio: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < audio.length; i++) sum += audio[i] * audio[i];
  return audio.length ? Math.sqrt(sum / audio.length) : 0;
}

export async function transcribeAudioDetailed(audio: AudioSource): Promise<TranscriptionResult> {
  if (!transcriber) throw new Error("stt_not_loaded");
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

  const samples = await decodeAudioForSTT(audio);
  if (samples.length < MIN_SPEECH_SAMPLES || rms(samples) < MIN_RMS) {
    return {
      text: "",
      ms: Math.max(0, Math.round(((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt) * 100) / 100),
      language: forcedLanguage ?? language,
    };
  }

  // The page language is the decoder language: it is what the visitor is
  // reading and, in practice, speaking. Whisper-tiny's own language detection
  // mislabels short clips (an Italian sentence decoded as English), so the
  // site locale is both more accurate and one encoder pass faster.
  const spoken = forcedLanguage ?? language;

  const result = await transcriber(samples, { language: spoken, task: "transcribe" });
  const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  const text = (typeof result === "string" ? result : result?.text || "").trim();
  return {
    text,
    ms: Math.max(0, Math.round((endedAt - startedAt) * 100) / 100),
    language: spoken,
  };
}

export async function transcribeAudio(audio: AudioSource): Promise<string> {
  const result = await transcribeAudioDetailed(audio);
  return result.text;
}

export function unloadSTT(): void {
  const loaded = transcriber;
  transcriber = null;
  loadedModelId = null;
  loadingPromise = null;
  loadingModelId = null;
  if (loaded?.dispose) void loaded.dispose().catch(() => undefined);
}
