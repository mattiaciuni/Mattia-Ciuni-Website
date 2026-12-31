import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import CopyEmail from "@/components/CopyEmail";
import MilanClock from "@/components/MilanClock";
import { identity } from "@/lib/identity";
import { site } from "@/lib/site";
import { profileImageJsonLd, identityRegistry } from "@/lib/identity-registry";

import { ChevronRight } from "@/components/icons";
import { copy, LOCALES, isLocale, type Locale } from "@/lib/i18n";
import { socialImages } from "@/lib/social";
import { languageAlternates } from "@/lib/seo";
import { voiceNotesIndexable, voiceNotesAlternates } from "@/lib/voice-notes";
import { posts } from "@/lib/posts";
import { notes } from "@/lib/notes";
import { feedback } from "@/lib/feedback";
import { FeedbackModalButton } from "@/components/FeedbackForm";
import { LocalizedSection } from "@/components/LocalizedSection";
import { NewsletterSection } from "@/components/NewsletterSection";
import { uiCopy } from "@/lib/i18n-ui";
import { legalExtraCopy, legalExtraTitles } from "@/lib/legal-i18n";

const SECTIONS = ["about", "work", "thoughts", "notes", "feedback", "privacy", "terms", "cookies", "legal", "newsletter", "link", "voice-notes", "videos", "accessibility", "ai-transparency", "mcp", "intelligence", "api", "dataset", "graph", "sparql"] as const;
type Section = (typeof SECTIONS)[number];

type HomeCopy = {
  who: string; whoBody: string; whoBody2: string; principles: string; principleItems: [string, string][];
  now: string; nowBody: string; projects: string; company: string; companyBody: string; thoughtsBody: string;
  notesBody: string; feedbackBody: string; fieldNotes: string; fieldBody: string; voice: string; voiceBody: string; videos: string; videosBody: string;
};

