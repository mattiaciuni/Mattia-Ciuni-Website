/**
 * Un solo posto da cui partono gli eventi del sito.
 *
 * Prima ogni componente chiamava `window.gtag?.("event", ...)` per conto suo:
 * nomi scritti a mano in tre file diversi, nessun modo di sapere quali eventi
 * esistono senza cercarli, e nessuna garanzia che i parametri fossero gli
 * stessi. Qui stanno i nomi, il tipo di pagina e la guardia che rende tutto
 * innocuo quando Analytics non c'è: senza consenso non esiste nessun `gtag`,
 * quindi l'evento viene semplicemente scartato.
 *
 * Consapevolmente **non** c'è una coda pre-consenso: bufferizzare gli eventi e
 * rispedirli dopo il "Allow" significherebbe tracciare prima del permesso, che
 * è esattamente ciò che non si fa. Prima del consenso si perde l'evento, ed è
 * la scelta giusta.
 *
 * Gli strumenti sono due e ognuno si carica quando può caricarsi.
 *
 * **Google Analytics 4** esiste solo dopo il consenso, quindi la sua guardia è
 * l'esistenza stessa di `window.gtag`.
 *
 * **Umami** è un contatore senza cookie e senza identificatore: non c'è niente
 * da accettare, quindi è sempre presente e riceve gli stessi eventi, `page_view`
 * escluso. Non è una dimenticanza: in Umami la pagina la registra il suo tracker,
 * che segue anche le navigazioni client-side di Next, quindi replicarla da qui
 * conterebbe due volte la stessa visita. Quello che il tracker non può sapere
 * (quanto è durata la pagina, quanto in basso è arrivata, dove è andata dopo)
 * arriva con `page_leave`, che è un evento e passa di qui come gli altri.
 *
 * **La copia nel database del sito** è la terza destinazione, e l'unica che riceve
 * tutto, `page_view` compreso: è la ragione per cui esiste. Umami e Analytics sono
 * servizi che gestisce qualcun altro e possono tagliare lo storico; questa copia
 * vive in una tabella nostra (`functions/api/collect.ts` scrive in Supabase) e non
 * dipende da nessuno. Non chiede consenso per la stessa ragione di Umami: non
 * conserva niente sul dispositivo, e il server riduce l'indirizzo IP a un hash che
 * cambia ogni giorno e non viene mai salvato.
 */

import { currentAttribution } from "@/lib/attribution";

export type Gtag = (...args: unknown[]) => void;

/**
 * Il tracker di Umami, con le sue due firme: `track(nome, dati)` manda un evento,
 * `track(fn)` riscrive una pageview. Il tipo le copre entrambe.
 */
export type Umami = {
  track: (
    nameOrFn: string | ((props: Record<string, unknown>) => Record<string, unknown>),
    data?: Record<string, unknown>,
  ) => void;
};

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag?: Gtag;
    umami?: Umami;
  }
}

/**
 * La natura della pagina, ricavata dall'indirizzo. Serve a leggere i numeri per
 * tipo di contenuto ("quanto leggono i notes" vs "quanto converte la home")
 * senza dover elencare a mano tutte le URL nei report.
 */
export type ContentKind =
  | "home"
  | "link"
  | "about"
  | "work"
  | "thoughts"
  | "thought"
  | "notes"
  | "note"
  | "feedback"
  | "feedback_post"
  | "voice_notes"
  | "videos"
  | "newsletter"
  | "legal"
  | "careers"
  | "career"
  | "application"
  | "other";

export function contentKindOf(pathname: string): ContentKind {
  const [first, second, third] = pathname.split("/").filter(Boolean);
  switch (first) {
    case undefined:
      return "home";
    case "thoughts":
      return second ? "thought" : "thoughts";
    case "notes":
      return second ? "note" : "notes";
    case "feedback":
      return second ? "feedback_post" : "feedback";
    case "voice-notes":
      return "voice_notes";
    case "videos":
      return "videos";
    case "link":
      return "link";
    case "about":
      return "about";
    case "work":
      return "work";
    case "careers":
      return second ? (second === "apply" || third === "apply" ? "application" : "career") : "careers";
    case "newsletter":
      return "newsletter";
    case "privacy":
    case "terms":
    case "cookies":
    case "legal":
      return "legal";
    default:
      return "other";
  }
}

