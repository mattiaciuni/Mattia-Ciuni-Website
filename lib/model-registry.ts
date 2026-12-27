export type ModelOption = {
  id: string;
  name: string;
  family: string;
  size: string;
  languages: string;
  url: string;
};

export const AVAILABLE_MODELS: ModelOption[] = [
  { id: "Xenova/TinyLlama-1.1B-Chat-v1.0", name: "TinyLlama 1.1B", family: "TinyLlama", size: "~600MB", languages: "English", url: "Xenova/TinyLlama-1.1B-Chat-v1.0" },
  { id: "Xenova/Qwen2.5-0.5B-Instruct", name: "Qwen 2.5 0.5B", family: "Qwen", size: "~300MB", languages: "Multilingual", url: "Xenova/Qwen2.5-0.5B-Instruct" },
  { id: "Xenova/SmolLM2-360M-Instruct", name: "SmolLM2 360M", family: "SmolLM", size: "~200MB", languages: "Multilingual", url: "Xenova/SmolLM2-360M-Instruct" },
];

export function getModelById(id: string): ModelOption | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === id);
}