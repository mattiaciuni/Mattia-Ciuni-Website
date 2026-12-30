export interface SitemapAlternate {
  hreflang: string;
  href: string;
}

export interface SitemapImage {
  loc: string;
  title?: string;
  caption?: string;
}

export interface SitemapUrl {
  loc: string;
  lastmod: string;
  changeFrequency: string;
  priority: string;
  alternates?: SitemapAlternate[];
  images?: SitemapImage[];
}

// Fallback per un sito senza contenuti (in pratica mai):
// una data troppo vecchia fa riscansire la pagina, troppo nuova è una bugia.
const LAUNCH = "2026-09-20";
const SITEMAP_LOCALES = ["en", "it", "fr", "es", "de"] as const;
const XHTML_NS = "http://www.w3.org/1999/xhtml";
const IMAGE_NS = "http://www.google.com/schemas/sitemap-image/1.1";
const XSL_HREF = "/sitemaps.xsl";

/**
 * Le pagine indice non hanno una data propria: cambiano quando cambiano i loro
 * contenuti, quindi la loro `lastmod` è la più recente fra quelle reali (date
 * degli articoli, `updated` quando c'è). Un sitemap che a ogni deploy dichiara
 * cambiate tutte le pagine è il caso in cui Google smette di credergli.
 */
export function latestOf(dates: Array<string | undefined>): string {
  const valid = dates
    .filter((date): date is string => !!date && /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  return valid.length ? valid[valid.length - 1] : LAUNCH;
}

/** Hreflang alternates for a page path that exists in every site language. */
export function localizedAlternates(base: string, path: string): SitemapAlternate[] {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return [
    ...SITEMAP_LOCALES.map((locale) => ({ hreflang: locale, href: `${base}/${locale}${clean}` })),
    { hreflang: "x-default", href: `${base}${clean}` },
  ];
}

/** Derive alternates from any canonical path, prefixed or not. */
export function alternatesForLoc(base: string, loc: string): SitemapAlternate[] {
  let pathname = loc.replace(base, "") || "/";
  const match = /^\/(en|it|fr|es|de)(\/.*)?$/.exec(pathname);
  if (match) pathname = match[2] || "/";
  if (!pathname.endsWith("/")) pathname += "/";
  return localizedAlternates(base, pathname);
}

function esc(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function xmlDocument(root: "urlset" | "sitemapindex", body: string): string {
  const namespaces =
    root === "urlset" ? ` xmlns="${"http://www.sitemaps.org/schemas/sitemap/0.9"}" xmlns:xhtml="${XHTML_NS}" xmlns:image="${IMAGE_NS}"` : ` xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`;
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<?xml-stylesheet type="text/xsl" href="${XSL_HREF}"?>\n` +
    `<${root}${namespaces}>\n` +
    `${body}\n` +
    `</${root}>\n`
  );
}

export function urlsetXml(urls: SitemapUrl[]): string {
  const body = urls
    .map((u) => {
      const lines = [
        `  <url>`,
        `    <loc>${esc(u.loc)}</loc>`,
        ...(u.alternates || []).map(
          (a) => `    <xhtml:link rel="alternate" hreflang="${esc(a.hreflang)}" href="${esc(a.href)}"/>`,
        ),
        `    <lastmod>${u.lastmod}</lastmod>`,
        `    <changefreq>${u.changeFrequency}</changefreq>`,
        `    <priority>${u.priority}</priority>`,
        ...(u.images || []).flatMap((image) => [
          `    <image:image>`,
          `      <image:loc>${esc(image.loc)}</image:loc>`,
          ...(image.title ? [`      <image:title>${esc(image.title)}</image:title>`] : []),
          ...(image.caption ? [`      <image:caption>${esc(image.caption)}</image:caption>`] : []),
          `    </image:image>`,
        ]),
        `  </url>`,
      ];
      return lines.join("\n");
    })
    .join("\n");
  return xmlDocument("urlset", body);
}

export function sitemapIndexXml(children: Array<{ loc: string; lastmod: string }>): string {
  const body = children
    .map(
      (c) =>
        `  <sitemap>\n` +
        `    <loc>${esc(c.loc)}</loc>\n` +
        `    <lastmod>${c.lastmod}</lastmod>\n` +
        `  </sitemap>`,
    )
    .join("\n");
  return xmlDocument("sitemapindex", body);
}
