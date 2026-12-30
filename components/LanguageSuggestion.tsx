"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics";
import { LANGUAGE_STORAGE_KEY, LOCALES, localeMeta, localizedPath, type Locale } from "@/lib/i18n";

const STORAGE_KEY = LANGUAGE_STORAGE_KEY;
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;
const COUNTRY_TO_LOCALE: Record<string, Locale> = {
  IT: "it", FR: "fr", ES: "es", DE: "de", AT: "de", CH: "de", BE: "fr", LU: "fr",
};
const LANGUAGE_TO_LOCALE: Record<string, Locale> = { en: "en", it: "it", fr: "fr", es: "es", de: "de" };

function localeFromPath(pathname: string): Locale {
  const candidate = pathname.split("/")[1];
  return LOCALES.includes(candidate as Locale) ? (candidate as Locale) : "en";
}

function hasLocalePrefix(pathname: string): boolean {
  return LOCALES.includes((pathname.split("/")[1] || "") as Locale);
}

function pathForLocale(locale: Locale, pathname: string, search: string) {
  const current = localeFromPath(pathname);
  const bare = current === "en" ? pathname : pathname.replace(new RegExp(`^/${current}(?=/|$)`), "") || "/";
  const destination = locale === "en" ? bare || "/" : localizedPath(locale, bare || "/");
  return `${destination}${search}`;
}

export function LanguageSuggestion() {
  const [suggested, setSuggested] = useState<Locale | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [consent, setConsent] = useState<"unset" | "accepted" | "declined">("unset");
  const pathname = usePathname() || "/";
  const current = useMemo(() => localeFromPath(pathname), [pathname]);

  // The static export is corrected after build; keep the live document in sync
  // during development and client-side navigation as well.
  useEffect(() => {
    document.documentElement.lang = current;
  }, [current]);

  useEffect(() => {
    if (window.location.pathname.startsWith("/admin") || window.location.pathname.includes("/careers/") && window.location.pathname.endsWith("/apply/")) return;
    const readConsent = () => {
      const value = window.localStorage.getItem("mattia-ciuni-analytics-consent");
      setConsent(value === "accepted" || value === "declined" ? value : "unset");
    };
    readConsent();
    window.addEventListener("storage", readConsent);
    window.addEventListener("mattia-analytics-consent", readConsent);
    return () => {
      window.removeEventListener("storage", readConsent);
      window.removeEventListener("mattia-analytics-consent", readConsent);
    };
  }, []);

  useEffect(() => {
    if (consent === "unset" || window.location.pathname.startsWith("/admin") || (window.location.pathname.includes("/careers/") && window.location.pathname.endsWith("/apply/"))) return;

    // A locale in the URL is authoritative. Never let a stored country/browser
    // preference move an explicitly localized page back to another language.
    if (hasLocalePrefix(window.location.pathname)) return;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const remembered = JSON.parse(saved) as { locale?: Locale; dismissedAt?: number };
        if (remembered.dismissedAt && Date.now() - remembered.dismissedAt < DISMISS_MS) return;
      } catch {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    }

    const browserLocale = LANGUAGE_TO_LOCALE[navigator.language.slice(0, 2).toLowerCase()];
    const fallback = browserLocale || "en";
    fetch("/api/locale", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { country?: string } | null) => {
        const countryLocale = data?.country ? COUNTRY_TO_LOCALE[data.country.toUpperCase()] : undefined;
        const detected = countryLocale || browserLocale || "en";
        // Detection is advisory only. Language changes happen after an
        // explicit click, never as a surprise redirect.
        setSuggested(detected);
      })
      .catch(() => setSuggested(fallback));
  }, [consent]);

  useEffect(() => {
    if (consent === "unset" || typeof window === "undefined") return;
    const browserLocale = LANGUAGE_TO_LOCALE[navigator.language.slice(0, 2).toLowerCase()] || "en";
    track("language_suggestion_ready", { consent_state: consent, browser_locale: browserLocale });
  }, [consent]);

  if (consent === "unset" || !suggested || suggested === current || dismissed || typeof window === "undefined") return null;

  const from = localeMeta[current];
  const to = localeMeta[suggested];
  const prompt = current === "it"
    ? { heading: "Lingua", body: "Visualizzare il sito in", action: `Passa a ${to.native}`, dismiss: "Chiudi suggerimento lingua" }
    : { heading: "Language", body: "View this site in", action: `Switch to ${to.native}`, dismiss: "Dismiss language suggestion" };

  function remember(locale: Locale = current) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ locale, dismissedAt: Date.now() }));
  }

  function dismissSuggestion() {
    setDismissed(true);
    remember(current);
    track("language_suggestion_dismiss", { from_locale: current, suggested_locale: suggested });
  }

  return (
    <aside data-language-suggestion="" className="fixed bottom-3 left-2 right-2 z-[9999] mx-auto max-w-sm rounded-xl border px-bd-sky-30 bg-preview-bg/95 font-pixel shadow-sm backdrop-blur-lg sm:left-auto sm:right-3 sm:mx-0" aria-label={prompt.heading}>
      <div className="flex items-center gap-2.5 px-3 py-2.5 pr-8">
        <div className="flex shrink-0 items-center -space-x-1" aria-hidden="true">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gray-100">
            <Image src={`/flags/${from.country.toLowerCase()}.svg`} alt={from.label} className="language-flag" width={20} height={20} unoptimized />
          </span>
          <span className="flex h-5 w-5 items-center justify-center rounded-full border border-white/70 bg-gray-100">
            <Image src={`/flags/${to.country.toLowerCase()}.svg`} alt={to.label} className="language-flag" width={20} height={20} unoptimized />
          </span>
        </div>
        <p className="m-0 text-[10px] leading-tight px-t-ink-60 px-d-t-sky-60">
          <span className="block text-[10px] font-semibold leading-tight px-t-ink px-d-t-sky">{prompt.heading}</span>
          {prompt.body} <strong className="font-semibold px-t-ink px-d-t-sky">{to.native}</strong>?
        </p>
      </div>
      <div className="flex items-center justify-end border-t px-bd-sky-20 px-3 py-1.5">
        <a href={pathForLocale(suggested, window.location.pathname, window.location.search)} onClick={() => { remember(suggested); track("language_suggestion_switch", { from_locale: current, to_locale: suggested }); }} className="rounded-full px-b-ink px-3 py-1 text-[9px] leading-none text-white transition-colors px-h-b-deep focus-visible:outline-2 focus-visible:outline-offset-2 px-fv-o-sky">{prompt.action}</a>
      </div>
      <button type="button" onClick={dismissSuggestion} aria-label={prompt.dismiss} className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-[11px] leading-none px-t-ink-60 transition-colors px-h-t-ink focus-visible:outline-2 focus-visible:outline-offset-2 px-fv-o-sky px-d-t-sky-60">
        <span aria-hidden="true" className="leading-none">×</span>
      </button>
    </aside>
  );
}