/** Le due chiavi che in Umami sono proprietà della pagina, non dell'evento. */
const UMAMI_PAGE_KEYS = ["page_location", "page_title"];

/**
 * Umami accetta stringhe e numeri: un booleano arriva come stringa vuota e sparirebbe
 * dal report, un oggetto lo rompe. Qui si converte, e si butta via solo il nulla.
 */
export function forUmami(params: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (UMAMI_PAGE_KEYS.includes(key) || value === undefined || value === null || value === "") continue;
    if (typeof value === "number" || typeof value === "string") out[key] = value;
    else if (typeof value === "boolean") out[key] = value ? 1 : 0;
  }
  return out;
}

/* ----------------------------------------------------------------
   La copia nel database del sito

   Un lotto, non una richiesta per evento: la stessa navigazione produce
   quattro o cinque eventi in pochi secondi, e quattro richieste separate
   sarebbero quattro risvegli della Function per dire la stessa cosa. La
   coda parte da sola dopo qualche secondo, o subito quando si riempie, e
   viene svuotata a mano quando la pagina sta per chiudersi, perché quello
   è l'ultimo momento utile per dire che è finita.
   ---------------------------------------------------------------- */

const COLLECT_ENDPOINT = "/api/collect";
const COLLECT_BATCH = 20;
const COLLECT_FLUSH_MS = 3000;
/** Quanto può crescere la coda se il database non risponde: oltre, gli eventi
 *  più vecchi si buttano, perché una coda senza tetto diventa un consumo di
 *  memoria su un telefono. */
const COLLECT_MAX_QUEUE = 80;

interface CollectedEvent {
  event: string;
  at: string;
  path: string;
  kind: ContentKind;
  data: Record<string, unknown>;
}

let collectQueue: CollectedEvent[] = [];
let collectTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleCollect(): void {
  if (collectTimer !== null) return;
  collectTimer = setTimeout(() => {
    collectTimer = null;
    flushCollect();
  }, COLLECT_FLUSH_MS);
}

function pagesCollectorAvailable(): boolean {
  if (typeof window === "undefined") return false;
  const localHost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  // `next dev` serves only the static UI. Pages Functions are available in the
  // local Cloudflare runtime (`npm run dev:pages`, port 8787) and in production.
  return !localHost || window.location.port === "8787";
}

function enqueueCollect(event: string, params: Record<string, unknown>): void {
  if (!pagesCollectorAvailable()) return;
  const here = currentPath();
  // Lo stesso filtro di Umami va bene anche qui: valori semplici, e le due chiavi
  // della pagina fuori dai dati, perché la pagina la manda l'involucro e il server
  // ricostruisce il percorso da sé.
  const collectData: Record<string, unknown> = { ...forUmami(params) };
  for (const key of ["attribution", "first_touch", "last_touch"]) {
    if (params[key] && typeof params[key] === "object" && !Array.isArray(params[key])) collectData[key] = params[key];
  }
  collectQueue.push({ event, at: new Date().toISOString(), path: here.pathname, kind: here.kind, data: collectData });
  if (collectQueue.length > COLLECT_MAX_QUEUE) {
    collectQueue = collectQueue.slice(-COLLECT_MAX_QUEUE);
  }
  if (collectQueue.length >= COLLECT_BATCH) flushCollect();
  else scheduleCollect();
}

/**
 * Manda al database quello che è in coda.
 *
 * `beacon` è per l'uscita: quando la pagina si chiude una `fetch` normale viene
 * interrotta, mentre `sendBeacon` sopravvive alla chiusura. Se il database non
 * risponde il lotto torna in testa alla coda e riparte al giro dopo: una perdita
 * silenziosa è esattamente quello che questa copia esiste per evitare.
 */
