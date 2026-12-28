import type { Locale } from "./i18n";

/**
 * Public accessibility and AI transparency copy in every site locale.
 * English is the source text; translations keep the same facts and claims.
 */
export const legalExtraTitles: Record<Locale, { accessibility: string; "ai-transparency": string }> = {
  en: { accessibility: "Accessibility", "ai-transparency": "AI Transparency" },
  it: { accessibility: "Accessibilità", "ai-transparency": "Trasparenza AI" },
  fr: { accessibility: "Accessibilité", "ai-transparency": "Transparence IA" },
  es: { accessibility: "Accesibilidad", "ai-transparency": "Transparencia IA" },
  de: { accessibility: "Barrierefreiheit", "ai-transparency": "KI-Transparenz" },
};

export const legalExtraCopy: Record<Locale, { accessibility: string[]; "ai-transparency": string[] }> = {
  en: {
    accessibility: [
      "This site targets WCAG 2.2 Level AA. The goal is a site that works with a keyboard, a screen reader, reduced motion and both light and dark themes.",
      "The interface uses semantic HTML, native dialogs and form controls, visible focus states and text alternatives for images. Decorative images are hidden from assistive technology.",
      "Accessibility issues can be reported to m@knowcomputer.com. Reports are read and fixed when confirmed.",
    ],
    "ai-transparency": [
      "This site uses artificial intelligence in a small number of specific ways. This page describes each one.",
      "The Personal Mind widget is an AI representation of Mattia Ciuni, based on his public knowledge and perspectives. It is not Mattia personally responding. It answers from published content and runs on the visitor's device where possible. Conversations stay in the browser and can be cleared at any time.",
      "Article illustrations and Open Graph images are generated deterministically from each article's own text by a mathematical dot-field engine. They are not produced by a generative image model and are labelled as generative editorial art.",
      "Voice features, where available, use a disclosed synthetic voice. Mattia Ciuni's personal voice model is not distributed until authorization and legal requirements are documented.",
    ],
  },
  it: {
    accessibility: [
      "Questo sito punta al livello WCAG 2.2 AA. L'obiettivo è un sito utilizzabile da tastiera, con screen reader, movimento ridotto e temi chiaro e scuro.",
      "L'interfaccia usa HTML semantico, dialog e controlli di form nativi, stati di focus visibili e testi alternativi per le immagini. Le immagini decorative sono nascoste alle tecnologie assistive.",
      "I problemi di accessibilità si segnalano a m@knowcomputer.com. Le segnalazioni vengono lette e corrette quando confermate.",
    ],
    "ai-transparency": [
      "Questo sito usa l'intelligenza artificiale in un numero limitato di modi specifici. Questa pagina li descrive.",
      "Il widget Personal Mind è una rappresentazione AI di Mattia Ciuni, basata sulla sua conoscenza e sulle sue prospettive pubbliche. Non è Mattia che risponde personalmente. Risponde da contenuti pubblicati e gira sul dispositivo del visitatore quando possibile. Le conversazioni restano nel browser e si possono cancellare in qualsiasi momento.",
      "Le illustrazioni degli articoli e le immagini Open Graph sono generate in modo deterministico dal testo di ogni articolo con un motore matematico a campo di punti. Non sono prodotte da un modello generativo di immagini e sono etichettate come arte editoriale generativa.",
      "Le funzioni vocali, dove disponibili, usano una voce sintetica dichiarata. Il modello vocale personale di Mattia Ciuni non viene distribuito finché autorizzazione e requisiti legali non sono documentati.",
    ],
  },
  fr: {
    accessibility: [
      "Ce site vise le niveau WCAG 2.2 AA. L'objectif est un site utilisable au clavier, avec un lecteur d'écran, un mouvement réduit et des thèmes clair et sombre.",
      "L'interface utilise du HTML sémantique, des dialogues et des contrôles de formulaire natifs, des états de focus visibles et des alternatives textuelles pour les images. Les images décoratives sont masquées aux technologies d'assistance.",
      "Les problèmes d'accessibilité peuvent être signalés à m@knowcomputer.com. Les signalements sont lus et corrigés lorsqu'ils sont confirmés.",
    ],
    "ai-transparency": [
      "Ce site utilise l'intelligence artificielle dans un petit nombre de cas précis. Cette page les décrit.",
      "Le widget Personal Mind est une représentation IA de Mattia Ciuni, fondée sur ses connaissances et perspectives publiques. Ce n'est pas Mattia qui répond personnellement. Il répond à partir de contenus publiés et s'exécute sur l'appareil du visiteur lorsque c'est possible. Les conversations restent dans le navigateur et peuvent être effacées à tout moment.",
      "Les illustrations des articles et les images Open Graph sont générées de façon déterministe à partir du texte de chaque article par un moteur mathématique de champ de points. Elles ne sont pas produites par un modèle génératif d'images et sont étiquetées comme art éditorial génératif.",
      "Les fonctions vocales, lorsqu'elles existent, utilisent une voix synthétique déclarée. Le modèle vocal personnel de Mattia Ciuni n'est pas distribué avant documentation de l'autorisation et des exigences légales.",
    ],
  },
  es: {
    accessibility: [
      "Este sitio apunta al nivel WCAG 2.2 AA. El objetivo es un sitio usable con teclado, lector de pantalla, movimiento reducido y temas claro y oscuro.",
      "La interfaz usa HTML semántico, diálogos y controles de formulario nativos, estados de foco visibles y texto alternativo para las imágenes. Las imágenes decorativas quedan ocultas a las tecnologías de asistencia.",
      "Los problemas de accesibilidad se pueden comunicar a m@knowcomputer.com. Los avisos se leen y se corrigen cuando se confirman.",
    ],
    "ai-transparency": [
      "Este sitio usa inteligencia artificial en un número limitado de formas concretas. Esta página describe cada una.",
      "El widget Personal Mind es una representación con IA de Mattia Ciuni, basada en su conocimiento y sus perspectivas públicas. No es Mattia respondiendo personalmente. Responde a partir de contenido publicado y se ejecuta en el dispositivo del visitante cuando es posible. Las conversaciones se quedan en el navegador y se pueden borrar en cualquier momento.",
      "Las ilustraciones de los artículos y las imágenes Open Graph se generan de forma determinista a partir del texto de cada artículo con un motor matemático de campo de puntos. No las produce un modelo generativo de imágenes y se etiquetan como arte editorial generativo.",
      "Las funciones de voz, cuando están disponibles, usan una voz sintética declarada. El modelo de voz personal de Mattia Ciuni no se distribuye hasta que se documenten la autorización y los requisitos legales.",
    ],
  },
  de: {
    accessibility: [
      "Diese Website strebt WCAG 2.2 Level AA an. Das Ziel ist eine Website, die mit Tastatur, Screenreader, reduzierter Bewegung sowie hellem und dunklem Thema funktioniert.",
      "Die Oberfläche nutzt semantisches HTML, native Dialoge und Formularelemente, sichtbare Fokus-Zustände und Alternativtexte für Bilder. Dekorative Bilder sind für assistive Technologien ausgeblendet.",
      "Barrierefreiheitsprobleme können an m@knowcomputer.com gemeldet werden. Meldungen werden gelesen und behoben, wenn sie bestätigt sind.",
    ],
    "ai-transparency": [
      "Diese Website nutzt künstliche Intelligenz in wenigen konkreten Fällen. Diese Seite beschreibt jeden davon.",
      "Das Personal-Mind-Widget ist eine KI-Darstellung von Mattia Ciuni, basiert auf seinem öffentlichen Wissen und seinen Perspektiven. Es ist nicht Mattia, der persönlich antwortet. Es antwortet aus veröffentlichten Inhalten und läuft, wenn möglich, auf dem Gerät des Besuchers. Gespräche bleiben im Browser und können jederzeit gelöscht werden.",
      "Artikelillustrationen und Open-Graph-Bilder werden deterministisch aus dem Text des jeweiligen Artikels mit einer mathematischen Punktfeld-Engine erzeugt. Sie stammen nicht aus einem generativen Bildmodell und sind als generative redaktionelle Kunst gekennzeichnet.",
      "Sprachfunktionen nutzen, wo verfügbar, eine offengelegte synthetische Stimme. Mattia Ciunis persönliches Stimmmodell wird nicht verbreitet, bevor Genehmigung und rechtliche Anforderungen dokumentiert sind.",
    ],
  },
};
