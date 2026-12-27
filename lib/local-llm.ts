export type LLMStatus = "idle" | "loading" | "ready" | "error" | "downloading";

export type ProgressCallback = (pct: number, status: string) => void;

let pipeline: any = null;
let loadingPromise: Promise<any> | null = null;
let currentModelId = "Xenova/TinyLlama-1.1B-Chat-v1.0";

export async function loadLLM(onProgress?: ProgressCallback, modelId?: string): Promise<boolean> {
  if (modelId && modelId !== currentModelId) {
    pipeline = null;
    loadingPromise = null;
    currentModelId = modelId;
  }
  if (pipeline) return true;
  if (loadingPromise) {
    await loadingPromise;
    return !!pipeline;
  }
  loadingPromise = (async () => {
    try {
      const { pipeline: createPipeline, env } = await import("@xenova/transformers");
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      // Load WASM from CDN since static export has no node_modules
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/";
      }
      onProgress?.(0, "downloading model...");
      const p = await createPipeline("text-generation", currentModelId, {
        progress_callback: (data: any) => {
          if (data?.progress != null) onProgress?.(Math.round(data.progress), data.status || "downloading");
        },
      });
      pipeline = p;
      onProgress?.(100, "ready");
      return p;
    } catch (e) {
      onProgress?.(0, "error: " + (e instanceof Error ? e.message : String(e)));
      pipeline = null;
      return null;
    }
  })();
  const result = await loadingPromise;
  loadingPromise = null;
  return !!result;
}

export function isLLMLoaded(): boolean {
  return !!pipeline;
}

export async function generateText(
  prompt: string,
  onToken?: (token: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (!pipeline) throw new Error("model_not_loaded");
  const out = await pipeline(prompt, {
    max_new_tokens: 200,
    temperature: 0.2,
    do_sample: false,
    callback_function: (beams: any) => {
      if (signal?.aborted) throw new Error("aborted");
      const t = beams?.[0]?.output_text || beams?.[0]?.generated_text || "";
      if (t && onToken) onToken(t);
    },
  });
  const text = Array.isArray(out) ? out[0]?.generated_text ?? out[0]?.text ?? "" : out?.generated_text ?? out?.text ?? "";
  return typeof text === "string" ? text : String(text);
}

export function unloadLLM() {
  pipeline = null;
  loadingPromise = null;
}