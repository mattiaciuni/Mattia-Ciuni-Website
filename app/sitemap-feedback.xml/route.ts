import { site } from "@/lib/site";
import { feedback } from "@/lib/feedback";
import { LOCALES } from "@/lib/i18n";
import { latestOf, localizedAlternates, urlsetXml, type SitemapUrl } from "@/lib/sitemap";

export const dynamic = "force-static";

export async function GET() {
  const base = site.url.replace(/\/$/, "");
  const urls: SitemapUrl[] = [
    {
      loc: `${base}/feedback/`,
      lastmod: latestOf(feedback.map((f) => f.date)),
      changeFrequency: "monthly",
      priority: "0.6",
      alternates: localizedAlternates(base, "/feedback/"),
    },
    ...feedback.map((f) => ({
      loc: `${base}/feedback/${f.slug}/`,
      lastmod: f.date,
      changeFrequency: "monthly",
      priority: "0.6",
      alternates: localizedAlternates(base, `/feedback/${f.slug}/`),
    })),
    ...LOCALES.flatMap((locale) =>
      feedback.map((f) => {
        const path = `/feedback/${f.slug}/`;
        return {
          loc: `${base}/${locale}${path}`,
          lastmod: f.date,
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
