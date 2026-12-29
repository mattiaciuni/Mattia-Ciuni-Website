/**
 * Mapping from a Human View path to its dedicated AI View document.
 * AI View pages are static, pure semantic HTML generated at build time from the
 * same source registries as the human pages (`scripts/gen-ai-view.mts`).
 */
const LOCALES = ["en", "it", "fr", "es", "de"];

export function basePath(pathname: string): string {
  const clean = (pathname || "/").replace(/\/+$/, "") || "/";
  const parts = clean.split("/").filter(Boolean);
  if (parts.length && LOCALES.includes(parts[0])) {
    const rest = parts.slice(1).join("/");
    return rest ? `/${rest}` : "/";
  }
  return clean;
}

export function aiPathFor(pathname: string): string {
  const p = basePath(pathname);
  if (p === "/") return "/ai/";
  if (p === "/about") return "/ai/about/";
  if (p === "/thoughts") return "/ai/articles/";
  if (p.startsWith("/thoughts/")) return `/ai/articles/${p.slice("/thoughts/".length)}/`;
  if (p === "/notes") return "/ai/notes/";
  if (p.startsWith("/notes/")) return `/ai/notes/${p.slice("/notes/".length)}/`;
  if (p === "/feedback") return "/ai/feedback/";
  if (p.startsWith("/feedback/")) return "/ai/feedback/";
  if (p === "/work" || p.startsWith("/work/")) return "/ai/work/";
  return "/ai/";
}

export function markdownCardFor(pathname: string): string {
  const raw = (pathname || "/").replace(/\/+$/, "") || "/";
  const p = basePath(pathname);
  // CMS pages exist only under their localized path (`/<locale>/p/<slug>/`),
  // so their card keeps the locale prefix (`/en/p/press.md`).
  if (p.startsWith("/p/")) return `${raw}.md`;
  return p === "/" ? "/index.md" : `${p}.md`;
}
