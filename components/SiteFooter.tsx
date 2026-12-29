"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ForAICard } from "@/components/ForAICard";
import ViewSwitch from "@/components/ViewSwitch";
import { BRAND } from "@/lib/brand";
import { SpotifyIcon, YoutubeIcon, ArrowUpRightIcon } from "@/components/ui/static-icons";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
// Ambient motion toggle hidden site-wide while background dots are paused (kept for later).
// import { AmbientToggle } from "@/components/AmbientToggle";
import { DottedLogo } from "@/components/DottedLogo";
import { copy, isLocale, type Locale } from "@/lib/i18n";
import { cmsPageIndex } from "@/lib/generated/cms-copy";
import { site } from "@/lib/site";

const trustLabels: Record<Locale, { accessibility: string; ai: string }> = {
  en: { accessibility: "Accessibility", ai: "AI transparency" },
  it: { accessibility: "Accessibilità", ai: "Trasparenza AI" },
  fr: { accessibility: "Accessibilité", ai: "Transparence IA" },
  es: { accessibility: "Accesibilidad", ai: "Transparencia IA" },
  de: { accessibility: "Barrierefreiheit", ai: "KI-Transparenz" },
};

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  // /link è una pagina per i link in bio: vive fuori dal sito, si apre da un
  // profilo social e deve finire sopra la piega. Le navigazioni del footer
  // sarebbero una seconda lista di link sotto la lista di link.
  if (pathname?.startsWith("/link")) return null;
  const candidate = pathname?.split("/")[1] || "";
  const locale: Locale = isLocale(candidate) ? candidate : "en";
  const text = copy[locale];
  const prefix = locale === "en" ? "" : `/${locale}`;
  const href = (path: string) => `${prefix}${path}`;
  // Le sezioni esistenti hanno una forma senza prefisso per l'inglese, e il
  // footer la usa. Le pagine create dal pannello esistono **solo** sotto
  // `/<lingua>/p/<slug>/`, quindi per loro il prefisso va sempre: senza, il
  // footer linkerebbe una pagina che nessun deploy genera.
  const hrefAlways = (path: string) => `/${locale}${path}`;
  return (
    <footer className="mx-auto max-w-[692px] px-6 pb-10">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-gray-300 pt-8 text-gray-1000">
        <span className="whitespace-nowrap">© 2026 Mattia Ciuni, Founder &amp; CEO of <a href={BRAND.website} className="article-underline">Anyone</a>. Building intelligence. Staying human.</span>
      </div>
      {/*
        I due canali che non stavano in nessun'altra pagina: i video su YouTube
        e il podcast su Spotify. Stanno nel footer perché il piè di pagina è
        l'unico posto che ogni indirizzo del sito condivide, ed è quello che i
        crawler (e i controlli dei tool SEO) leggono per capire dove si trova
        questa persona.
      */}
      <nav aria-label="Channels" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-1000">
        <a href={site.social.youtube} rel="me noopener noreferrer" className="footer-micro-link inline-flex items-center gap-1.5">
          <YoutubeIcon size={15} className="shrink-0" aria-hidden="true" /> YouTube
        </a>
        <a href={site.social.spotify} rel="me noopener noreferrer" className="footer-micro-link inline-flex items-center gap-1.5">
          <SpotifyIcon size={15} className="shrink-0" aria-hidden="true" /> Spotify
        </a>
      </nav>
      <nav aria-label="Site" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href={href("/about/")} className="footer-micro-link">{text.about}</Link>
        <Link href={href("/work/")} className="footer-micro-link">{text.work}</Link>
        <Link href={href("/thoughts/")} className="footer-micro-link">{text.thoughts}</Link>
        <Link href={href("/notes/")} className="footer-micro-link">{text.notes}</Link>
        <Link href={href("/feedback/")} className="footer-micro-link">{text.feedback}</Link>
        <Link href={href("/careers/")} className="footer-micro-link">{text.careers}</Link>
        {/* Pagine create dal pannello. Una pagina che esiste solo nella sitemap
            ma in nessun link interno e' un'orfana: si puo' trovare, ma non
            raggiungere navigando, e il link check la segnala come mancante. Il
            footer le elenca perche' e' l'unica lista che cresce da sola quando
            dal pannello nasce una pagina. */}
        {cmsPageIndex
          .filter((page) => !page.noindex && page.locales.includes(locale))
          .map((page) => (
            <Link key={page.slug} href={hrefAlways(`/p/${page.slug}/`)} className="footer-micro-link">{page.title}</Link>
          ))}
      </nav>
      <nav aria-label="Legal" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href={href("/privacy/")} className="footer-micro-link">{text.privacy}</Link>
        <Link href={href("/terms/")} className="footer-micro-link">{text.terms}</Link>
        <Link href={href("/cookies/")} className="footer-micro-link">{text.cookies}</Link>
        <Link href={href("/legal/")} className="footer-micro-link">{text.legal}</Link>
        <Link href={href("/accessibility/")} className="footer-micro-link">{trustLabels[locale].accessibility}</Link>
        <Link href={href("/ai-transparency/")} className="footer-micro-link">{trustLabels[locale].ai}</Link>
      </nav>
      <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-gray-1000">
        <ViewSwitch />
        <LanguageSwitcher currentLocale={locale} label={text.language} />
        <ThemeToggle />
        <a href="/feed.xml" className="footer-micro-link inline-flex items-center gap-1.5">
          {text.feed} <ArrowUpRightIcon size={15} className="inline-flex shrink-0" />
        </a>
        <ForAICard />
        {/* Ambient motion toggle hidden site-wide while background dots are paused (kept for later). */}
        {/* <span aria-hidden="true" className="text-gray-400">·</span> */}
        {/* <AmbientToggle locale={locale} /> */}
      </div>
      <DottedLogo className="mx-auto mt-16" />
    </footer>
  );
}