export function flushCollect(beacon = false): void {
  if (!pagesCollectorAvailable()) return;
  if (collectTimer !== null) {
    clearTimeout(collectTimer);
    collectTimer = null;
  }
  if (!collectQueue.length) return;

  const batch = collectQueue.splice(0, COLLECT_BATCH);
  const body = JSON.stringify({ events: batch });

  if (beacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon(COLLECT_ENDPOINT, new Blob([body], { type: "application/json" }));
  } else {
    try {
      fetch(COLLECT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      })
        .then((response) => {
          // Si ritenta solo su un guasto temporaneo: rete assente, errore del
          // server, o rate limit. Un 4xx dice che la richiesta è sbagliata
          // (endpoint non ancora pubblicato, corpo rifiutato) e riprovarla ogni
          // tre secondi sarebbe solo rumore, non un dato salvato.
          if (!response.ok && (response.status >= 500 || response.status === 429)) {
            throw new Error(String(response.status));
          }
        })
        .catch(() => {
          collectQueue = [...batch, ...collectQueue].slice(-COLLECT_MAX_QUEUE);
        });
    } catch {
      collectQueue = [...batch, ...collectQueue].slice(-COLLECT_MAX_QUEUE);
    }
  }

  if (collectQueue.length) scheduleCollect();
}

type UaData = { brands?: Array<{ brand: string; version: string }>; mobile?: boolean; platform?: string };

/**
 * Non-sensitive client context attached to page_view / page_leave: device
 * class, browser, OS, screen resolution and language. Nothing here identifies
 * a person or survives as a cross-site identifier.
 */
export function clientTelemetry(): Record<string, string> {
  if (typeof window === "undefined" || typeof navigator === "undefined") return {};
  const ua = navigator.userAgent || "";
  const uaData = (navigator as Navigator & { userAgentData?: UaData }).userAgentData;
  const brands = (uaData?.brands || []).filter((entry) => !/not.?a.?brand/i.test(entry.brand));
  const browserBrand =
    brands.find((entry) => /edge|opera|brave/i.test(entry.brand)) ||
    brands.find((entry) => /chrome|chromium/i.test(entry.brand)) ||
    brands[0];
  const fallbackBrowser = () => {
    const edge = ua.match(/Edg\/([\d.]+)/);
    if (edge) return { name: "Microsoft Edge", version: edge[1] };
    const opera = ua.match(/OPR\/([\d.]+)/);
    if (opera) return { name: "Opera", version: opera[1] };
    const chromeIos = ua.match(/CriOS\/([\d.]+)/);
    if (chromeIos) return { name: "Chrome", version: chromeIos[1] };
    const firefoxIos = ua.match(/FxiOS\/([\d.]+)/);
    if (firefoxIos) return { name: "Firefox", version: firefoxIos[1] };
    const chrome = ua.match(/Chrome\/([\d.]+)/);
    if (chrome) return { name: "Chrome", version: chrome[1] };
    const firefox = ua.match(/Firefox\/([\d.]+)/);
    if (firefox) return { name: "Firefox", version: firefox[1] };
    const safari = ua.match(/Version\/([\d.]+).*Safari\//);
    if (safari) return { name: "Safari", version: safari[1] };
    return { name: "Unknown", version: "" };
  };
  const browser = browserBrand ? { name: browserBrand.brand, version: browserBrand.version } : fallbackBrowser();
  const platform = uaData?.platform || "";
  let os = platform;
  if (/Windows/i.test(platform) || /Windows NT/.test(ua)) os = /Windows NT 10\.0/.test(ua) || !/Windows NT/.test(ua) ? "Windows 10/11" : "Windows";
  else if (/Android/i.test(ua)) os = `Android ${ua.match(/Android\s+([\d.]+)/)?.[1] || ""}`.trim();
  else if (/iPhone|iPad|iPod/i.test(ua)) os = /OS (\d+[_.]\d+)/.test(ua) ? `iOS ${ua.match(/OS (\d+[_.]\d+)/)?.[1]?.replace("_", ".")}` : "iOS";
  else if (/Mac OS X/i.test(ua)) os = `macOS ${ua.match(/Mac OS X (\d+[_.]\d+)/)?.[1]?.replace("_", ".") || ""}`.trim();
  else if (/Linux/i.test(ua)) os = "Linux";
  else if (!os) os = "Unknown";
  const width = window.screen?.width || 0;
  const height = window.screen?.height || 0;
  const minSide = Math.min(width || 9999, height || 9999);
  const touch = (navigator.maxTouchPoints || 0) > 1;
  const deviceType = uaData?.mobile || /iPhone|Android.*Mobile/i.test(ua)
    ? (minSide >= 600 ? "tablet" : "smartphone")
    : (/iPad|Tablet|Android/i.test(ua) || (touch && minSide >= 600 && minSide < 1024) ? "tablet" : "desktop");
  const media = (query: string) => {
    try {
      return typeof window.matchMedia === "function" && window.matchMedia(query).matches;
    } catch {
      return false;
    }
  };
  const nav = navigator as Navigator & { connection?: { effectiveType?: string; type?: string } };
  let consent = "unset";
  try {
    consent = window.localStorage.getItem("mattia-ciuni-analytics-consent") || "unset";
  } catch {
    consent = "unknown";
  }
  const timezone = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
    } catch {
      return "unknown";
    }
  })();
  return {
    device_type: deviceType,
    browser: browser.name.slice(0, 80),
    browser_version: String(browser.version || "").slice(0, 40),
    os: os.slice(0, 80),
    screen_resolution: width && height ? `${width}x${height}` : "",
    language: (navigator.language || "unknown").slice(0, 40),
    viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
    device_pixel_ratio: String(window.devicePixelRatio || 1),
    color_scheme: media("(prefers-color-scheme: dark)") ? "dark" : "light",
    reduced_motion: media("(prefers-reduced-motion: reduce)") ? "reduce" : "no-preference",
    pointer_type: media("(pointer: coarse)") ? "coarse" : media("(pointer: fine)") ? "fine" : "none",
    touch_capable: touch ? "touch" : "no-touch",
    timezone: timezone.slice(0, 80),
    network_type: (nav.connection?.effectiveType || nav.connection?.type || "unknown").slice(0, 20),
    analytics_consent: consent,
    page_language: (document.documentElement.lang || "unknown").slice(0, 20),
    screen_orientation: window.innerWidth >= window.innerHeight ? "landscape" : "portrait",
    color_depth: String(window.screen?.colorDepth || 0),
    prefers_contrast: media("(prefers-contrast: more)") ? "more" : "no-preference",
    prefers_reduced_data: (nav.connection as { saveData?: boolean } | undefined)?.saveData ? "reduce" : "no-preference",
    cookies_enabled: navigator.cookieEnabled ? "yes" : "no",
    do_not_track: (navigator.doNotTrack === "1" || (window as Window & { doNotTrack?: string }).doNotTrack === "1") ? "yes" : "no",
  };
}

