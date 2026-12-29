import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, Pixelify_Sans } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { identity } from "@/lib/identity";
import { socialImages } from "@/lib/social";
import Script from "next/script";
import { DeferredNewsletter } from "@/components/DeferredNewsletter";
import { DeferredAnalytics } from "@/components/DeferredAnalytics";
import { DeferredSiteRagChat } from "@/components/DeferredSiteRagChat";
import { UmamiAnalytics } from "@/components/UmamiAnalytics";
import { ClarityAnalytics } from "@/components/ClarityAnalytics";
import { SiteFooter } from "@/components/SiteFooter";
// Background generative dots paused site-wide (kept for later; disabled 2026-12-28).
// import { GenerativeDots } from "@/components/GenerativeDots";
import { LanguageSuggestion } from "@/components/LanguageSuggestion";
import EditorialAudioDock from "@/components/EditorialAudio";
import MindOfflineShell from "@/components/MindOfflineShell";
import AnnouncementPill from "@/components/AnnouncementPill";
import GlobalTooltip from "@/components/GlobalTooltip";

// The audio dock is hidden from view; the code is kept for later reuse.
const SHOW_AUDIO_DOCK = false;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Pixel display face used by the Brain UI and the top-right View switch.
// Pixelify Sans is a variable font (wght 400-700): one optimized WOFF2 per
// unicode range covers every weight the design uses. Self-hosted by next/font,
// latin subset, preloaded so it is ready before first paint; next/font's metric
// fallback keeps the swap free of layout shift. Never load it from Google
// Fonts: an external @import blocked by CSP caused the earlier flicker.
const silkscreen = Pixelify_Sans({
  weight: "variable",
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
  preload: true,
});

// Il serif del sito, self-hosted come Inter.
//
// Prima arrivavano da `fonts.googleapis.com` con un `<link rel="stylesheet">`
// nella `<head>`: una richiesta **che blocca il rendering** verso un dominio
// terzo (~200 ms di attesa prima ancora di disegnare il testo) più due
// `preconnect` e ~249 KiB di woff2 da `fonts.gstatic.com`. Self-hostati sono
// serviti dallo stesso host della pagina: nessun DNS, nessuna connessione nuova,
// niente da precollegare. Instrument Serif è il serif editoriale unico del sito.
// Il corsivo vera è il corsivo disegnato dal font: prima arrivava solo il peso
// 400 e il browser inclinava i glyph artificialmente (synthetic italic), che
// rendeva male ogni citazione e ogni emphasis del sito.
const instrumentSerif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  // The serif is used above the fold across the editorial pages, so preload it
  // to avoid a font-swap layout shift in the first heading.
  preload: true,
});

// La card della home, dichiarata una volta e usata da Open Graph e Twitter.
const homeCard = socialImages("/og.png", identity.homeTitle);

// WebMCP è una capability opzionale del browser. Lo script è deferred e
// statico, così gli agenti trovano strumenti reali senza bloccare l'LCP.

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    // Il titolo della home: "Mattia Ciuni — Founder & CEO of Anyone" è la formulazione
    // della carica proposta e messa in scena da `scripts/verify.js`.
    default: identity.homeTitle,
    // Un solo divisore, sempre il trattino: mai puntini o punti di sospensione.
    template: "%s | Mattia Ciuni",
  },
  description: site.description,
  applicationName: site.name,
  keywords: [
    "Mattia Ciuni",
    "who is Mattia Ciuni",
    "what does Mattia Ciuni do",
    "Mattia Ciuni Anyone",
    "Anyone",
    "Anyone Intelligence Network",
    "Human Intelligence Economy",
    "Intelligence Network",
    "Know Computer",
    "Italian founder",
  ],
  authors: [{ name: "Mattia Ciuni", url: site.url }],
  creator: "Mattia Ciuni",
  publisher: "Mattia Ciuni",
  verification: {
    google: "2Yp93wGXnpI1i5vhC09zwHdmGr1vY6rFCZIXptWOITI",
    other: {
      "p:domain_verify": "3d076b32843d0a076953fbb547fc68fc",
      "msvalidate.01": "E92309EFCB0AD5D781A8C52D67B74DF2",
    },
  },
  alternates: {
    canonical: "/",
    types: { "application/rss+xml": "/podcast.xml" },
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Mattia Ciuni",
    title: identity.homeTitle,
    description: site.description,
    locale: site.locale,
    images: homeCard.og,
  },
  twitter: {
    card: "summary_large_image",
    creator: "@mattiaciuni",
    title: identity.homeTitle,
    description: site.description,
    images: homeCard.twitter,
  },
};

export const viewport: Viewport = {
  // Il theme-color segue il tema: due meta con media query, una per il light e
  // una per il dark. Il valore deve combaciare con --tc-background in
  // globals.css, altrimenti la barra del browser cambia colore dopo la pagina.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FCFCFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0A" },
  ],
  viewportFit: "cover",
  // On mobile, opening the keyboard must resize the content viewport instead
  // of leaving fixed dialogs behind the keyboard.
  interactiveWidget: "resizes-content",
};

// Il tema prima del primo paint: senza questo, chi sceglie dark vede un lampo
// bianco a ogni navigazione (FOUC). La scelta sta in localStorage
// (`mattia-ciuni-theme`: light | dark | null); senza scelta esplicita vince
// prefers-color-scheme del device, cosi' il tema e' adattivo finché la persona
// non decide. Il modulo e' inline e blocking di proposito: un modulo caricato
// da file arriverebbe dopo il paint. La pagina resta statica: nessun provider,
// nessun context, solo una classe su <html> che i token CSS leggono.
const themeScript = `(function(){try{var s=localStorage.getItem("mattia-ciuni-theme");var dark=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var root=document.documentElement;if(dark)root.classList.add("dark");root.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Il percorso localizzato vive sotto il root layout condiviso, quindi qui non
  // esiste un root param `locale` da cui ricavare la lingua del documento.
  // Il post-export `fix-localized-html-lang.mjs` corregge il tag <html> delle
  // pagine localizzate; il resto del sito resta sulla lingua predefinita.
  const language = site.language;
  return (
    <html lang={language} className={`${inter.variable} ${silkscreen.variable} ${instrumentSerif.className}`} suppressHydrationWarning>
      <head>
        <link rel="ai-catalog" href="/.well-known/ai-catalog.json" />
        <link rel="alternate" type="application/rss+xml" title="Mattia Ciuni — Thoughts (Audio Edition)" href="/podcast.xml" />
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans text-base leading-relaxed text-gray-1200">
        {/* Background generative dots paused site-wide (kept for later; disabled 2026-12-28). */}
        {/* <GenerativeDots /> */}
        <Script id="webmcp-tools" src="/webmcp.js" strategy="afterInteractive" />
        <DeferredAnalytics />
        {/* Umami non è dietro il consenso: non conserva niente sul dispositivo. */}
        <UmamiAnalytics />
        {/* Clarity registra le sessioni: sempre attivo per scelta, ma paga in
            cookie, quindi privacy e cookies lo dichiarano per nome. */}
        <ClarityAnalytics />
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:bg-gray-1200 focus:text-gray-background focus:px-3 focus:py-1"
        >
          Skip to content
        </a>
        <AnnouncementPill />
        <GlobalTooltip />
        {children}
        <div id="newsletter-slot">
          <DeferredNewsletter />
        </div>
        <SiteFooter />
        <LanguageSuggestion />
        <DeferredSiteRagChat />
        {SHOW_AUDIO_DOCK && <EditorialAudioDock />}
        <MindOfflineShell />
      </body>
    </html>
  );
}