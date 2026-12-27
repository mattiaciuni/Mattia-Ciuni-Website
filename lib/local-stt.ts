let transcriber: any = null;
let loadingPromise: Promise<any> | null = null;

export async function loadSTT(onProgress?: (pct: number, status: string) => void): Promise<boolean> {
  if (transcriber) return true;
  if (loadingPromise) {
    await loadingPromise;
    return !!transcriber;
  }
  loadingPromise = (async () => {
    try {
      const { pipeline, env } = await import("@xenova/transformers");
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.wasmPaths = "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/";
      }
      const t = await pipeline("automatic-speech-recognition", "Xenova/whisper-tiny", {
        progress_callback: (data: any) => {
          if (data?.progress != null) onProgress?.(Math.round(data.progress), data.status || "downloading");
        },
      });
      transcriber = t;
      return t;
    } catch (e) {
      transcriber = null;
      return null;
    }
  })();
  const result = await loadingPromise;
  loadingPromise = null;
  return !!result;
}

export function isSTTLoaded(): boolean {
  return !!transcriber;
}

export async function transcribeAudio(audioBlob: Blob): Promise<string> {
  if (!transcriber) throw new Error("stt_not_loaded");
  const result = await transcriber(audioBlob, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: false });
  return typeof result === "string" ? result : result?.text || "";
}

export function unloadSTT() {
  transcriber = null;
  loadingPromise = null;
}
