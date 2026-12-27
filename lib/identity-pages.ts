import type { Locale } from "./i18n";

export type IdentitySection = {
  heading: string;
  paragraphs: string[];
};

export type IdentityLink = {
  label: string;
  href: string;
  external?: boolean;
};

export type ToMindsCopy = {
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lead: string;
  status: string;
  sections: IdentitySection[];
  linksHeading: string;
  links: IdentityLink[];
};

export type ArchiveEntry = {
  id: string;
  name: string;
  badge: string;
  body: string;
  links: IdentityLink[];
};

export type ArchiveCopy = {
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lead: string;
  entries: ArchiveEntry[];
  closing: string;
  links: IdentityLink[];
};

export const identityPages: Record<
  Locale,
  { project: ToMindsCopy; archive: ArchiveCopy }
> = {
  en: {
    project: {
      title: "To Minds — an Intelligence Network in development",
      description:
        "To Minds is an Intelligence Network in development: human knowledge, consent and verified economic participation, aimed at a Human Intelligence Economy.",
      eyebrow: "Current focus",
      h1: "To Minds is an Intelligence Network in development.",
      lead: "The ambition is the Human Intelligence Economy: a network that makes human knowledge, experience and capability more accessible, and creates sustainable economic opportunities for the people behind it.",
      status: "Status: in development · As of 27 December 2026",
      sections: [
        {
          heading: "What the idea means",
          paragraphs: [
            "To Minds starts from the problem a person is trying to solve, not from the name of someone they already know. The design thesis connects relevant human knowledge and perspectives, authorized capabilities, verifiable outcomes and sustainable economic participation.",
            "These are directions for the work, not claims that every capability is live. To Minds is in development, and this site separates the direction from verified product evidence.",
          ],
        },
        {
          heading: "Why the category is an Intelligence Network",
          paragraphs: [
            "A social network connects people through feeds. A search engine organizes documents. A chatbot answers from a model. An Intelligence Network is different: it is a proposed infrastructure for human knowledge, capability and economic participation.",
            "That infrastructure has to be built around consent, attribution and the ability to say that it does not know. A useful answer should show where it comes from, and a person whose knowledge is represented should be able to control what is represented and when permission ends.",
          ],
        },
        {
          heading: "How the economics are meant to work",
          paragraphs: [
            "Any economic model must reward genuine contribution rather than raw activity. That means real economic backing, visible labels for sponsored intelligence, independent organic relevance, safeguards against abuse and a way to handle disputes.",
            "The plan is to test these mechanisms with evidence before presenting them as a business. Credits that are not backed by real value should not become withdrawable money just because an interface displays a number.",
          ],
        },
        {
          heading: "What is not claimed yet",
          paragraphs: [
            "To Minds does not announce a launch date, pricing, live product features, customers or funding here. It also does not claim that To Minds is a legal successor to Know Computer.",
            "Know Computer, Celeste, Payle, Ceilya and Noesia are earlier projects. They remain part of my public work archive. When a new fact is verified, it will be dated and attributed.",
          ],
        },
      ],
      linksHeading: "Keep reading",
      links: [
        { label: "About Mattia Ciuni", href: "/about/" },
        { label: "Work archive", href: "/work/archive/" },
        { label: "All thoughts", href: "/thoughts/" },
      ],
    },
    archive: {
      title: "Work archive — Celeste, Payle, Ceilya, Noesia, Know Computer",
      description:
        "A historical record of earlier projects by Mattia Ciuni: Celeste, Payle, Ceilya, Noesia and Know Computer. Earlier work, not current focus.",
      eyebrow: "Archive",
      h1: "Earlier work, kept as history.",
      lead: "This archive records projects that came before To Minds. They are not my current work. I keep them visible because the questions and the lessons are part of the public record.",
      entries: [
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Earlier company · 2026",
          body: "A personal context layer for the AI era. The founder essay dated 9 October 2026 explains why I built it, and the note dated 9 October 2026 records the name change from Noesia to Know Computer.",
          links: [
            { label: "Read Why I'm Building Know Computer", href: "/thoughts/why-im-building-knowcomputer/" },
            { label: "Read the founder update", href: "/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "noesia",
          name: "Noesia",
          badge: "Earlier name · before 9 October 2026",
          body: "Financial infrastructure for AI agents and the earlier name of Know Computer. The preserved articles on agent payments, authorization and receipts were written under this name.",
          links: [
            { label: "The money layer for AI agents", href: "/thoughts/money-layer-for-ai-agents/" },
            { label: "Noesia is now Know Computer", href: "/notes/noesia-is-now-know-computer/" },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Earlier project",
          body: "Earlier work on payments for AI agents: budgets, authorization rules and the problem of an agent that completes the work and stops at the checkout step.",
          links: [
            { label: "Why AI agents keep stopping at checkout", href: "/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
        {
          id: "ceilya",
          name: "Ceilya",
          badge: "Earlier project",
          body: "An earlier project mentioned in the preserved history of my work. No extended public description is published here.",
          links: [],
        },
        {
          id: "celeste",
          name: "Celeste",
          badge: "Earlier project",
          body: "An AI browser built before Know Computer. The experience exposed the last-ten-percent problem: an agent could finish the work and still stop at the payment step.",
          links: [
            { label: "The difference between an AI assistant and an autonomous agent", href: "/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
      ],
      closing: "Dates on this page come from existing published notes. Know Computer is not presented as my current company. My current focus is To Minds.",
      links: [
        { label: "To Minds — current focus", href: "/work/to-minds/" },
        { label: "Work overview", href: "/work/" },
        { label: "About Mattia Ciuni", href: "/about/" },
      ],
    },
  },
  it: {
    project: {
      title: "To Minds — una Intelligence Network in sviluppo",
      description:
        "To Minds è una Intelligence Network in sviluppo: conoscenza umana, consenso e partecipazione economica verificata, verso la Human Intelligence Economy.",
      eyebrow: "Focus attuale",
      h1: "To Minds è una Intelligence Network in sviluppo.",
      lead: "L'ambizione è la Human Intelligence Economy: una rete che rende più accessibili conoscenza, esperienza e capacità umane e crea opportunità economiche sostenibili per le persone che le producono.",
      status: "Stato: in sviluppo · Al 27 dicembre 2026",
      sections: [
        {
          heading: "Che cosa significa l'idea",
          paragraphs: [
            "To Minds parte dal problema che una persona sta cercando di risolvere, non dal nome di qualcuno che già conosce. La tesi progetta un collegamento tra conoscenza e prospettive umane rilevanti, capacità autorizzate, esiti verificabili e partecipazione economica sostenibile.",
            "Sono direzioni di lavoro, non affermazioni che ogni capacità sia già attiva. To Minds è in sviluppo e questo sito separa la direzione dall'evidenza verificata sul prodotto.",
          ],
        },
        {
          heading: "Perché la categoria è una Intelligence Network",
          paragraphs: [
            "Un social network collega le persone attraverso feed. Un motore di ricerca organizza documenti. Un chatbot risponde da un modello. Una Intelligence Network è diversa: è un'infrastruttura proposta per conoscenza umana, capacità e partecipazione economica.",
            "Quell'infrastruttura deve nascere intorno a consenso, attribuzione e capacità di dire che non sa. Una risposta utile dovrebbe mostrare da dove viene, e chi mette a disposizione la propria conoscenza dovrebbe poter controllare che cosa viene rappresentato e quando il permesso finisce.",
          ],
        },
        {
          heading: "Come dovrebbe funzionare l'economia",
          paragraphs: [
            "Qualsiasi modello economico deve premiare un contributo reale, non l'attività fine a sé stessa. Servono copertura economica reale, etichette visibili per l'intelligence sponsorizzata, rilevanza organica indipendente, protezioni contro gli abusi e un modo per gestire le controversie.",
            "Il piano è testare questi meccanismi con evidenza prima di presentarli come business. Crediti non coperti da valore reale non dovrebbero diventare denaro prelevabile solo perché un'interfaccia mostra un numero.",
          ],
        },
        {
          heading: "Che cosa non è ancora affermato",
          paragraphs: [
            "Qui To Minds non annuncia data di lancio, prezzi, funzioni attive, clienti o finanziamenti. Non afferma nemmeno che To Minds sia il successore legale di Know Computer.",
            "Know Computer, Celeste, Payle, Ceilya e Noesia sono progetti precedenti. Restano parte del mio archivio pubblico. Quando un nuovo fatto sarà verificato, avrà una data e una fonte.",
          ],
        },
      ],
      linksHeading: "Continua a leggere",
      links: [
        { label: "Chi è Mattia Ciuni", href: "/it/about/" },
        { label: "Archivio dei lavori", href: "/it/work/archive/" },
        { label: "Tutti i pensieri", href: "/it/thoughts/" },
      ],
    },
    archive: {
      title: "Archivio — Celeste, Payle, Ceilya, Noesia, Know Computer",
      description:
        "Registro storico dei progetti precedenti di Mattia Ciuni: Celeste, Payle, Ceilya, Noesia e Know Computer. Lavori passati, non il focus attuale.",
      eyebrow: "Archivio",
      h1: "Lavori precedenti, conservati come storia.",
      lead: "Questo archivio registra i progetti che hanno preceduto To Minds. Non sono il mio lavoro attuale. Li lascio visibili perché domande e lezioni fanno parte del registro pubblico.",
      entries: [
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Azienda precedente · 2026",
          body: "Un context layer personale per l'era AI. Il saggio del fondatore del 9 ottobre 2026 spiega perché l'ho costruito; la nota del 9 ottobre 2026 registra il cambio di nome da Noesia a Know Computer.",
          links: [
            { label: "Perché sto costruendo Know Computer", href: "/it/thoughts/why-im-building-knowcomputer/" },
            { label: "La nota del fondatore", href: "/it/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "noesia",
          name: "Noesia",
          badge: "Nome precedente · prima del 9 ottobre 2026",
          body: "Infrastruttura finanziaria per agenti AI e nome precedente di Know Computer. Gli articoli conservati su pagamenti, autorizzazione e ricevute degli agenti sono stati scritti con questo nome.",
          links: [
            { label: "Il money layer per gli agenti AI", href: "/it/thoughts/money-layer-for-ai-agents/" },
            { label: "Noesia è ora Know Computer", href: "/it/notes/noesia-is-now-know-computer/" },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Progetto precedente",
          body: "Lavoro precedente sui pagamenti per agenti AI: budget, regole di autorizzazione e il problema di un agente che completa il lavoro e si ferma al checkout.",
          links: [
            { label: "Perché gli agenti AI si fermano al checkout", href: "/it/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
        {
          id: "ceilya",
          name: "Ceilya",
          badge: "Progetto precedente",
          body: "Un progetto precedente citato nella storia conservata del mio lavoro. Qui non è pubblicata una descrizione estesa.",
          links: [],
        },
        {
          id: "celeste",
          name: "Celeste",
          badge: "Progetto precedente",
          body: "Un browser AI costruito prima di Know Computer. L'esperienza ha mostrato il problema dell'ultimo dieci per cento: un agente può finire il lavoro e fermarsi al pagamento.",
          links: [
            { label: "La differenza tra assistente AI e agente autonomo", href: "/it/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
      ],
      closing: "Le date di questa pagina vengono dalle note già pubblicate. Know Computer non è presentata come la mia azienda attuale. Il focus attuale è To Minds.",
      links: [
        { label: "To Minds — focus attuale", href: "/it/work/to-minds/" },
        { label: "Panoramica del lavoro", href: "/it/work/" },
        { label: "Chi è Mattia Ciuni", href: "/it/about/" },
      ],
    },
  },
  fr: {
    project: {
      title: "To Minds — un Intelligence Network en développement",
      description:
        "To Minds est un Intelligence Network en développement : connaissance humaine, consentement et participation économique vérifiée.",
      eyebrow: "Focus actuel",
      h1: "To Minds est un Intelligence Network en développement.",
      lead: "L'ambition est la Human Intelligence Economy : un réseau qui rend la connaissance, l'expérience et les capacités humaines plus accessibles, et crée des opportunités économiques durables pour les personnes qui les portent.",
      status: "Statut : en développement · Au 27 décembre 2026",
      sections: [
        {
          heading: "Ce que l'idée signifie",
          paragraphs: [
            "To Minds part du problème qu'une personne cherche à résoudre, pas du nom de quelqu'un qu'elle connaît déjà. La thèse relie la connaissance et les perspectives humaines pertinentes, les capacités autorisées, les résultats vérifiables et la participation économique durable.",
            "Ce sont des directions de travail, pas des affirmations que chaque capacité est déjà active. To Minds est en développement et ce site sépare la direction de la preuve produit vérifiée.",
          ],
        },
        {
          heading: "Pourquoi la catégorie est un Intelligence Network",
          paragraphs: [
            "Un réseau social relie les personnes par des fils d'actualité. Un moteur de recherche organise des documents. Un chatbot répond à partir d'un modèle. Un Intelligence Network est différent : c'est une infrastructure proposée pour la connaissance humaine, les capacités et la participation économique.",
            "Cette infrastructure doit être construite autour du consentement, de l'attribution et de la capacité à dire qu'elle ne sait pas. Une réponse utile doit montrer d'où elle vient, et une personne dont la connaissance est représentée doit pouvoir contrôler ce qui est représenté et quand la permission s'arrête.",
          ],
        },
        {
          heading: "Comment l'économie devrait fonctionner",
          paragraphs: [
            "Tout modèle économique doit récompenser une contribution réelle, pas l'activité en soi. Il faut une couverture économique réelle, des étiquettes visibles pour l'intelligence sponsorisée, une pertinence organique indépendante, des protections contre les abus et un moyen de traiter les litiges.",
            "Le plan est de tester ces mécanismes avec des preuves avant de les présenter comme une activité. Des crédits non adossés à une valeur réelle ne doivent pas devenir de l'argent retirable simplement parce qu'une interface affiche un nombre.",
          ],
        },
        {
          heading: "Ce qui n'est pas encore affirmé",
          paragraphs: [
            "Ici, To Minds n'annonce pas de date de lancement, de prix, de fonctions actives, de clients ni de financement. Il n'affirme pas non plus que To Minds soit le successeur légal de Know Computer.",
            "Know Computer, Celeste, Payle, Ceilya et Noesia sont des projets antérieurs. Ils restent dans mon archive publique. Quand un nouveau fait est vérifié, il sera daté et attribué.",
          ],
        },
      ],
      linksHeading: "Continuer la lecture",
      links: [
        { label: "À propos de Mattia Ciuni", href: "/fr/about/" },
        { label: "Archive des travaux", href: "/fr/work/archive/" },
        { label: "Toutes les réflexions", href: "/fr/thoughts/" },
      ],
    },
    archive: {
      title: "Archive — Celeste, Payle, Ceilya, Noesia, Know Computer",
      description:
        "Archive historique des projets antérieurs de Mattia Ciuni : Celeste, Payle, Ceilya, Noesia et Know Computer. Travaux passés, pas le focus actuel.",
      eyebrow: "Archive",
      h1: "Travaux antérieurs, conservés comme histoire.",
      lead: "Cette archive recense les projets qui ont précédé To Minds. Ce ne sont pas mes travaux actuels. Je les laisse visibles parce que les questions et les leçons font partie du registre public.",
      entries: [
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Entreprise antérieure · 2026",
          body: "Une couche de contexte personnelle pour l'ère de l'IA. L'essai du fondateur daté du 9 octobre 2026 explique pourquoi je l'ai construit, et la note du 9 octobre 2026 enregistre le changement de nom de Noesia à Know Computer.",
          links: [
            { label: "Pourquoi je construis Know Computer", href: "/fr/thoughts/why-im-building-knowcomputer/" },
            { label: "La note du fondateur", href: "/fr/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "noesia",
          name: "Noesia",
          badge: "Nom antérieur · avant le 9 octobre 2026",
          body: "Infrastructure financière pour agents IA et nom antérieur de Know Computer. Les articles conservés sur les paiements, l'autorisation et les reçus des agents ont été écrits sous ce nom.",
          links: [
            { label: "La couche monétaire pour les agents IA", href: "/fr/thoughts/money-layer-for-ai-agents/" },
            { label: "Noesia est désormais Know Computer", href: "/fr/notes/noesia-is-now-know-computer/" },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Projet antérieur",
          body: "Travail antérieur sur les paiements pour agents IA : budgets, règles d'autorisation et le problème d'un agent qui termine le travail puis s'arrête au paiement.",
          links: [
            { label: "Pourquoi les agents IA s'arrêtent au paiement", href: "/fr/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
        {
          id: "ceilya",
          name: "Ceilya",
          badge: "Projet antérieur",
          body: "Un projet antérieur mentionné dans l'histoire conservée de mon travail. Aucune description publique étendue n'est publiée ici.",
          links: [],
        },
        {
          id: "celeste",
          name: "Celeste",
          badge: "Projet antérieur",
          body: "Un navigateur IA construit avant Know Computer. L'expérience a révélé le problème des dix derniers pour cent : un agent peut finir le travail et s'arrêter au paiement.",
          links: [
            { label: "La différence entre un assistant IA et un agent autonome", href: "/fr/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
      ],
      closing: "Les dates de cette page viennent de notes déjà publiées. Know Computer n'est pas présentée comme mon entreprise actuelle. Mon focus actuel est To Minds.",
      links: [
        { label: "To Minds — focus actuel", href: "/fr/work/to-minds/" },
        { label: "Vue d'ensemble du travail", href: "/fr/work/" },
        { label: "À propos de Mattia Ciuni", href: "/fr/about/" },
      ],
    },
  },
  es: {
    project: {
      title: "To Minds — una Intelligence Network en desarrollo",
      description:
        "To Minds es una Intelligence Network en desarrollo: conocimiento humano, consentimiento y participación económica verificada.",
      eyebrow: "Foco actual",
      h1: "To Minds es una Intelligence Network en desarrollo.",
      lead: "La ambición es la Human Intelligence Economy: una red que hace más accesible el conocimiento, la experiencia y la capacidad humana, y crea oportunidades económicas sostenibles para las personas que las aportan.",
      status: "Estado: en desarrollo · A 27 de diciembre de 2026",
      sections: [
        {
          heading: "Qué significa la idea",
          paragraphs: [
            "To Minds parte del problema que una persona intenta resolver, no del nombre de alguien que ya conoce. La tesis diseña una conexión entre conocimiento y perspectivas humanas relevantes, capacidades autorizadas, resultados verificables y participación económica sostenible.",
            "Son direcciones de trabajo, no afirmaciones de que cada capacidad esté ya activa. To Minds está en desarrollo y este sitio separa la dirección de la evidencia verificada sobre el producto.",
          ],
        },
        {
          heading: "Por qué la categoría es una Intelligence Network",
          paragraphs: [
            "Una red social conecta personas mediante feeds. Un buscador organiza documentos. Un chatbot responde desde un modelo. Una Intelligence Network es diferente: es una infraestructura propuesta para el conocimiento humano, la capacidad y la participación económica.",
            "Esa infraestructura debe construirse alrededor del consentimiento, la atribución y la capacidad de decir que no sabe. Una respuesta útil debe mostrar de dónde viene, y quien aporta su conocimiento debe poder controlar qué se representa y cuándo termina el permiso.",
          ],
        },
        {
          heading: "Cómo debería funcionar la economía",
          paragraphs: [
            "Cualquier modelo económico debe premiar una contribución real, no la actividad por sí misma. Hace falta respaldo económico real, etiquetas visibles para la inteligencia patrocinada, relevancia orgánica independiente, protección contra abusos y una forma de gestionar disputas.",
            "El plan es probar estos mecanismos con evidencia antes de presentarlos como negocio. Los créditos sin respaldo de valor real no deberían convertirse en dinero retirable solo porque una interfaz muestre un número.",
          ],
        },
        {
          heading: "Qué no se afirma todavía",
          paragraphs: [
            "Aquí To Minds no anuncia fecha de lanzamiento, precios, funciones activas, clientes ni financiación. Tampoco afirma que To Minds sea el sucesor legal de Know Computer.",
            "Know Computer, Celeste, Payle, Ceilya y Noesia son proyectos anteriores. Siguen formando parte de mi archivo público. Cuando un nuevo hecho se verifique, tendrá fecha y fuente.",
          ],
        },
      ],
      linksHeading: "Seguir leyendo",
      links: [
        { label: "Sobre Mattia Ciuni", href: "/es/about/" },
        { label: "Archivo de trabajos", href: "/es/work/archive/" },
        { label: "Todas las ideas", href: "/es/thoughts/" },
      ],
    },
    archive: {
      title: "Archivo — Celeste, Payle, Ceilya, Noesia, Know Computer",
      description:
        "Registro histórico de proyectos anteriores de Mattia Ciuni: Celeste, Payle, Ceilya, Noesia y Know Computer. Trabajo anterior, no el foco actual.",
      eyebrow: "Archivo",
      h1: "Trabajo anterior, conservado como historia.",
      lead: "Este archivo recoge proyectos anteriores a To Minds. No son mi trabajo actual. Los mantengo visibles porque las preguntas y las lecciones forman parte del registro público.",
      entries: [
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Empresa anterior · 2026",
          body: "Una capa de contexto personal para la era de la IA. El ensayo del fundador del 9 de octubre de 2026 explica por qué la construí, y la nota del 9 de octubre de 2026 registra el cambio de nombre de Noesia a Know Computer.",
          links: [
            { label: "Por qué construyo Know Computer", href: "/es/thoughts/why-im-building-knowcomputer/" },
            { label: "La nota del fundador", href: "/es/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "noesia",
          name: "Noesia",
          badge: "Nombre anterior · antes del 9 de octubre de 2026",
          body: "Infraestructura financiera para agentes de IA y nombre anterior de Know Computer. Los artículos conservados sobre pagos, autorización y recibos de agentes se escribieron con este nombre.",
          links: [
            { label: "La capa de dinero para agentes de IA", href: "/es/thoughts/money-layer-for-ai-agents/" },
            { label: "Noesia ahora es Know Computer", href: "/es/notes/noesia-is-now-know-computer/" },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Proyecto anterior",
          body: "Trabajo anterior sobre pagos para agentes de IA: presupuestos, reglas de autorización y el problema de un agente que completa el trabajo y se detiene en el pago.",
          links: [
            { label: "Por qué los agentes de IA se detienen en el pago", href: "/es/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
        {
          id: "ceilya",
          name: "Ceilya",
          badge: "Proyecto anterior",
          body: "Un proyecto anterior mencionado en la historia conservada de mi trabajo. Aquí no se publica una descripción extensa.",
          links: [],
        },
        {
          id: "celeste",
          name: "Celeste",
          badge: "Proyecto anterior",
          body: "Un navegador de IA construido antes de Know Computer. La experiencia mostró el problema del último diez por ciento: un agente puede completar el trabajo y detenerse en el pago.",
          links: [
            { label: "La diferencia entre un asistente de IA y un agente autónomo", href: "/es/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
      ],
      closing: "Las fechas de esta página vienen de notas ya publicadas. Know Computer no se presenta como mi empresa actual. Mi foco actual es To Minds.",
      links: [
        { label: "To Minds — foco actual", href: "/es/work/to-minds/" },
        { label: "Resumen del trabajo", href: "/es/work/" },
        { label: "Sobre Mattia Ciuni", href: "/es/about/" },
      ],
    },
  },
  de: {
    project: {
      title: "To Minds — ein Intelligence Network in Entwicklung",
      description:
        "To Minds ist ein Intelligence Network in Entwicklung: menschliches Wissen, Einwilligung und verifizierte wirtschaftliche Teilhabe.",
      eyebrow: "Aktueller Fokus",
      h1: "To Minds ist ein Intelligence Network in Entwicklung.",
      lead: "Das Ziel ist die Human Intelligence Economy: ein Netzwerk, das menschliches Wissen, Erfahrung und Können zugänglicher macht und nachhaltige wirtschaftliche Möglichkeiten für die Menschen dahinter schafft.",
      status: "Stand: in Entwicklung · Stand 27. Dezember 2026",
      sections: [
        {
          heading: "Was die Idee bedeutet",
          paragraphs: [
            "To Minds beginnt beim Problem, das eine Person lösen will, nicht beim Namen einer Person, die sie bereits kennt. Die These verbindet relevantes menschliches Wissen und Perspektiven, autorisierte Fähigkeiten, überprüfbare Ergebnisse und nachhaltige wirtschaftliche Teilhabe.",
            "Das sind Arbeitsrichtungen, keine Behauptung, dass jede Fähigkeit schon live ist. To Minds ist in Entwicklung, und diese Seite trennt die Richtung von verifizierten Produktbelegen.",
          ],
        },
        {
          heading: "Warum die Kategorie ein Intelligence Network ist",
          paragraphs: [
            "Ein soziales Netzwerk verbindet Menschen über Feeds. Eine Suchmaschine ordnet Dokumente. Ein Chatbot antwortet aus einem Modell. Ein Intelligence Network ist anders: Es ist eine vorgeschlagene Infrastruktur für menschliches Wissen, Fähigkeiten und wirtschaftliche Teilhabe.",
            "Diese Infrastruktur muss um Einwilligung, Zuordnung und die Fähigkeit herum gebaut werden, zu sagen, dass sie etwas nicht weiß. Eine nützliche Antwort sollte zeigen, woher sie stammt, und wer Wissen beisteuert, sollte kontrollieren können, was dargestellt wird und wann die Erlaubnis endet.",
          ],
        },
        {
          heading: "Wie die Wirtschaft funktionieren soll",
          paragraphs: [
            "Jedes Wirtschaftsmodell muss echten Beitrag belohnen, nicht reine Aktivität. Dazu gehören echte wirtschaftliche Deckung, sichtbare Kennzeichnung gesponserter Intelligenz, unabhängige organische Relevanz, Schutz vor Missbrauch und ein Weg für Streitfälle.",
            "Der Plan ist, diese Mechanismen mit Belegen zu testen, bevor sie als Geschäftsmodell vorgestellt werden. Credits ohne Deckung durch echten Wert dürfen nicht zu abhebbarem Geld werden, nur weil eine Oberfläche eine Zahl zeigt.",
          ],
        },
        {
          heading: "Was noch nicht behauptet wird",
          paragraphs: [
            "To Minds nennt hier kein Startdatum, keine Preise, keine aktiven Funktionen, keine Kunden und keine Finanzierung. Es wird auch nicht behauptet, dass To Minds der rechtliche Nachfolger von Know Computer ist.",
            "Know Computer, Celeste, Payle, Ceilya und Noesia sind frühere Projekte. Sie bleiben Teil meines öffentlichen Arbeitsarchivs. Wenn eine neue Tatsache verifiziert ist, wird sie datiert und zitiert.",
          ],
        },
      ],
      linksHeading: "Weiterlesen",
      links: [
        { label: "Über Mattia Ciuni", href: "/de/about/" },
        { label: "Arbeitsarchiv", href: "/de/work/archive/" },
        { label: "Alle Gedanken", href: "/de/thoughts/" },
      ],
    },
    archive: {
      title: "Archiv — Celeste, Payle, Ceilya, Noesia, Know Computer",
      description:
        "Historisches Verzeichnis früherer Projekte von Mattia Ciuni: Celeste, Payle, Ceilya, Noesia und Know Computer. Frühere Arbeit, nicht der aktuelle Fokus.",
      eyebrow: "Archiv",
      h1: "Frühere Arbeit, als Geschichte bewahrt.",
      lead: "Dieses Archiv hält Projekte fest, die vor To Minds kamen. Sie sind nicht meine aktuelle Arbeit. Ich lasse sie sichtbar, weil die Fragen und Lehren Teil der öffentlichen Geschichte sind.",
      entries: [
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Früheres Unternehmen · 2026",
          body: "Eine persönliche Kontextschicht für das KI-Zeitalter. Der Gründeressay vom 9. Oktober 2026 erklärt, warum ich sie gebaut habe, und die Notiz vom 9. Oktober 2026 hält die Umbenennung von Noesia in Know Computer fest.",
          links: [
            { label: "Warum ich Know Computer baue", href: "/de/thoughts/why-im-building-knowcomputer/" },
            { label: "Die Notiz des Gründers", href: "/de/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "noesia",
          name: "Noesia",
          badge: "Früherer Name · vor dem 9. Oktober 2026",
          body: "Finanzinfrastruktur für KI-Agenten und früherer Name von Know Computer. Die bewahrten Artikel über Zahlungen, Autorisierung und Belege von Agenten entstanden unter diesem Namen.",
          links: [
            { label: "Die Geldschicht für KI-Agenten", href: "/de/thoughts/money-layer-for-ai-agents/" },
            { label: "Noesia heißt jetzt Know Computer", href: "/de/notes/noesia-is-now-know-computer/" },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Früheres Projekt",
          body: "Frühere Arbeit an Zahlungen für KI-Agenten: Budgets, Autorisierungsregeln und das Problem eines Agenten, der die Arbeit erledigt und an der Kasse stehen bleibt.",
          links: [
            { label: "Warum KI-Agenten an der Kasse stehen bleiben", href: "/de/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
        {
          id: "ceilya",
          name: "Ceilya",
          badge: "Früheres Projekt",
          body: "Ein früheres Projekt, das in der bewahrten Geschichte meiner Arbeit genannt wird. Eine ausführliche öffentliche Beschreibung wird hier nicht veröffentlicht.",
          links: [],
        },
        {
          id: "celeste",
          name: "Celeste",
          badge: "Früheres Projekt",
          body: "Ein KI-Browser, der vor Know Computer entstand. Die Erfahrung zeigte das Problem der letzten zehn Prozent: Ein Agent kann die Arbeit erledigen und trotzdem am Bezahlschritt stoppen.",
          links: [
            { label: "Der Unterschied zwischen KI-Assistent und autonomem Agenten", href: "/de/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
      ],
      closing: "Die Daten auf dieser Seite stammen aus bereits veröffentlichten Notizen. Know Computer wird nicht als mein aktuelles Unternehmen dargestellt. Mein aktueller Fokus ist To Minds.",
      links: [
        { label: "To Minds — aktueller Fokus", href: "/de/work/to-minds/" },
        { label: "Überblick der Arbeit", href: "/de/work/" },
        { label: "Über Mattia Ciuni", href: "/de/about/" },
      ],
    },
  },
};
