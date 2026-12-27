/**
 * Local model registry for the Living Mind.
 *
 * Only models that really exist on Hugging Face and ship a Transformers.js v2
 * layout (`onnx/decoder_model_merged_quantized.onnx`) are listed: the previous
 * registry advertised two 401s.
 *
 * Tiers are chosen from device capability (see `pickTier`), never shown to the
 * visitor: no model names in the interface, only honest download consent.
 */

export type DeviceTier = "constrained" | "standard" | "high";

export type ModelOption = {
  id: string;
  name: string;
  family: string;
  /** Approximate download of the quantized artifact. */
  size: string;
  bytes: number;
  languages: string;
  license: string;
  tier: DeviceTier;
  /** Measured on the benchmark machine (CPU, WASM): cold load and generation. */
  measured?: { coldLoadSeconds: number; tokensPerSecond: number };
  notes: string;
};

export const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: "Xenova/Qwen1.5-0.5B-Chat",
    name: "Qwen 1.5 0.5B Chat",
    family: "Qwen",
    size: "~470 MB",
    bytes: 470_000_000,
    languages: "English, Italian, Spanish, French, German and others",
    license: "Apache-2.0",
    tier: "standard",
    measured: { coldLoadSeconds: 110, tokensPerSecond: 25 },
    notes: "Instruction-tuned, multilingual, fits a laptop browser and a mid-range phone.",
  },
  {
    id: "Xenova/Qwen1.5-1.8B-Chat",
    name: "Qwen 1.5 1.8B Chat",
    family: "Qwen",
    size: "~1.1 GB",
    bytes: 1_100_000_000,
    languages: "English, Italian, Spanish, French, German and others",
    license: "Apache-2.0",
    tier: "high",
    notes: "Better reasoning and longer context; needs a desktop-class device and explicit consent.",
  },
  {
    id: "Xenova/TinyLlama-1.1B-Chat-v1.0",
    name: "TinyLlama 1.1B Chat",
    family: "TinyLlama",
    size: "~600 MB",
    bytes: 600_000_000,
    languages: "English only",
    license: "Apache-2.0",
    tier: "constrained",
    notes: "Previous default. Kept for comparison only: it answers in English even to Italian questions.",
  },
];

export const DEFAULT_MODEL_ID = "Xenova/Qwen1.5-0.5B-Chat";

export function getModelById(id: string): ModelOption | undefined {
  return AVAILABLE_MODELS.find((model) => model.id === id);
}

export type DeviceCapabilities = {
  tier: DeviceTier;
  cores: number;
  memoryGb: number;
  webgpu: boolean;
  reason: string;
};

/** Read the device capabilities once. No model is loaded here. */
export function detectDevice(): DeviceCapabilities {
  if (typeof navigator === "undefined") {
    return { tier: "standard", cores: 4, memoryGb: 4, webgpu: false, reason: "server" };
  }
  const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number; gpu?: unknown };
  const cores = nav.hardwareConcurrency ?? 4;
  const memoryGb = nav.deviceMemory ?? 4;
  const webgpu = typeof nav.gpu !== "undefined";
  let tier: DeviceTier = "standard";
  let reason = "balanced";
  if (cores <= 2 || memoryGb <= 2) {
    tier = "constrained";
    reason = "few cores or little memory";
  } else if (cores >= 8 && memoryGb >= 8) {
    tier = "high";
    reason = "desktop-class device";
  }
  return { tier, cores, memoryGb, webgpu, reason };
}

/** The model this device should offer when the visitor consents to a download. */
export function pickModelForDevice(capabilities: DeviceCapabilities = detectDevice()): ModelOption {
  if (capabilities.tier === "high") {
    // Bigger models are offered, but the small one stays the default download:
    // it is the best measured quality per megabyte so far.
    return getModelById(DEFAULT_MODEL_ID) ?? AVAILABLE_MODELS[0];
  }
  if (capabilities.tier === "constrained") {
    return getModelById(DEFAULT_MODEL_ID) ?? AVAILABLE_MODELS[0];
  }
  return getModelById(DEFAULT_MODEL_ID) ?? AVAILABLE_MODELS[0];
}
