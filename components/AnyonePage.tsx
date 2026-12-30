import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { ChevronRight } from "@/components/icons";
import { identityPages } from "@/lib/identity-pages";
import { site } from "@/lib/site";
import { BRAND } from "@/lib/brand";
import { canonicalProfileImageUrl } from "@/lib/identity-registry";
import type { Locale } from "@/lib/i18n";

function hrefFor(locale: Locale, href: string) {
  if (href.startsWith("http") || locale === "en" || href.startsWith(`/${locale}/`)) return href;
  if (!href.startsWith("/")) return href;
  return `/${locale}${href}`;
}

export function AnyonePage({ locale }: { locale: Locale }) {
  const copy = identityPages[locale].project;
  const base = site.url.replace(/\/$/, "");

  return (
    <main id="content" className="mx-auto max-w-[692px] px-6 py-12 leading-relaxed sm:py-24">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": `${base}/#organization`,
            url: BRAND.website,
            logo: { "@type": "ImageObject", "@id": `${base}/#logo`, url: `${base}/logo.svg`, contentUrl: `${base}/logo.svg` },
            name: BRAND.name,
            alternateName: `${BRAND.name} — Intelligence Network`,
            description: copy.description,
            sameAs: [BRAND.website],
            slogan: BRAND.tagline,
            founder: { "@type": "Person", "@id": `${base}/#mattia-ciuni`, name: BRAND.founder, jobTitle: BRAND.role, image: canonicalProfileImageUrl, url: `${base}/` },
            knowsAbout: ["Intelligence Networks", "Human Intelligence Economy", "Human Knowledge Networks", "Human Agency", "Future of Work"],
          }),
        }}
      />
      <header className="mb-16 flex items-center gap-4 sm:mb-24">
        <HistoryBackButton fallbackHref={locale === "en" ? "/work/" : `/${locale}/work/`} fallbackLabel="Go back" />
        <span className="text-sm text-gray-1000">{copy.eyebrow}</span>
      </header>
      <p className="mb-10 font-serif text-xl font-semibold text-gray-1100">Building intelligence. Staying human.</p>
      <p className="mb-10 text-sm text-gray-1000">
        Official website: <a href={BRAND.website} className="article-underline">{BRAND.domain}</a>
      </p>

      <section aria-labelledby="anyone-title" className="mb-16 sm:mb-24">
        <h1 id="anyone-title" className="max-w-[620px] font-serif text-4xl font-semibold leading-tight text-gray-1200 sm:text-5xl">
          {copy.h1}
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">{copy.lead}</p>
        <p className="mt-5 max-w-[600px] text-sm text-gray-1000">{copy.status}</p>
      </section>

      {copy.sections.map((section, index) => (
        <section key={section.heading} aria-labelledby={`anyone-section-${index}`} className="mb-16 border-t border-gray-300 pt-8 sm:mb-24">
          <h2 id={`anyone-section-${index}`} className="mb-4 font-serif text-2xl font-semibold">{section.heading}</h2>
          <div className="space-y-4 text-text-paragraph">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph} className="m-0">{paragraph}</p>
            ))}
          </div>
        </section>
      ))}

      <nav aria-label={copy.linksHeading} className="border-t border-gray-300">
        <h2 className="pt-6 font-serif text-2xl font-semibold">{copy.linksHeading}</h2>
        {copy.links.map((link) => (
          <Link key={link.href} href={hrefFor(locale, link.href)} className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
            <span className="font-semibold font-serif text-lg">{link.label}</span>
            <ChevronRight className="h-4 w-4 self-center text-gray-1000" />
          </Link>
        ))}
        <a href={BRAND.website} className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
          <span className="font-semibold font-serif text-lg">Official website — {BRAND.domain}</span>
          <ChevronRight className="h-4 w-4 self-center text-gray-1000" />
        </a>
      </nav>
    </main>
  );
}