const homeCopy: Record<Locale, HomeCopy> = {
  en: { who: "Who is Mattia Ciuni?", whoBody: "Mattia Ciuni is the Founder & CEO of Anyone, an Intelligence Network exploring the Human Intelligence Economy. Building intelligence. Staying human.", whoBody2: "He leads Anyone on the thesis that the next economic revolution should make human intelligence more valuable. Anyone is in development.", principles: "Principles", principleItems: [["Start with the part that can fail.", "Demos are easy to ship. The money path is where products fail, so I start there."], ["Check claims before publishing.", "If a claim cannot survive an audit, a test or a skeptical engineer, it does not go on this site."], ["Keep the team small.", "I use AI tools to get more done with fewer people. Tests and written decisions keep the speed honest."], ["Publish the architecture first.", "I put the design up for review before I have a pitch. The parts that survive criticism are the parts I build."]], now: "Now", nowBody: "Anyone is an Intelligence Network in development. The Anyone page explains the thesis and what it does not claim yet.", projects: "Projects", company: "Current work: an Intelligence Network in development.", companyBody: "Essays on intelligence networks, AI and building in public.", thoughtsBody: "Essays on intelligence networks, AI and building in public.", notesBody: "Longer pieces on AI, software and the ideas behind the work.", feedbackBody: "Feedback from readers and engineers, and the changes I made because of it.", fieldNotes: "Field notes", fieldBody: "Voice notes and videos, added as they are ready.", voice: "Voice Notes", voiceBody: "Unedited thoughts, spoken before they become essays.", videos: "Videos", videosBody: "A visual log of building, thinking and changing my mind." },
  it: { who: "Chi è Mattia Ciuni?", whoBody: "Mattia Ciuni è il Founder e CEO di Anyone, una Intelligence Network che esplora la Human Intelligence Economy. Building intelligence. Staying human.", whoBody2: "Guida Anyone con la tesi che la prossima rivoluzione economica debba rendere più preziosa l'intelligenza umana. Anyone è in sviluppo.", principles: "Principi", principleItems: [["Parti da ciò che può fallire.", "Le demo sono facili da spedire. È il percorso del denaro dove i prodotti si rompono, quindi inizio da lì."], ["Verifica le affermazioni prima di pubblicare.", "Se un'affermazione non supera un audit, un test o un ingegnere scettico, non finisce su questo sito."], ["Mantieni piccolo il team.", "Uso gli strumenti AI per fare di più con meno persone. I test e le decisioni scritte tengono onesta la velocità."], ["Pubblica prima l'architettura.", "Metto il progetto in revisione prima di avere un pitch. Le parti che superano le critiche sono quelle che costruisco."]], now: "Ora", nowBody: "Anyone è una Intelligence Network in sviluppo. La pagina Anyone spiega la tesi e ciò che non viene ancora affermato.", projects: "Progetti", company: "Lavoro attuale: una Intelligence Network in sviluppo.", companyBody: "Saggi su intelligence network, AI e costruire in pubblico.", thoughtsBody: "Saggi su intelligence network, AI e costruire in pubblico.", notesBody: "Testi più lunghi su AI, software e le idee dietro il lavoro.", feedbackBody: "Feedback di lettori e ingegneri, e le modifiche che ne sono seguite.", fieldNotes: "Note di campo", fieldBody: "Note vocali e video, aggiunti man mano che sono pronti.", voice: "Note vocali", voiceBody: "Pensieri non editati, parlati prima di diventare saggi.", videos: "Video", videosBody: "Un diario visivo del lavoro, del pensiero e dei cambi di idea." },
  fr: { who: "Qui est Mattia Ciuni ?", whoBody: "Mattia Ciuni est le Founder & CEO de Anyone, un Intelligence Network qui explore la Human Intelligence Economy. Building intelligence. Staying human.", whoBody2: "Il dirige Anyone autour d'une thèse : la prochaine révolution économique doit rendre l'intelligence humaine plus précieuse. Anyone est en développement.", principles: "Principes", principleItems: [["Commencer par ce qui peut échouer.", "Les démos sont faciles à livrer. C'est le parcours de l'argent qui casse les produits, alors je commence là."], ["Vérifier les affirmations avant de publier.", "Une affirmation qui ne résiste pas à un audit, à un test ou à un ingénieur sceptique ne va pas sur ce site."], ["Garder l'équipe petite.", "J'utilise les outils d'IA pour faire plus avec moins de personnes. Les tests et les décisions écrites gardent le rythme honnête."], ["Publier l'architecture d'abord.", "Je mets le design en revue avant d'avoir un pitch. Les parties qui survivent aux critiques sont celles que je construis."]], now: "Maintenant", nowBody: "Anyone est un Intelligence Network en développement. La page Anyone explique la thèse et ce qui n'est pas encore affirmé.", projects: "Projets", company: "Travail actuel : un Intelligence Network en développement.", companyBody: "Essais sur les intelligence networks, l'IA et le fait de construire en public.", thoughtsBody: "Essais sur les intelligence networks, l'IA et le fait de construire en public.", notesBody: "Des textes plus longs sur l'IA, le logiciel et les idées derrière le travail.", feedbackBody: "Les retours de lecteurs et d'ingénieurs, et les changements qui en ont suivi.", fieldNotes: "Notes de terrain", fieldBody: "Notes vocales et vidéos, ajoutées dès qu'elles sont prêtes.", voice: "Notes vocales", voiceBody: "Des pensées non retouchées, dites avant de devenir des essais.", videos: "Vidéos", videosBody: "Un journal visuel de la construction, de la réflexion et des changements d'avis." },
  es: { who: "¿Quién es Mattia Ciuni?", whoBody: "Mattia Ciuni es el Founder & CEO de Anyone, una Intelligence Network que explora la Human Intelligence Economy. Building intelligence. Staying human.", whoBody2: "Dirige Anyone con la tesis de que la próxima revolución económica debe hacer más valiosa la inteligencia humana. Anyone está en desarrollo.", principles: "Principios", principleItems: [["Empezar por lo que puede fallar.", "Las demos son fáciles de lanzar. El camino del dinero es donde se rompen los productos, así que empiezo ahí."], ["Verificar las afirmaciones antes de publicar.", "Si una afirmación no supera una auditoría, una prueba o a un ingeniero escéptico, no llega a este sitio."], ["Mantener el equipo pequeño.", "Uso herramientas de IA para hacer más con menos personas. Las pruebas y las decisiones escritas mantienen honesta la velocidad."], ["Publicar la arquitectura primero.", "Pongo el diseño a revisión antes de tener un pitch. Las partes que resisten las críticas son las que construyo."]], now: "Ahora", nowBody: "Anyone es una Intelligence Network en desarrollo. La página de Anyone explica la tesis y lo que todavía no se afirma.", projects: "Proyectos", company: "Trabajo actual: una Intelligence Network en desarrollo.", companyBody: "Ensayos sobre intelligence networks, IA y construir en público.", thoughtsBody: "Ensayos sobre intelligence networks, IA y construir en público.", notesBody: "Textos más largos sobre IA, software y las ideas detrás del trabajo.", feedbackBody: "Comentarios de lectores e ingenieros, y los cambios que provocaron.", fieldNotes: "Notas de campo", fieldBody: "Notas de voz y vídeos, añadidos a medida que estén listos.", voice: "Notas de voz", voiceBody: "Pensamientos sin editar, hablados antes de convertirse en ensayos.", videos: "Vídeos", videosBody: "Un diario visual de construir, pensar y cambiar de opinión." },
  de: { who: "Wer ist Mattia Ciuni?", whoBody: "Mattia Ciuni ist Founder & CEO von Anyone, ein Intelligence Network, das die Human Intelligence Economy erkundet. Building intelligence. Staying human.", whoBody2: "Er leitet Anyone mit der These, dass die nächste wirtschaftliche Revolution menschliche Intelligenz wertvoller machen sollte. Anyone ist in Entwicklung.", principles: "Prinzipien", principleItems: [["Mit dem Teil beginnen, der scheitern kann.", "Demos sind schnell ausgeliefert. Am Geldweg brechen Produkte, also beginne ich dort."], ["Aussagen prüfen, bevor sie veröffentlicht werden.", "Wenn eine Behauptung kein Audit, keinen Test oder einen skeptischen Ingenieur übersteht, kommt sie nicht auf diese Website."], ["Das Team klein halten.", "Ich nutze KI-Tools, um mit weniger Menschen mehr zu schaffen. Tests und schriftliche Entscheidungen halten das Tempo ehrlich."], ["Die Architektur zuerst veröffentlichen.", "Ich stelle das Design zur Prüfung, bevor ich einen Pitch habe. Was die Kritik übersteht, wird gebaut."]], now: "Jetzt", nowBody: "Anyone ist ein Intelligence Network in Entwicklung. Die Anyone-Seite erklärt die These und was noch nicht behauptet wird.", projects: "Projekte", company: "Aktuelle Arbeit: ein Intelligence Network in Entwicklung.", companyBody: "Essays über Intelligence Networks, KI und das Bauen in der Öffentlichkeit.", thoughtsBody: "Essays über Intelligence Networks, KI und das Bauen in der Öffentlichkeit.", notesBody: "Längere Texte über KI, Software und die Ideen hinter der Arbeit.", feedbackBody: "Feedback von Lesern und Ingenieuren und die Änderungen, die daraus folgten.", fieldNotes: "Feldnotizen", fieldBody: "Sprachnotizen und Videos, ergänzt, sobald sie fertig sind.", voice: "Sprachnotizen", voiceBody: "Unbearbeitete Gedanken, gesprochen bevor sie zu Essays werden.", videos: "Videos", videosBody: "Ein visuelles Protokoll vom Bauen, Denken und Umdenken." },
};

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => SECTIONS.map((slug) => ({ locale, slug })));
}