/**
 * Manda un evento a tutti gli strumenti presenti in pagina.
 *
 * GA4 solo con il consenso (senza consenso `window.gtag` non esiste), Umami
 * sempre, e la copia nel database del sito sempre, perché è l'unica che riceve
 * anche la pageview. Un solo punto di uscita: nessun componente sa quale
 * strumento sta ricevendo cosa.
 */
export function track(event: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const attribution = currentAttribution();
  const enrichedParams = {
    ...params,
    ...(event === "page_view" || event === "page_leave" ? clientTelemetry() : {}),
    attribution: attribution.last,
    first_touch: attribution.first,
    last_touch: attribution.last,
  };
  const cleanParams = forUmami(enrichedParams);
  // Contratto per GTM futuro: evento e proprietà piatte, senza email, messaggi,
  // token o valori annidati. Il dataLayer non carica alcun vendor da solo.
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...cleanParams, content_kind: cleanParams.content_kind || currentPath().kind });
  window.gtag?.("event", event, forUmami(enrichedParams));
  enqueueCollect(event, enrichedParams);
  if (event === "page_view") return;
  window.umami?.track(event, cleanParams);
}

/** La pagina corrente, per marcare gli eventi con la loro origine. */
export function currentPath(): { pathname: string; kind: ContentKind } {
  if (typeof window === "undefined") return { pathname: "/", kind: "other" };
  const pathname = window.location.pathname;
  return { pathname, kind: contentKindOf(pathname) };
}

/* ----------------------------------------------------------------
   Quanto dura una pagina e dove finisce

   Tre numeri che GA4 da solo non racconta bene: quanto tempo una
   persona ha tenuto aperta una pagina, quanto in basso è arrivata, e
   dove è andata dopo. Il tempo e il conteggio delle pagine vivono in
   `sessionStorage` perché sopravvivono a un ricaricamento ma non a
   una nuova visita; la profondità di lettura e la prossima tappa
   vivono in memoria, perché valgono solo per la pagina aperta ora.
   ---------------------------------------------------------------- */

