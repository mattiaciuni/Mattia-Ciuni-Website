import { site } from "@/lib/site";
import { latestOf, localizedAlternates, urlsetXml, type SitemapUrl } from "@/lib/sitemap";
import { posts } from "@/lib/posts";
import { notes } from "@/lib/notes";
import { LOCALES } from "@/lib/i18n";
import { cmsPages, pageLocales } from "@/lib/cms-pages";
// Dal registro **pubblico**, cioe' quello che include i file del pannello: le
// pagine dei ruoli le genera `generateStaticParams` da questa stessa lista, e
// una sitemap che legge il registry in codice si trova una pagina per ruolo che
// non elenca, il giorno in cui un ruolo viene pubblicato dal pannello.
import { openJobs as publicCareerJobs } from "@/lib/careers/jobs-public";
import { voiceNotes, voiceNotesAlternates, voiceNotesForLocale, voiceNotesIndexable } from "@/lib/voice-notes";
import { canonicalProfileImage } from "@/lib/identity-registry";

export const dynamic = "force-static";

// Identity migration and Anyone rebrand: the home, about and work surfaces changed on this date.
const IDENTITY_LASTMOD = "2026-12-29";
// Accessibility and AI transparency pages were completed and localized on this date.
const TRUST_LASTMOD = "2026-12-28";

const LOCALIZED_SECTIONS = ["about", "work", "thoughts", "notes", "feedback", "privacy", "terms", "cookies", "legal", "newsletter", "link", "voice-notes", "videos", "careers", "accessibility", "ai-transparency", "mcp", "intelligence", "api", "dataset", "graph", "sparql"];
const LOCALIZED_WORK = ["anyone", "archive"];
const LOCALIZABLE_PATHS = new Set<string>(["/", ...LOCALIZED_SECTIONS.map((path) => `/${path}/`), ...LOCALIZED_WORK.map((path) => `/work/${path}/`)]);

function withAlternates(base: string, urls: SitemapUrl[]): SitemapUrl[] {
  return urls.map((url) => {
    if (url.alternates?.length) return url;
    const pathname = url.loc.replace(base, "") || "/";
    const match = /^\/(en|it|fr|es|de)(\/.*)?$/.exec(pathname);
    const basePath = match ? match[2] || "/" : pathname;
    if (basePath === "/voice-notes/") return { ...url, alternates: Object.entries(voiceNotesAlternates()).map(([hreflang, path]) => ({ hreflang, href: `${base}${path}` })) };
    return LOCALIZABLE_PATHS.has(basePath) ? { ...url, alternates: localizedAlternates(base, basePath) } : url;
  });
}

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  // Le sitemap figlie dei contenuti portano articoli, note e feedback in ogni
  // lingua; qui restano le pagine di struttura e i loro equivalenti localizzati.
  // I ruoli Careers restano fuori dai flussi applicativi: hanno `noindex`.
  const localized: SitemapUrl[] = LOCALES.flatMap((locale) => [
    { loc: `${base}/${locale}/`, lastmod: IDENTITY_LASTMOD, changeFrequency: "monthly", priority: "0.9" },
    ...LOCALIZED_SECTIONS.filter((path) => path !== "voice-notes" || voiceNotesIndexable(locale)).map((path) => ({
      loc: `${base}/${locale}/${path}/`,
      lastmod: path === "voice-notes" ? latestOf(voiceNotesForLocale(locale).map((note) => note.date)) : path === "accessibility" || path === "ai-transparency" ? TRUST_LASTMOD : path === "about" || path === "work" ? IDENTITY_LASTMOD : "2026-09-22",
      changeFrequency: "monthly",
      priority: "0.6",
    })),
    ...LOCALIZED_WORK.map((rawPath) => ({
      loc: `${base}/${locale}/work/${rawPath.toLowerCase()}/`,
      lastmod: IDENTITY_LASTMOD,
      changeFrequency: "monthly",
      priority: "0.7",
    })),
    ...publicCareerJobs().map((job) => ({
      loc: `${base}/${locale}/careers/${job.slug}/`,
      lastmod: "2026-09-23",
      changeFrequency: "weekly",
      priority: job.status === "open" ? "0.8" : "0.5",
    })),
    // Pagine create dal pannello. `noindex` le esclude di proposito: dichiarare
    // in sitemap una pagina che chiede di non essere indicizzata e' un segnale
    // contraddittorio, e i motori scelgono quasi sempre di fidarsi del primo.
    ...cmsPages
      .filter((page) => !page.noindex && pageLocales(page).includes(locale as (typeof LOCALES)[number]))
      .map((page) => ({
        loc: `${base}/${locale}/p/${page.slug}/`,
        lastmod: page.updated ?? page.date ?? "2026-09-25",
        changeFrequency: "monthly",
        priority: "0.6",
      })),
  ]);

  const urls: SitemapUrl[] = [
    {
      loc: `${base}/`,
      // La home cambia quando cambia quello che elenca e con la migrazione di identita'.
      lastmod: latestOf([...posts.map((p) => p.updated ?? p.date), ...notes.map((n) => n.date), IDENTITY_LASTMOD]),
      changeFrequency: "monthly",
      priority: "1.0",
    },
    { loc: `${base}/about/`, lastmod: IDENTITY_LASTMOD, changeFrequency: "monthly", priority: "0.8", images: [{ loc: canonicalProfileImage.url, title: "Mattia Ciuni — official profile photograph", caption: canonicalProfileImage.caption }] },
    { loc: `${base}/work/`, lastmod: IDENTITY_LASTMOD, changeFrequency: "monthly", priority: "0.8" },
    { loc: `${base}/work/anyone/`, lastmod: IDENTITY_LASTMOD, changeFrequency: "monthly", priority: "0.8" },
    { loc: `${base}/work/archive/`, lastmod: IDENTITY_LASTMOD, changeFrequency: "monthly", priority: "0.7" },
    ...["mcp", "intelligence", "api", "dataset", "graph", "sparql", "support"].map((path) => ({
      loc: `${base}/${path}/`,
      lastmod: path === "support" ? "2026-12-29" : IDENTITY_LASTMOD,
      changeFrequency: "monthly" as const,
      priority: "0.6",
    })),
    ...(voiceNotesIndexable() ? [{ loc: `${base}/voice-notes/`, lastmod: latestOf(voiceNotes.map((note) => note.date)), changeFrequency: "monthly", priority: "0.5" }] : []),
    { loc: `${base}/videos/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/cookies/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/legal/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/link/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/newsletter/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/privacy/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/terms/`, lastmod: "2026-09-21", changeFrequency: "monthly", priority: "0.5" },
    { loc: `${base}/careers/`, lastmod: "2026-09-23", changeFrequency: "monthly", priority: "0.7" },
    ...publicCareerJobs().map((job) => ({
      loc: `${base}/careers/${job.slug}/`,
      lastmod: "2026-09-23",
      changeFrequency: "weekly",
      priority: job.status === "open" ? "0.8" : "0.5",
    })),
    ...["accessibility", "ai-transparency"].map((path) => ({
      loc: `${base}/${path}/`,
      lastmod: TRUST_LASTMOD,
      changeFrequency: "monthly",
      priority: "0.5",
    })),
    ...localized,
  ];

  const xml = urlsetXml(withAlternates(base, urls));
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