export const dynamicParams = false;

function sectionText(locale: Locale, section: Section) {
  const text = copy[locale];
  const home = homeCopy[locale];
  const content: Record<Section, { title: string; body: string }> = {
    about: { title: text.about, body: text.aboutBody }, work: { title: text.work, body: text.workBody }, thoughts: { title: text.thoughts, body: text.shortThoughts }, notes: { title: text.notes, body: text.longNotes }, feedback: { title: text.feedback, body: text.feedbackBody }, privacy: { title: text.privacy, body: locale === "it" ? "Come raccolgo, uso e proteggo i dati quando visiti questo sito." : "How this site collects, uses and protects information when you visit." }, terms: { title: text.terms, body: locale === "it" ? "Le regole che si applicano all'uso di questo sito e dei suoi contenuti." : "The rules that apply when you use this site and its public content." }, cookies: { title: text.cookies, body: locale === "it" ? "Le tecnologie di archiviazione usate da questo sito." : "The storage technologies used by this site." }, legal: { title: text.legal, body: locale === "it" ? "Documenti, contatti e informazioni legali del sito." : "Site documents, contacts and legal information." }, newsletter: { title: text.newsletter, body: locale === "it" ? "Una email a settimana: cosa ho spedito, cosa si è rotto e cosa ho deciso." : "One email a week: what I shipped, what broke and what I decided." }, link: { title: text.link, body: text.founder }, "voice-notes": { title: home.voice, body: home.voiceBody }, videos: { title: home.videos, body: home.videosBody },
    accessibility: { title: legalExtraTitles[locale].accessibility, body: legalExtraCopy[locale].accessibility[0] },
    "ai-transparency": { title: legalExtraTitles[locale]["ai-transparency"], body: legalExtraCopy[locale]["ai-transparency"][0] },
    mcp: { title: "MCP server", body: locale === "it" ? "Server Model Context Protocol pubblico e in sola lettura per la conoscenza pubblica di Mattia Ciuni. Documentazione tecnica in inglese." : "Public read-only Model Context Protocol server for Mattia Ciuni's public knowledge. Technical documentation is maintained in English." },
    intelligence: { title: "Intelligence", body: locale === "it" ? "Una snapshot pubblica della conoscenza, servita attraverso protocolli aperti. Documentazione tecnica in inglese." : "One public knowledge snapshot served through open protocols. Technical documentation is maintained in English." },
    api: { title: "REST API", body: locale === "it" ? "API REST v1 in sola lettura per la conoscenza pubblica. Documentazione tecnica in inglese." : "Read-only REST API v1 for the public knowledge snapshot. Technical documentation is maintained in English." },
    dataset: { title: "Dataset", body: locale === "it" ? "Dataset pubblico versionato con checksum e manifest. Documentazione tecnica in inglese." : "Versioned public dataset with checksums and manifest. Technical documentation is maintained in English." },
    graph: { title: "Knowledge graph", body: locale === "it" ? "Grafo deterministico e versionato della conoscenza pubblica. Documentazione tecnica in inglese." : "Deterministic versioned graph of the public knowledge. Technical documentation is maintained in English." },
    sparql: { title: "SPARQL", body: locale === "it" ? "Endpoint SPARQL 1.1 in sola lettura sul grafo pubblico. Documentazione tecnica in inglese." : "Read-only SPARQL 1.1 endpoint over the public graph. Technical documentation is maintained in English." },
  };
  return content[section];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw) || !SECTIONS.includes(slug as Section)) return {};
  const item = sectionText(raw, slug as Section);
  const isVoice = slug === "voice-notes";
  const indexable = !isVoice || voiceNotesIndexable(raw);
  return { title: item.title, description: item.body, ...(isVoice ? { robots: { index: indexable, follow: true } } : {}), alternates: { canonical: `/${raw}/${slug}/`, ...(indexable ? { languages: isVoice ? voiceNotesAlternates() : languageAlternates(`/${slug}/`) } : {}) }, openGraph: { type: "website", url: `/${raw}/${slug}/`, siteName: "Mattia Ciuni", title: item.title, description: item.body, images: socialImages("/og.png", item.title).og } };
}

