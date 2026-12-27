export type PrivacyReport = {
  passed: boolean;
  violations: string[];
  checkedAt: number;
};

export function startPrivacyMonitor(): { stop: () => PrivacyReport } {
  const violations: string[] = [];
  const originalFetch = window.fetch;
  const originalXHR = window.XMLHttpRequest;

  // Intercept fetch
  window.fetch = async function (...args) {
    const url = typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
    // Allow: same-origin, rag index, embeddings, model downloads from HF/CDN
    const allowed = url.startsWith("/") || url.includes("huggingface.co") || url.includes("cdn.jsdelivr.net") || url.includes("localhost");
    if (!allowed) {
      violations.push(`fetch: ${url}`);
    }
    return originalFetch.apply(this, args as any);
  };

  return {
    stop: () => {
      window.fetch = originalFetch;
      return {
        passed: violations.length === 0,
        violations,
        checkedAt: Date.now(),
      };
    },
  };
}