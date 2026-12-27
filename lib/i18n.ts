import { cmsCopyOverrides } from "./generated/cms-copy";

export const LOCALES = ["en", "it", "fr", "es", "de"] as const;
export const LANGUAGE_STORAGE_KEY = "mattia-ciuni-language-choice-v1";
export type Locale = (typeof LOCALES)[number];

export const localeMeta: Record<Locale, { label: string; native: string; country: string }> = {
  en: { label: "English", native: "English", country: "US" },
  it: { label: "Italian", native: "Italiano", country: "IT" },
  fr: { label: "French", native: "Français", country: "FR" },
  es: { label: "Spanish", native: "Español", country: "ES" },
  de: { label: "German", native: "Deutsch", country: "DE" },
};

const baseCopy = {
  en: {
    home: "Home",
    about: "About",
    work: "Work",
    thoughts: "Thoughts",
    notes: "Notes",
    feedback: "Feedback",
    newsletter: "Newsletter",
    link: "Links",
    privacy: "Privacy Policy",
    terms: "Terms of Service",
    cookies: "Cookies",
    legal: "Legal Center",
    back: "Go back home",
    choose: "Select your preferred language",
    detected: (language: string) => `We noticed that you are browsing in ${language}. Would you prefer to view the site in`,
    switchTo: (language: string) => `Switch to ${language}`,
    dismiss: "Dismiss language suggestion",
    close: "Close",
    founder: "Founder & CEO of ToMinds, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.",
    // Il titolo SERP della home localizzata. `founder` è una riga di copy, non un
    // titolo: sotto i 70 caratteri ci sta solo senza la vecchia carica, e
    // senza questo il template del layout aggiungeva la seconda volta
    // "| Mattia Ciuni".
    homeTitle: "Founder & CEO of ToMinds",
    homeLead: "I am the Founder & CEO of",
    homeBody: "The ambition is to make human knowledge, experience and capability more accessible, and to create sustainable economic opportunities for the people behind it. ToMinds is in development.",
    aboutLead: "Mattia Ciuni is the Founder & CEO of ToMinds, an Intelligence Network exploring the Human Intelligence Economy.",
    aboutBody: "Founder & CEO of ToMinds, an Intelligence Network in development exploring the Human Intelligence Economy. Building intelligence. Staying human.",
    workLead: "I build the systems that let software act in the real world.",
    workBody: "Mattia Ciuni is the Founder & CEO of ToMinds. Explore previous work in the public archive.",
    shortThoughts: "Essays on intelligence networks, AI and building in public.",
    longNotes: "Longer, slower pieces on context, AI and how to build things that last.",
    feedbackLead: "You share what you see. It gets better. I publish it.",
    feedbackBody: "A public record of the people paying attention to the work and the corrections that survive review.",
    subscribe: "Subscribe",
    email: "Email address",
    sendFeedback: "Send feedback",
    language: "Language",
    feed: "Feed",
    careers: "Careers",
  },
  it: {
    home: "Home", about: "Chi sono", work: "Lavoro", thoughts: "Pensieri", notes: "Note", feedback: "Feedback", newsletter: "Newsletter", link: "Link", privacy: "Privacy", terms: "Termini di servizio", cookies: "Cookie", legal: "Centro legale", back: "Torna alla home", choose: "Seleziona la lingua preferita", detected: (language: string) => `Abbiamo notato che stai navigando in ${language}. Preferiresti visualizzare il sito in`, switchTo: (language: string) => `Passa a ${language}`, dismiss: "Chiudi suggerimento lingua", close: "Chiudi",    founder: "Founder e CEO di ToMinds, una Intelligence Network che esplora la Human Intelligence Economy. Building intelligence. Staying human.", homeTitle: "Founder e CEO di ToMinds", homeLead: "Sono il Founder e CEO di", homeBody: "L'ambizione è rendere più accessibili conoscenza, esperienza e capacità umane e creare opportunità economiche sostenibili per le persone che le producono. ToMinds è in sviluppo.", aboutLead: "Mattia Ciuni è il Founder e CEO di ToMinds, una Intelligence Network che esplora la Human Intelligence Economy.", aboutBody: "Founder e CEO di ToMinds, una Intelligence Network in sviluppo che esplora la Human Intelligence Economy. Building intelligence. Staying human.", workLead: "Costruisco sistemi che permettono al software di agire nel mondo reale.", workBody: "Mattia Ciuni è il Founder e CEO di ToMinds. I lavori precedenti sono nell'archivio pubblico.", shortThoughts: "Saggi su intelligence network, AI e costruire in pubblico.", longNotes: "Note più lunghe e lente su contesto, AI e come costruire cose che durano.", feedbackLead: "Condividi ciò che vedi. Il prodotto migliora. Io lo pubblico.", feedbackBody: "Un registro pubblico delle persone che osservano il lavoro e delle correzioni che superano la revisione.", subscribe: "Iscriviti", email: "Indirizzo email", sendFeedback: "Invia feedback", language: "Lingua", feed: "Feed", careers: "Lavora con me",
  },
  fr: {
    home: "Accueil", about: "À propos", work: "Travail", thoughts: "Réflexions", notes: "Notes", feedback: "Retours", newsletter: "Newsletter", link: "Liens", privacy: "Politique de confidentialité", terms: "Conditions", cookies: "Cookies", legal: "Centre juridique", back: "Retour à l'accueil", choose: "Choisissez votre langue préférée", detected: (language: string) => `Nous avons remarqué que vous naviguez en ${language}. Préférez-vous voir le site en`, switchTo: (language: string) => `Passer en ${language}`, dismiss: "Fermer la suggestion de langue", close: "Fermer",    founder: "Founder & CEO de ToMinds, un Intelligence Network qui explore la Human Intelligence Economy. Building intelligence. Staying human.", homeTitle: "Founder & CEO de ToMinds", homeLead: "Je suis le Founder & CEO de", homeBody: "L'ambition est de rendre la connaissance, l'expérience et les capacités humaines plus accessibles, et de créer des opportunités économiques durables pour les personnes qui les portent. ToMinds est en développement.", aboutLead: "Mattia Ciuni est le Founder & CEO de ToMinds, un Intelligence Network qui explore la Human Intelligence Economy.", aboutBody: "Founder & CEO de ToMinds, un Intelligence Network en développement qui explore la Human Intelligence Economy. Building intelligence. Staying human.", workLead: "Je construis les systèmes qui permettent aux logiciels d'agir dans le monde réel.", workBody: "Mattia Ciuni est le Founder & CEO de ToMinds. Les travaux antérieurs sont dans l'archive publique.", shortThoughts: "Essais sur les intelligence networks, l'IA et le fait de construire en public.", longNotes: "Des textes plus longs sur le contexte, l'IA et la construction de systèmes durables.", feedbackLead: "Vous partagez ce que vous voyez. Le produit s'améliore. Je le publie.", feedbackBody: "Un registre public des personnes qui observent le travail et des corrections retenues après examen.", subscribe: "S'inscrire", email: "Adresse e-mail", sendFeedback: "Envoyer un retour", language: "Langue", feed: "Flux", careers: "Carrières",
  },
  es: {
    home: "Inicio", about: "Sobre mí", work: "Trabajo", thoughts: "Ideas", notes: "Notas", feedback: "Comentarios", newsletter: "Newsletter", link: "Enlaces", privacy: "Privacidad", terms: "Términos del servicio", cookies: "Cookies", legal: "Centro legal", back: "Volver al inicio", choose: "Selecciona tu idioma preferido", detected: (language: string) => `Hemos detectado que navegas en ${language}. ¿Prefieres ver el sitio en`, switchTo: (language: string) => `Cambiar a ${language}`, dismiss: "Cerrar sugerencia de idioma", close: "Cerrar",    founder: "Founder & CEO de ToMinds, una Intelligence Network que explora la Human Intelligence Economy. Building intelligence. Staying human.", homeTitle: "Founder & CEO de ToMinds", homeLead: "Soy el Founder & CEO de", homeBody: "La ambición es hacer más accesible el conocimiento, la experiencia y la capacidad humana, y crear oportunidades económicas sostenibles para las personas que las aportan. ToMinds está en desarrollo.", aboutLead: "Mattia Ciuni es el Founder & CEO de ToMinds, una Intelligence Network que explora la Human Intelligence Economy.", aboutBody: "Founder & CEO de ToMinds, una Intelligence Network en desarrollo que explora la Human Intelligence Economy. Building intelligence. Staying human.", workLead: "Construyo sistemas que permiten al software actuar en el mundo real.", workBody: "Mattia Ciuni es el Founder & CEO de ToMinds. El trabajo anterior está en el archivo público.", shortThoughts: "Ensayos sobre intelligence networks, IA y construir en público.", longNotes: "Textos más largos sobre contexto, IA y cómo construir cosas duraderas.", feedbackLead: "Compartes lo que ves. El producto mejora. Yo lo publico.", feedbackBody: "Un registro público de las personas que observan el trabajo y de las correcciones que superan la revisión.", subscribe: "Suscribirse", email: "Correo electrónico", sendFeedback: "Enviar comentarios", language: "Idioma", feed: "Feed", careers: "Trabaja conmigo",
  },
  de: {
    home: "Startseite", about: "Über mich", work: "Arbeit", thoughts: "Gedanken", notes: "Notizen", feedback: "Feedback", newsletter: "Newsletter", link: "Links", privacy: "Datenschutz", terms: "Nutzungsbedingungen", cookies: "Cookies", legal: "Rechtliches", back: "Zur Startseite", choose: "Bevorzugte Sprache auswählen", detected: (language: string) => `Wir haben erkannt, dass du auf ${language} surfst. Möchtest du die Website auf`, switchTo: (language: string) => `Zu ${language} wechseln`, dismiss: "Sprachvorschlag schließen", close: "Schließen",    founder: "Founder & CEO von ToMinds, ein Intelligence Network, das die Human Intelligence Economy erkundet. Building intelligence. Staying human.", homeTitle: "Founder & CEO von ToMinds", homeLead: "Ich bin Founder & CEO von", homeBody: "Das Ziel ist, menschliches Wissen, Erfahrung und Können zugänglicher zu machen und nachhaltige wirtschaftliche Möglichkeiten für die Menschen dahinter zu schaffen. ToMinds ist in Entwicklung.", aboutLead: "Mattia Ciuni ist Founder & CEO von ToMinds, ein Intelligence Network, das die Human Intelligence Economy erkundet.", aboutBody: "Founder & CEO von ToMinds, ein Intelligence Network in Entwicklung, das die Human Intelligence Economy erkundet. Building intelligence. Staying human.", workLead: "Ich entwickle Systeme, mit denen Software in der realen Welt handeln kann.", workBody: "Mattia Ciuni ist Founder & CEO von ToMinds. Frühere Arbeiten stehen im öffentlichen Archiv.", shortThoughts: "Essays über Intelligence Networks, KI und das Bauen in der Öffentlichkeit.", longNotes: "Längere, langsamere Texte über Kontext, KI und dauerhafte Systeme.", feedbackLead: "Du teilst, was du siehst. Es wird besser. Ich veröffentliche es.", feedbackBody: "Ein öffentliches Protokoll der Menschen, die die Arbeit beobachten, und der Korrekturen, die die Prüfung überstehen.", subscribe: "Abonnieren", email: "E-Mail-Adresse", sendFeedback: "Feedback senden", language: "Sprache", feed: "Feed", careers: "Karriere",
  },
} as const;

export const copy = Object.fromEntries(
  LOCALES.map((locale) => [locale, { ...baseCopy[locale], ...(cmsCopyOverrides[locale] || {}) }]),
) as typeof baseCopy;

export type Copy = (typeof copy)[Locale];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function localizedPath(locale: Locale, pathname: string): string {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `/${locale}${clean === "/" ? "" : clean}`;
}

/**
 * Registra la lingua scelta, così il suggerimento non riappare a ogni pagina.
 * Sta in un modulo separato perché tocca `Date.now()`: una chiamata impura nel
 * corpo di un componente (o in una funzione referenziata dal render) è quello
 * che la regola di purità del compiler segnala. Il confine del modulo è anche
 * il confine dell'impurità.
 */
export function saveLanguageChoice(locale: Locale): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify({ locale, dismissedAt: Date.now() }));
  } catch {
    // Storage pieno o non disponibile: la scelta vale per questa pagina e basta.
  }
}
