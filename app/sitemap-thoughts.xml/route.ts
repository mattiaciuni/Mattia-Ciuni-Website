import { site } from "@/lib/site";
import { posts } from "@/lib/posts";
import { LOCALES } from "@/lib/i18n";
import { latestOf, localizedAlternates, urlsetXml, type SitemapUrl } from "@/lib/sitemap";

import { isSearchArchive } from "@/lib/seo";

export const dynamic = "force-static";

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const indexable = posts.filter((p) => !isSearchArchive(`/thoughts/${p.slug}/`));
  const urls: SitemapUrl[] = [
    {
      loc: `${base}/thoughts/`,
      // L'indice cambia quando cambia l'articolo più recente.
      lastmod: latestOf(indexable.map((p) => p.updated ?? p.date)),
      changeFrequency: "weekly",
      priority: "0.8",
      alternates: localizedAlternates(base, "/thoughts/"),
    },
    ...indexable.map((p) => ({
      loc: `${base}/thoughts/${p.slug}/`,
      lastmod: p.updated ?? p.date,
      changeFrequency: "monthly",
      priority: "0.7",
      alternates: localizedAlternates(base, `/thoughts/${p.slug}/`),
      images: [{ loc: `${base}/thoughts/${p.slug}/og.png`, title: p.title }],
    })),
    ...LOCALES.flatMap((locale) =>
      indexable.map((p) => {
        const path = `/thoughts/${p.slug}/`;
        return {
          loc: `${base}/${locale}${path}`,
          lastmod: p.updated ?? p.date,
          changeFrequency: "monthly",
          priority: "0.7",
          alternates: localizedAlternates(base, path),
          images: [{ loc: `${base}/thoughts/${p.slug}/og.png`, title: p.title }],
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