const archiveLabels: Record<Locale, string> = { en: "Public archive", it: "Archivio pubblico", fr: "Archive publique", es: "Archivo público", de: "Öffentliches Archiv" };
const archiveDescriptions: Record<Locale, string> = { en: "Earlier projects, kept with their original dates.", it: "Lavori precedenti, conservati con le loro date originali.", fr: "Travaux antérieurs, conservés avec leurs dates d'origine.", es: "Trabajo anterior, conservado con sus fechas originales.", de: "Frühere Arbeiten, mit ihren ursprünglichen Daten." };
const rolePrefix: Record<Locale, string> = { en: "Founder & CEO of", it: "Founder e CEO di", fr: "Founder & CEO de", es: "Founder & CEO de", de: "Founder & CEO von" };

export function LocalizedHome({ locale }: { locale: Locale }) {
  const text = copy[locale]; const home = homeCopy[locale]; const ui = uiCopy[locale];
  const prefix = locale === "en" ? "" : `/${locale}`;
  const projectHref = `${prefix}/work/anyone/`;
  const archiveHref = `${prefix}/work/archive/`;
  const base = site.url.replace(/\/$/, "");
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${base}/#mattia-ciuni`,
    identifier: identityRegistry.personId,
    name: identity.person,
    url: site.url,
    jobTitle: identity.role,
    image: profileImageJsonLd(base),
    worksFor: { "@id": `${base}/#organization` },
    sameAs: Object.values(site.social),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <header className="mb-14 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mb-24"><Image src="/mattia.webp" alt="Mattia Ciuni" width={80} height={80} className="h-10 w-10 shrink-0 rounded-full object-cover" /><h1 className="m-0 font-serif text-lg font-semibold">Mattia Ciuni</h1><p className="m-0 w-full text-sm text-gray-1000 sm:w-auto sm:text-base">{rolePrefix[locale]} <Link href={projectHref} className="font-semibold text-gray-1200">Anyone</Link></p></header>
      <div className="mb-16 space-y-6 text-text-paragraph sm:mb-24"><MilanClock className="text-gray-1000" initialIso={new Date().toISOString()} /><p className="m-0">{text.homeLead} <Link href={projectHref} className="article-underline">Anyone</Link>. {text.homeBody}</p><p className="m-0 font-serif text-lg font-semibold text-gray-1100">{identity.tagline}</p><p className="m-0">{locale === "it" ? "Pubblico il lavoro e i test che lo verificano, e scelgo le persone per gli artefatti, non per i titoli. Scrivimi a " : locale === "fr" ? "Je publie le travail et les tests qui le vérifient, et je recrute sur les artefacts, pas sur les titres. Écrivez-moi à " : locale === "es" ? "Publico el trabajo y las pruebas que lo verifican, y elijo a las personas por sus artefactos, no por sus títulos. Escríbeme a " : locale === "de" ? "Ich veröffentliche die Arbeit und die Tests dahinter, und ich stelle nach Artefakten ein, nicht nach Titeln. Schreib mir an " : "I publish the work and the tests behind it, and I hire on artifacts, not titles. Reach me at "}<CopyEmail />.</p></div>
      <section aria-labelledby="localized-about" className="mb-16 sm:mb-24"><h2 id="localized-about" className="mb-4 font-serif text-3xl font-semibold"><Link href={`/${locale}/about/`} className="hover:underline underline-offset-4">{home.who}</Link></h2><p className="m-0 text-text-paragraph">{home.whoBody}</p><p className="mt-4 m-0 text-text-paragraph">{home.whoBody2}</p></section>
      <section aria-labelledby="localized-principles" className="mb-16 sm:mb-24"><h2 id="localized-principles" className="mb-4 font-serif text-3xl font-semibold">{home.principles}</h2><ul className="m-0 list-disc space-y-5 pl-5">{home.principleItems.map(([title, body]) => <li key={title}><p className="m-0 font-serif font-semibold">{title}</p><p className="m-0 text-gray-1000">{body}</p></li>)}</ul></section>
      <section aria-labelledby="localized-now" className="mb-16 sm:mb-24"><h2 id="localized-now" className="mb-4 font-serif text-3xl font-semibold">{home.now}</h2><p className="m-0 text-text-paragraph">{home.nowBody}</p></section>
      <section aria-labelledby="localized-projects" className="mb-16 sm:mb-24"><h2 id="localized-projects" className="mb-2 font-serif text-3xl font-semibold"><Link href={`/${locale}/work/`} className="hover:underline underline-offset-4">{home.projects}</Link></h2><ul className="m-0 list-none divide-y divide-gray-300 p-0"><li><Link href={projectHref} className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5"><span className="font-medium">Anyone</span><span className="text-gray-1000">{home.company}</span><ChevronRight className="h-4 w-4 self-center text-gray-1000" /></Link></li><li><Link href={archiveHref} className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5"><span className="font-medium">{archiveLabels[locale]}</span><span className="text-gray-1000">{archiveDescriptions[locale]}</span><ChevronRight className="h-4 w-4 self-center text-gray-1000" /></Link></li><li><Link href={`/${locale}/thoughts/`} className="group grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5"><span className="font-medium">{text.thoughts}</span><span className="text-gray-1000">{home.companyBody}</span><ChevronRight className="h-4 w-4 self-center text-gray-1000" /></Link></li></ul></section>
      <section aria-labelledby="localized-thoughts" className="mb-16 sm:mb-24"><h2 id="localized-thoughts" className="mb-2 font-serif text-3xl font-semibold">{text.thoughts}</h2><ul className="m-0 list-none divide-y divide-gray-300 p-0">{/* Le ultime cinque, come sulla home in inglese: un elenco che cresce con il blog fa crescere la pagina a ogni articolo. */}{posts.slice(0, 5).map((post) => <li key={post.slug}><Link href={`/${locale}/thoughts/${post.slug}/`}
 className="group flex min-w-0 flex-col items-start gap-1.5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"><span className="min-w-0 font-serif font-semibold">{post.title}</span><span className="flex items-center gap-2 text-sm text-gray-1000">{post.category}<ChevronRight className="h-4 w-4" /></span></Link></li>)}</ul></section>
      <section aria-labelledby="localized-notes" className="mb-16 sm:mb-24"><div className="mb-2 flex flex-wrap items-baseline justify-between gap-4"><h2 id="localized-notes" className="font-serif text-3xl font-semibold">{text.notes}</h2><Link href={`/${locale}/notes/`} className="text-sm text-gray-1000">{ui.allNotes}</Link></div><p className="mb-6 max-w-[600px] text-text-paragraph">{home.notesBody}</p><ul className="m-0 list-none divide-y divide-gray-300 p-0">{notes.slice(0, 5).map((note) => <li key={note.slug}><Link href={`/${locale}/notes/${note.slug}/`}
 className="group flex flex-wrap items-baseline justify-between gap-4 py-3.5"><span className="font-serif font-semibold">{note.title}</span><span className="text-sm text-gray-1000">{note.date}<ChevronRight className="ml-2 inline h-4 w-4" /></span></Link></li>)}</ul></section>
      <section aria-labelledby="localized-feedback" className="mb-16 sm:mb-24"><div className="mb-2 flex flex-wrap items-baseline justify-between gap-4"><h2 id="localized-feedback" className="font-serif text-3xl font-semibold">{text.feedback}</h2><Link href={`/${locale}/feedback/`} className="text-sm text-gray-1000">{ui.allFeedback}</Link></div><p className="mb-6 max-w-[600px] text-text-paragraph">{home.feedbackBody}</p><ul className="m-0 list-none rounded-3xl bg-gray-100 p-0">{feedback.map((item) => <li key={item.slug}><Link href={`/${locale}/feedback/${item.slug}/`}
 className="group flex min-w-0 flex-wrap items-baseline justify-between gap-4 px-5 py-4"><span className="font-serif font-semibold">{item.title}</span><span className="flex items-center gap-2 text-sm text-gray-1000">{item.author}<ChevronRight className="h-4 w-4" /></span></Link></li>)}</ul><div className="mt-6"><FeedbackModalButton label={text.sendFeedback} locale={locale} /></div></section>
      <section aria-labelledby="localized-newsletter" className="mb-16 sm:mb-24"><h2 id="localized-newsletter" className="mb-2 font-serif text-3xl font-semibold">{text.newsletter}</h2><NewsletterSection locale={locale} showHeading={false} /></section>
      <section aria-labelledby="localized-field-notes" className="mb-16 sm:mb-24"><div className="mb-2 flex flex-wrap items-baseline justify-between gap-4"><h2 id="localized-field-notes" className="font-serif text-3xl font-semibold">{home.fieldNotes}</h2><span className="text-sm text-gray-1000">{ui.inProgress}</span></div><p className="mb-6 max-w-[600px] text-text-paragraph">{home.fieldBody}</p><div className="grid gap-4 sm:grid-cols-2"><Link href={`/${locale}/voice-notes/`} className="group border-t border-gray-300 pt-4"><span className="font-serif text-3xl font-semibold">{home.voice}</span><p className="mt-2 text-sm leading-relaxed text-gray-1000">{home.voiceBody}</p></Link><Link href={`/${locale}/videos/`} className="group border-t border-gray-300 pt-4"><span className="font-serif text-3xl font-semibold">{home.videos}</span><p className="mt-2 text-sm leading-relaxed text-gray-1000">{home.videosBody}</p></Link></div></section>
    </>
  );
}

export default async function LocalizedSectionRoute({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw) || !SECTIONS.includes(slug as Section)) notFound();
  const base = site.url.replace(/\/$/, "");
  const personJsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${base}/#mattia-ciuni`,
    identifier: identityRegistry.personId,
    name: identity.person,
    url: site.url,
    jobTitle: identity.role,
    image: profileImageJsonLd(base),
    worksFor: { "@id": `${base}/#organization` },
    sameAs: Object.values(site.social),
  };
  return (
    <div lang={raw}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <LocalizedSection locale={raw as Locale} section={slug as Section} />
    </div>
  );
}
