"use client";

import Link from "next/link";
import { FormEvent, useRef, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/analytics";
import { newsletterCopy } from "@/lib/newsletter-copy";
import type { Locale } from "@/lib/i18n";
const SUBSCRIBED_KEY = "mattia-ciuni-newsletter-subscribed";
const subscribeToStorage = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const hasSubscribed = () => window.localStorage.getItem(SUBSCRIBED_KEY) === "1";
const hasNotSubscribed = () => false;

/**
 * Due modi di mostrare lo stesso form, una sola implementazione.
 *
 * `section` è la sezione della home e di `/newsletter`: titolo grande in serif,
 * form a pillola. `card` è la scheda di `/link`, dove la newsletter vive dentro
 * la stessa lista dei link, con la stessa riga di bordo arrotondato, perché lì
 * una sezione a tutta larghezza spezzerebbe il ritmo della pagina.
 *
 * Duplicare questo componente avrebbe significato duplicare la logica di invio,
 * il dedupe sull'email e l'evento di conversione: tre cose che è meglio avere in
 * un posto solo.
 * Default English copy: Every Sunday I send one email: what I shipped, what broke, what I decided and why.
 * Loading label: Subscribing... The success message is: Every Sunday, I&apos;ll send the honest version.
 */
export function NewsletterSection({ variant = "section", locale = "en", showHeading = true }: { variant?: "section" | "card"; locale?: Locale; showHeading?: boolean }) {
  const copy = newsletterCopy[locale];
  const privacyLabel = locale === "it" ? "Informativa privacy" : locale === "fr" ? "Politique de confidentialité" : locale === "es" ? "Política de privacidad" : locale === "de" ? "Datenschutzerklärung" : "Privacy policy";
  const [email, setEmail] = useState("");
  const [companyWebsite, setCompanyWebsite] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "success" | "error" | "duplicate">("idle");
  const [error, setError] = useState("");
  const [ignoreRemembered, setIgnoreRemembered] = useState(false);
  const remembered = useSyncExternalStore(subscribeToStorage, hasSubscribed, hasNotSubscribed);
  const displayState = !ignoreRemembered && remembered && state === "idle" ? "duplicate" : state;
  const isCard = variant === "card";
  // Dove sta il form: home e /newsletter sono la sezione, /link è la scheda.
  // Senza questo parametro i due punti di iscrizione si sommano in un numero
  // solo che non dice quale dei due funziona.
  const formLocation = isCard ? "link_card" : "section";
  const interactedFields = useRef(new Set<string>());

  function fieldFocus(field: string) {
    if (interactedFields.current.has(field)) return;
    interactedFields.current.add(field);
    track("form_field_interaction", { form_id: "newsletter", field, form_location: formLocation });
    track("form_start", { form_id: "newsletter", form_location: formLocation });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized)) {
      setState("error");
      setError(copy.error);
      track("form_error", { form_id: "newsletter", reason: "invalid_email", form_location: formLocation });
      track("newsletter_error", { reason: "invalid_email", form_location: formLocation });
      return;
    }

    setState("loading");
    setError("");
    track("form_submit", { form_id: "newsletter", form_location: formLocation });
    try {
      const params = new URLSearchParams(window.location.search);
      const referrer = document.referrer;
      const clickId = ["gclid", "gbraid", "wbraid", "fbclid", "ttclid", "msclkid", "li_fat_id"].find((key) => params.has(key));
      let source = params.get("utm_source") || "";
      let medium = params.get("utm_medium") || "";
      if (clickId && !medium) medium = "paid";
      if (!source && referrer) {
        try {
          source = new URL(referrer).hostname.replace(/^www\./, "");
          medium = medium || (source.includes("google.") || source.includes("bing.") ? "organic_search" : "referral");
        } catch {
          source = "referral";
        }
      }
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalized,
          company_website: companyWebsite,
          source: source || "direct",
          medium: medium || "none",
          campaign: params.get("utm_campaign") || "",
          content: params.get("utm_content") || "",
          term: params.get("utm_term") || "",
          landing_page: `${window.location.pathname}${window.location.search}`,
          referrer,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { code?: string };
      if (response.ok) {
        window.localStorage.setItem(SUBSCRIBED_KEY, "1");
        setState("success");
        track("form_success", { form_id: "newsletter", form_location: formLocation });
        // Conversione vera, non un page view: sapere quante persone arrivano
        // dal traffico invece di quante si iscrivono sono due numeri diversi.
        track("newsletter_signup", {
          source: source || "direct",
          medium: medium || "none",
          campaign: params.get("utm_campaign") || "",
          form_location: formLocation,
        });
      } else if (response.status === 409 || result.code === "already_subscribed") {
        window.localStorage.setItem(SUBSCRIBED_KEY, "1");
        setState("duplicate");
        track("newsletter_already_subscribed", { form_location: formLocation });
      } else {
        setState("error");
        setError(result.code === "rate_limited" ? copy.error : copy.error);
        track("form_error", { form_id: "newsletter", reason: result.code || "server", form_location: formLocation });
        track("newsletter_error", { reason: result.code || "server", form_location: formLocation });
      }
    } catch {
      setState("error");
      setError(copy.error);
      track("form_error", { form_id: "newsletter", reason: "network", form_location: formLocation });
      track("newsletter_error", { reason: "network", form_location: formLocation });
    }
  }

  function useAnotherEmail() {
    window.localStorage.removeItem(SUBSCRIBED_KEY);
    setIgnoreRemembered(true);
    setEmail("");
    setState("idle");
  }

  const form = (
    <form
      onSubmit={submit}
      className="mt-3 box-border grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1 overflow-hidden rounded-full border border-gray-400 p-1 transition-colors focus-within:border-[#0877D8] focus-within:ring-2 focus-within:ring-[#69B8ED]/25 sm:gap-2"
      noValidate
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        name="email"
        type="email"
        value={email}
        onFocus={() => fieldFocus("email")}
        onChange={(event) => setEmail(event.target.value)}
        placeholder={locale === "it" ? "tua@email.com" : locale === "fr" ? "votre@email.com" : locale === "es" ? "tu@email.com" : locale === "de" ? "deine@email.com" : "your@email.com"}
        autoComplete="email"
        inputMode="email"
        aria-invalid={state === "error"}
        aria-describedby={state === "error" ? "newsletter-status" : undefined}
        disabled={state === "loading"}
        className="newsletter-email min-h-10 min-w-0 rounded-full border-0 bg-transparent px-3 py-2 text-[15px] text-gray-1200 !outline-none placeholder:text-gray-1000/60 focus:!outline-none focus:ring-0 focus-visible:!outline-none disabled:opacity-60 sm:px-4 sm:text-base"
      />
      <input
        type="text"
        name="company_website"
        value={companyWebsite}
        onChange={(event) => setCompanyWebsite(event.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="sr-only"
      />
      <button
        type="submit"
        disabled={state === "loading"}
        className="inline-flex min-h-10 min-w-0 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E6F5FF] px-4 font-pixel text-[11px] leading-none text-[#0877D8] transition-colors hover:bg-[#D7ECFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0877D8] disabled:cursor-wait disabled:opacity-50 dark:bg-[#69B8ED]/15 dark:text-[#69B8ED] dark:hover:bg-[#69B8ED]/25"
      >
        {state === "loading" ? copy.subscribing : copy.subscribe}
        <span aria-hidden="true">→</span>
      </button>
    </form>
  );

  // Variante scheda: la newsletter si presenta come una riga della lista link,
  // con il titolo al posto del nome del link e il form al posto della freccia.
  if (isCard) {
    return (
      <section
        aria-labelledby="newsletter-title"
        className="rounded-2xl border border-gray-300 px-4 py-3.5 text-left sm:px-5"
      >
        <p id="newsletter-title" className="text-[15px] font-medium leading-5 text-gray-1200">
          Newsletter
        </p>
        {displayState === "success" ? (
          <output aria-live="polite" className="mt-1 block text-xs leading-5 text-gray-1000">
            {copy.welcome}
          </output>
        ) : displayState === "duplicate" ? (
          <output aria-live="polite" className="block">
            <span className="mt-1 block text-xs leading-5 text-gray-1000">{copy.duplicate}</span>
            <button
              type="button"
              onClick={useAnotherEmail}
              className="mt-2 font-pixel text-[10px] text-[#0877D8] underline decoration-[#69B8ED]/40 underline-offset-4 hover:text-[#398ED5] dark:text-[#69B8ED]"
            >
              {copy.useAnother}
            </button>
          </output>
        ) : (
          <>
            <p className="mt-0.5 text-xs leading-5 text-gray-1000">
              {copy.weekly}
            </p>
            {form}
            <output id="newsletter-status" aria-live="polite" className="mt-2 block text-xs text-gray-1000">
              {state === "error" ? error : ""}
            </output>
          </>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby={showHeading ? "newsletter-title" : undefined} aria-label={showHeading ? undefined : copy.heading} className="mx-auto mb-10 max-w-[692px] px-5 sm:mb-16 sm:px-6">
      <div className="mx-auto max-w-[560px]">
        {displayState === "success" ? (
          <output className="mt-2 block text-center" aria-live="polite">
            <span className="block font-serif text-3xl leading-tight text-gray-1200 sm:text-4xl">
              {copy.success.split(".")[0]}.
            </span>
            <span className="mx-auto mt-5 block max-w-[34rem] font-sans text-lg leading-relaxed text-gray-1000 sm:text-xl">
              {copy.success}
            </span>
          </output>
        ) : displayState === "duplicate" ? (
          <output className="mt-7 block" aria-live="polite">
            <span className="block font-serif text-lg leading-relaxed text-gray-1200 sm:text-xl">{copy.duplicate}</span>
            <button type="button" onClick={useAnotherEmail} className="mt-3 font-pixel text-[10px] text-[#0877D8] underline decoration-[#69B8ED]/40 underline-offset-4 hover:text-[#398ED5] dark:text-[#69B8ED]">
              {copy.useAnother}
            </button>
          </output>
        ) : (
          <>
            {showHeading ? (
              <h2 id="newsletter-title" className="max-w-[30rem] text-balance font-serif text-xl leading-[1.18] text-gray-1200 sm:text-3xl sm:leading-tight">
                {copy.heading}
              </h2>
            ) : null}
            <p className="mt-3 max-w-[520px] text-[15px] leading-[1.55] text-gray-1000 sm:text-base sm:leading-relaxed">
              {copy.description}
            </p>

            <div className="mt-4 sm:mt-5">{form}</div>
            <output id="newsletter-status" aria-live="polite" className="mt-3 block min-h-5 text-sm text-gray-1000">
              {state === "error" ? error : ""}
            </output>
            <p className="mt-3 max-w-[520px] text-[12px] leading-[1.5] text-gray-1000 sm:text-[13px] sm:leading-relaxed">
              {copy.privacy}{" "}
              <Link href={locale === "en" ? "/privacy/" : `/${locale}/privacy/`} className="font-pixel text-[10px] text-[#0877D8] underline decoration-[#69B8ED]/40 underline-offset-4 hover:text-[#398ED5] dark:text-[#69B8ED]">{privacyLabel}</Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
