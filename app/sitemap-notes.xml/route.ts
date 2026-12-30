import { site } from "@/lib/site";
import { notes } from "@/lib/notes";
import { LOCALES } from "@/lib/i18n";
import { latestOf, localizedAlternates, urlsetXml, type SitemapUrl } from "@/lib/sitemap";

export const dynamic = "force-static";

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const urls: SitemapUrl[] = [
    {
      loc: `${base}/notes/`,
      // L'indice cambia quando cambia la nota più recente.
      lastmod: latestOf(notes.map((n) => n.date)),
      changeFrequency: "monthly",
      priority: "0.6",
      alternates: localizedAlternates(base, "/notes/"),
    },
    ...notes.map((n) => ({
      loc: `${base}/notes/${n.slug}/`,
      lastmod: n.date,
      changeFrequency: "monthly",
      priority: "0.6",
      alternates: localizedAlternates(base, `/notes/${n.slug}/`),
    })),
    ...LOCALES.flatMap((locale) =>
      notes.map((n) => {
        const path = `/notes/${n.slug}/`;
        return {
          loc: `${base}/${locale}${path}`,
          lastmod: n.date,
          changeFrequency: "monthly",
          priority: "0.6",
          alternates: localizedAlternates(base, path),
        };
      }),
    ),
  ];
  const xml = urlsetXml(urls);
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
