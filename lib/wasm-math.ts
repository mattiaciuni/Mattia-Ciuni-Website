// A tiny WebAssembly module (hand-assembled, no toolchain) exporting mix32.
// It is decoded and compiled synchronously when the browser supports it; every
// caller also has a pure-JS fallback so the site never depends on WASM.
const WASM_BASE64 = "AGFzbQEAAAABBgFgAX8BfwMCAQAHCQEFbWl4MzIAAAoMAQoAIABBH2xBB2oL";

let wasmMix32: ((value: number) => number) | null = null;
try {
  const bytes = Uint8Array.from(atob(WASM_BASE64), (char) => char.charCodeAt(0));
  const wasmModule = new WebAssembly.Module(bytes);
  const instance = new WebAssembly.Instance(wasmModule) as { exports: { mix32: (value: number) => number } };
  wasmMix32 = (value: number) => instance.exports.mix32(value | 0) | 0;
} catch {
  wasmMix32 = null;
}

export function mix32(value: number): number {
  if (wasmMix32) return wasmMix32(value);
  // JS fallback with the same shape.
  return ((value | 0) * 31 + 7) | 0;
}

export const wasmAvailable = wasmMix32 !== null;