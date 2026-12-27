import Link from "next/link";
import { HistoryBackButton } from "@/components/HistoryBackButton";
import { ChevronRight } from "@/components/icons";
import { identityPages } from "@/lib/identity-pages";
import type { Locale } from "@/lib/i18n";

function hrefFor(locale: Locale, href: string) {
  if (href.startsWith("http") || locale === "en" || href.startsWith(`/${locale}/`)) return href;
  if (!href.startsWith("/")) return href;
  return `/${locale}${href}`;
}

export function ArchivePage({ locale }: { locale: Locale }) {
  const copy = identityPages[locale].archive;

  return (
    <main id="content" className="mx-auto max-w-[692px] px-6 py-12 leading-relaxed sm:py-24">
      <header className="mb-16 flex items-center gap-4 sm:mb-24">
        <HistoryBackButton fallbackHref={locale === "en" ? "/work/" : `/${locale}/work/`} fallbackLabel="Go back" />
        <span className="text-sm text-gray-1000">{copy.eyebrow}</span>
      </header>

      <section aria-labelledby="archive-title" className="mb-16 sm:mb-24">
        <h1 id="archive-title" className="max-w-[620px] font-serif text-4xl font-medium leading-tight text-gray-1200 sm:text-5xl">
          {copy.h1}
        </h1>
        <p className="mt-6 max-w-[600px] text-lg leading-relaxed text-text-paragraph">{copy.lead}</p>
      </section>

      {copy.entries.map((entry) => (
        <section key={entry.id} id={entry.id} aria-labelledby={`${entry.id}-title`} className="mb-14 border-t border-gray-300 pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id={`${entry.id}-title`} className="font-serif text-3xl font-medium">{entry.name}</h2>
            <span className="text-sm text-gray-1000">{entry.badge}</span>
          </div>
          <p className="mt-5 max-w-[600px] text-text-paragraph">{entry.body}</p>
          {entry.links.length > 0 ? (
            <ul className="mt-5 space-y-2">
              {entry.links.map((link) => (
                <li key={link.href}>
                  {link.external ? (
                    <a href={link.href} rel="noopener noreferrer" className="article-underline text-sm text-gray-1000">
                      {link.label} →
                    </a>
                  ) : (
                    <Link href={hrefFor(locale, link.href)} className="article-underline text-sm text-gray-1000">
                      {link.label} →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      <p className="max-w-[600px] border-t border-gray-300 pt-8 text-text-paragraph">{copy.closing}</p>

      <nav aria-label="Archive links" className="mt-10 border-t border-gray-300">
        {copy.links.map((link) => (
          <Link key={link.href} href={hrefFor(locale, link.href)} className="group flex items-baseline justify-between gap-4 border-b border-gray-300 py-4">
            <span className="font-serif text-lg">{link.label}</span>
            <ChevronRight className="h-4 w-4 self-center text-gray-1000 transition-transform group-hover:translate-x-1" />
          </Link>
        ))}
      </nav>
    </main>
  );
}