const SESSION_PAGES_KEY = "mattia-ciuni-session-pages";
const SESSION_START_KEY = "mattia-ciuni-session-start";
const PAGE_ENTER_KEY = "mattia-ciuni-page-enter";

let maxScrollPercent = 0;
let pendingNextPage: string | null = null;
let pagePerf = { lcpMs: 0, cls: 0 };
let perfObserverStarted = false;

function startPerfObservers(): void {
  if (perfObserverStarted || typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;
  perfObserverStarted = true;
  try {
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1] as PerformanceEntry | undefined;
      if (last) pagePerf.lcpMs = Math.round(last.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    // The browser does not expose LCP: the field stays zero.
  }
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
        if (!entry.hadRecentInput) pagePerf.cls += entry.value || 0;
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    // The browser does not expose layout shifts: the field stays zero.
  }
}

/** Da chiamare a ogni pagina mostrata: azzera i contatori e conta la tappa. */
export function markPageEnter(): void {
  if (typeof window === "undefined") return;
  maxScrollPercent = 0;
  pendingNextPage = null;
  pagePerf = { lcpMs: 0, cls: 0 };
  startPerfObservers();
  window.sessionStorage.setItem(PAGE_ENTER_KEY, String(Date.now()));
  // L'inizio della visita si scrive una volta sola: serve a dire quanto è
  // durata la sessione intera, non solo l'ultima pagina.
  if (!window.sessionStorage.getItem(SESSION_START_KEY)) {
    window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
  }
  const pages = Number(window.sessionStorage.getItem(SESSION_PAGES_KEY) || "0") + 1;
  window.sessionStorage.setItem(SESSION_PAGES_KEY, String(pages));
}

/** Il punto più in basso toccato su questa pagina. */
export function markScroll(percent: number): void {
  if (percent > maxScrollPercent) maxScrollPercent = percent;
}

/**
 * Dove sta andando la persona: lo dice il click, non la pagina. Su un click
 * esterno è l'ultima cosa che registriamo prima che esca; su uno interno è la
 * pagina di arrivo, che nel page_view diventa il `from_path`.
 */
export function noteNextPage(href: string): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(href, window.location.origin);
    // Interno: la pagina di arrivo, senza parametri di campagna (che sono già
    // nell'attribuzione). Esterno: il dominio, perché l'indirizzo completo lo
    // porta già `outbound_click`.
    pendingNextPage = url.origin === window.location.origin
      ? `${url.pathname}${url.search}`.slice(0, 200)
      : url.hostname.replace(/^www\./, "");
  } catch {
    pendingNextPage = null;
  }
}

/** Il pacchetto dell'evento `page_leave`: tempo, profondità, destinazione. */
export function pageLeavePayload(at: { pathname: string; kind: ContentKind } = currentPath()): Record<string, unknown> {
  const enteredAt = Number(window.sessionStorage.getItem(PAGE_ENTER_KEY) || "0");
  const sessionStart = Number(window.sessionStorage.getItem(SESSION_START_KEY) || "0");
  const dwellSeconds = enteredAt ? Math.max(0, Math.round((Date.now() - enteredAt) / 1000)) : 0;
  return {
    content_kind: at.kind,
    page_path: at.pathname,
    dwell_seconds: dwellSeconds,
    max_scroll_percent: maxScrollPercent,
    next_page: pendingNextPage ?? "(none)",
    session_pages: Number(window.sessionStorage.getItem(SESSION_PAGES_KEY) || "0"),
    session_seconds: sessionStart ? Math.max(0, Math.round((Date.now() - sessionStart) / 1000)) : 0,
    lcp_ms: Math.round(pagePerf.lcpMs),
    cls: Math.round(pagePerf.cls * 10000) / 10000,
    ...(() => {
      try {
        const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
        return nav ? { ttfb_ms: Math.round(nav.responseStart), response_ms: Math.round(nav.responseEnd - nav.responseStart) } : {};
      } catch {
        return {};
      }
    })(),
  };
}
