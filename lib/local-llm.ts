/**
 * Local language model runtime (Transformers.js / ONNX WASM).
 *
 * Nothing here runs until the visitor consents to a download: the brain is
 * visible on every page and must never trigger a heavy initialisation.
 *
 * The pipeline is reused across pages (module scope) and generation is
 * cancellable: an aborted request throws `model_aborted` and stops decoding.
 */

import { DEFAULT_MODEL_ID, getModelById } from "./model-registry";
import { clearCachedModel, withModelLock } from "./model-cache";

export type LLMStatus = "idle" | "loading" | "ready" | "error" | "downloading";

export type ProgressCallback = (pct: number, status: string) => void;

type Pipeline = (input: string, options: Record<string, unknown>) => Promise<unknown>;

let pipeline: Pipeline | null = null;
let tokenizer: { apply_chat_template?: (messages: unknown, options: unknown) => string } | null = null;
let loadingPromise: Promise<boolean> | null = null;
let currentModelId = DEFAULT_MODEL_ID;
let lastLoadMs: number | null = null;

export function getLoadedModelId(): string {
  return currentModelId;
}

export function getLastLoadMs(): number | null {
  return lastLoadMs;
}

export function isLLMLoaded(): boolean {
  return !!pipeline;
}

export async function loadLLM(onProgress?: ProgressCallback, modelId?: string): Promise<boolean> {
  if (modelId && modelId !== currentModelId) {
    pipeline = null;
    tokenizer = null;
    loadingPromise = null;
    currentModelId = modelId;
  }
  if (pipeline) return true;
  if (loadingPromise) return loadingPromise;

  loadingPromise = withModelLock(`llm:${currentModelId}`, async () => {
    // Another tab may have finished the download while this one waited.
    if (pipeline) return true;
    const started = Date.now();
    const attempt = async (retry: boolean): Promise<boolean> => {
    try {
      const { pipeline: createPipeline, env } = await import("@xenova/transformers");
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends?.onnx?.wasm) {
        // Static export: the WASM runtime comes from the CDN, the weights are cached locally.
        env.backends.onnx.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/";
      }
      onProgress?.(0, "downloading");
      const generator = (await createPipeline("text-generation", currentModelId, {
        quantized: true,
        progress_callback: (data: { progress?: number; status?: string }) => {
          if (data?.progress != null) onProgress?.(Math.round(data.progress), data.status || "downloading");
        },
      })) as unknown as Pipeline & { tokenizer?: typeof tokenizer };
      pipeline = generator;
      tokenizer = (generator as { tokenizer?: typeof tokenizer }).tokenizer ?? null;
      lastLoadMs = Date.now() - started;
      onProgress?.(100, "ready");
      return true;
    } catch (error) {
      pipeline = null;
      tokenizer = null;
      // A first failure is usually an interrupted or corrupted download: drop
      // only this model's cached files and try one more time.
      if (!retry && (await clearCachedModel(currentModelId)) > 0) return attempt(true);
      const model = getModelById(currentModelId);
      onProgress?.(0, `error: ${model ? model.name : currentModelId} — ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
    };
    try {
      return await attempt(false);
    } finally {
      loadingPromise = null;
    }
  });

  return loadingPromise;
}

/** Build the chat prompt for the loaded tokenizer, falling back to ChatML. */
function chatPrompt(messages: { role: string; content: string }[]): string {
  if (tokenizer?.apply_chat_template) {
    try {
      return tokenizer.apply_chat_template(messages, { tokenize: false, add_generation_prompt: true }) as string;
    } catch {
      /* fall through to ChatML */
    }
  }
  return (
    messages.map((message) => `<|im_start|>${message.role}\n${message.content}<|im_end|>`).join("\n") +
    "\n<|im_start|>assistant\n"
  );
}

export type GenerationOptions = {
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  onToken?: (text: string) => void;
};

/**
 * Generate a completion from chat messages. Streams partial text through
 * `onToken` (the full text so far, not a delta) and honours `AbortSignal`.
 */
export async function generateChat(
  messages: { role: string; content: string }[],
  options: GenerationOptions = {},
): Promise<string> {
  if (!pipeline) throw new Error("model_not_loaded");
  const { maxTokens = 160, temperature = 0.2, signal, onToken } = options;
  if (signal?.aborted) throw new Error("model_aborted");
  const prompt = chatPrompt(messages);

  let latest = "";
  const abortHandler = () => {
    /* the pipeline cannot be interrupted mid-token: the check below stops the next step */
  };
  signal?.addEventListener("abort", abortHandler);

  const out = await pipeline(prompt, {
    max_new_tokens: maxTokens,
    do_sample: temperature > 0.05,
    temperature,
    top_p: 0.9,
    repetition_penalty: 1.12,
    callback_function: (beams: Array<{ generated_text?: string }>) => {
      if (signal?.aborted) throw new Error("model_aborted");
      const text = beams?.[0]?.generated_text ?? "";
      if (text && text !== latest) {
        latest = text;
        onToken?.(text);
      }
    },
  });
  signal?.removeEventListener("abort", abortHandler);

  const raw = Array.isArray(out)
    ? ((out[0] as { generated_text?: string })?.generated_text ?? "")
    : ((out as { generated_text?: string })?.generated_text ?? "");
  if (signal?.aborted) throw new Error("model_aborted");
  return typeof raw === "string" ? raw : String(raw);
}

export function unloadLLM() {
  pipeline = null;
  tokenizer = null;
  loadingPromise = null;
  lastLoadMs = null;
}
