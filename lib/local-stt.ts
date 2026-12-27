export type STTLanguage = "en" | "it" | "es" | "fr" | "de";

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

const MULTILINGUAL_MODEL_ID = "Xenova/whisper-tiny";
const ENGLISH_MODEL_ID = "Xenova/whisper-tiny.en";

// Whisper language tokens accepted by the multilingual model.
const WHISPER_LANGUAGE_TOKENS: Record<STTLanguage, string> = {
  en: "<|en|>",
  it: "<|it|>",
  es: "<|es|>",
  fr: "<|fr|>",
  de: "<|de|>",
};

const SUPPORTED_LANGUAGES = new Set<STTLanguage>(["en", "it", "es", "fr", "de"]);

let language: STTLanguage = "en";
let configuredModelId: string | null = null;
let transcriber: Transcriber | null = null;
let loadedModelId: string | null = null;
let loadingPromise: Promise<Transcriber | null> | null = null;
let loadingModelId: string | null = null;

function normalizeLanguage(lang: string): STTLanguage {
  const base = lang.toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGUAGES.has(base as STTLanguage) ? (base as STTLanguage) : "en";
}

/** Configures the transcription language and the matching Whisper language token. */
export function setSTTLanguage(lang: string): void {
  const next = normalizeLanguage(lang);
  if (next === language) return;
  language = next;
  if (transcriber && loadedModelId !== resolveModelId()) {
    transcriber = null;
    loadedModelId = null;
  }
}

export function getSTTLanguage(): STTLanguage {
  return language;
}

export function getWhisperLanguageToken(): string {
  return WHISPER_LANGUAGE_TOKENS[language];
}

/**
 * Optionally forces the multilingual model even for English. Passing the
 * English-only id keeps the `.en` model for English; any other language
 * always selects the multilingual model.
 */
export function setSTTModel(modelId: string): void {
  configuredModelId = modelId === MULTILINGUAL_MODEL_ID ? MULTILINGUAL_MODEL_ID : null;
  if (transcriber && loadedModelId !== resolveModelId()) {
    transcriber = null;
    loadedModelId = null;
  }
}

function resolveModelId(): string {
  if (language !== "en") return MULTILINGUAL_MODEL_ID;
  return configuredModelId === MULTILINGUAL_MODEL_ID ? MULTILINGUAL_MODEL_ID : ENGLISH_MODEL_ID;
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
  loadingPromise = (async () => {
    try {
      const { pipeline, env } = await import("@xenova/transformers");
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/";
      }
      const loaded = await pipeline("automatic-speech-recognition", desiredModel, {
        progress_callback: (data: { progress?: number; status?: string }) => {
          if (data?.progress != null) {
            const pct = Math.max(0, Math.min(100, Math.round(data.progress)));
            onProgress?.(pct, data.status || "downloading");
          }
        },
      });
      return loaded as unknown as Transcriber;
    } catch {
      return null;
    }
  })();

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

export async function transcribeAudioDetailed(audioBlob: Blob): Promise<TranscriptionResult> {
  if (!transcriber) throw new Error("stt_not_loaded");
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  const options: Record<string, unknown> = {
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: false,
  };
  const modelId = loadedModelId ?? resolveModelId();
  if (modelId === MULTILINGUAL_MODEL_ID) {
    options.language = language;
    options.task = "transcribe";
  }
  const result = await transcriber(audioBlob, options);
  const endedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  const text = typeof result === "string" ? result : result?.text || "";
  return {
    text,
    ms: Math.max(0, Math.round((endedAt - startedAt) * 100) / 100),
    language,
  };
}

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  const result = await transcribeAudioDetailed(audioBlob);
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
