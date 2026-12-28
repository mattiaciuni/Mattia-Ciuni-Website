import type { Locale } from "./i18n";

export const newsletterCopy: Record<Locale, {
  heading: string;
  description: string;
  success: string;
  error: string;
  duplicate: string;
  useAnother: string;
  subscribe: string;
  subscribing: string;
  privacy: string;
  weekly: string;
  welcome: string;
}> = {
  en: { heading: "Every Sunday I send one email: what I shipped, what broke, what I decided and why.", description: "Founder & CEO of ToMinds. Building in public, from Italy.", success: "You're in. Every Sunday, I’ll send the honest version of the work.", error: "Something broke on my side. Try again in a minute.", duplicate: "You're already on the list. See you Sunday.", useAnother: "Use another email", subscribe: "Subscribe", subscribing: "Subscribing...", privacy: "One email a week. Unsubscribe at any time. Your address is not shared.", weekly: "One email a week. Unsubscribe at any time.", welcome: "You're in. The Welcome email is on its way, then the Sunday log." },
  it: { heading: "Ogni domenica invio una email: cosa ho spedito, cosa si è rotto, cosa ho deciso e perché.", description: "Founder e CEO di ToMinds. Building in public, dall'Italia.", success: "Ci sei. Ogni domenica riceverai la versione onesta della costruzione di ToMinds.", error: "Qualcosa non ha funzionato. Riprova tra un minuto.", duplicate: "Sei già nella lista. Ci vediamo domenica.", useAnother: "Usa un'altra email", subscribe: "Iscriviti", subscribing: "Iscrizione...", privacy: "Una email a settimana. Puoi disiscriverti quando vuoi. Il tuo indirizzo non viene condiviso.", weekly: "Una email a settimana. Disiscrizione quando vuoi.", welcome: "Ci sei. La email di benvenuto sta arrivando, poi riceverai il log della domenica." },
  fr: { heading: "Chaque dimanche, j'envoie un e-mail : ce que j'ai livré, cassé, décidé et pourquoi.", description: "Founder & CEO de ToMinds. Building in public, depuis l'Italie.", success: "C'est fait. Chaque dimanche, vous recevrez la version honnête de la construction de ToMinds.", error: "Un problème est survenu. Réessayez dans une minute.", duplicate: "Vous êtes déjà inscrit. À dimanche.", useAnother: "Utiliser une autre adresse", subscribe: "S'inscrire", subscribing: "Inscription...", privacy: "Un e-mail par semaine. Désinscription à tout moment. Votre adresse n'est pas partagée.", weekly: "Un e-mail par semaine. Désinscription à tout moment.", welcome: "C'est fait. L'e-mail de bienvenue arrive, puis le journal du dimanche." },
  es: { heading: "Cada domingo envío un email: lo que lancé, lo que falló, lo que decidí y por qué.", description: "Founder & CEO de ToMinds. Building in public, desde Italia.", success: "Listo. Cada domingo recibirás la versión honesta de construir ToMinds.", error: "Algo falló. Inténtalo de nuevo en un minuto.", duplicate: "Ya estás en la lista. Nos vemos el domingo.", useAnother: "Usar otro email", subscribe: "Suscribirse", subscribing: "Suscribiendo...", privacy: "Un email a la semana. Cancela cuando quieras. Tu dirección no se comparte.", weekly: "Un email a la semana. Cancela cuando quieras.", welcome: "Listo. El email de bienvenida está en camino, después llegará el registro del domingo." },
  de: { heading: "Jeden Sonntag sende ich eine E-Mail: was ich gebaut, kaputt gemacht und entschieden habe und warum.", description: "Founder & CEO von ToMinds. Building in public, aus Italien.", success: "Geschafft. Jeden Sonntag erhältst du die ehrliche Version vom Aufbau von ToMinds.", error: "Etwas ist schiefgelaufen. Versuch es in einer Minute erneut.", duplicate: "Du bist bereits angemeldet. Bis Sonntag.", useAnother: "Andere E-Mail verwenden", subscribe: "Abonnieren", subscribing: "Wird abonniert...", privacy: "Eine E-Mail pro Woche. Jederzeit abbestellbar. Deine Adresse wird nicht weitergegeben.", weekly: "Eine E-Mail pro Woche. Jederzeit abbestellbar.", welcome: "Geschafft. Die Willkommensmail ist unterwegs, danach folgt das Sonntagsprotokoll." },
};
