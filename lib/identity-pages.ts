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

export type AnyoneCopy = {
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
  { project: AnyoneCopy; archive: ArchiveCopy }
> = {
  en: {
    project: {
      title: "Anyone — an Intelligence Network in development",
      description:
        "Anyone is an Intelligence Network exploring the Human Intelligence Economy. Founder & CEO: Mattia Ciuni. Building intelligence. Staying human.",
      eyebrow: "Anyone",
      h1: "Anyone is an Intelligence Network. Building intelligence. Staying human.",
      lead: "Anyone is an Intelligence Network exploring a new economy of work in which human knowledge, experience and perspectives become more valuable as AI advances.",
      status: "Status: vision in development · Founder & CEO: Mattia Ciuni · 27 December 2026",
      sections: [
        {
          heading: "What an Intelligence Network connects",
          paragraphs: [
            "A social network connects people through feeds. A search engine organizes documents. A chatbot answers from a model. Anyone explores a different layer: an Intelligence Network that connects human knowledge, experience and perspectives around human agency.",
            "Its long-term vision encompasses Human Intelligence, Human Knowledge Networks, the Human Intelligence Economy, a new economy of work and new professional opportunities.",
          ],
        },
        {
          heading: "The Human Intelligence Economy",
          paragraphs: [
            "AI has learned from generations of human knowledge and creative work. Anyone explores an alternative economic direction: human knowledge ownership, intelligence as economic participation, and giving people greater agency to participate in the value created through their knowledge.",
            "The core thesis: the next economic revolution should not make human intelligence economically irrelevant. It should make human intelligence more valuable.",
          ],
        },
        {
          heading: "What is not claimed yet",
          paragraphs: [
            "Anyone is in development. This page describes a direction and a thesis, not shipped features, funding, legal registration, revenue, users or launch milestones. Where evidence does not exist, the site says so.",
            "Mattia Ciuni is the Founder & CEO of Anyone. Previous work lives in the public archive.",
          ],
        },
      ],
      linksHeading: "Keep reading",
      links: [
        { label: "About Mattia Ciuni", href: "/about/" },
        { label: "Public archive", href: "/work/archive/" },
        { label: "Thoughts", href: "/thoughts/" },
      ],
    },
    archive: {
      title: "Public archive — previous work",
      description:
        "The public archive of Mattia Ciuni: previous work, Celeste Browser, Know Computer and Payle, kept for historical context.",
      eyebrow: "Public archive",
      h1: "Previous work, kept as history.",
      lead: "The public archive records earlier projects before Anyone: Celeste Browser, Know Computer and Payle, kept for historical context.",
      entries: [
        {
          id: "celeste",
          name: "Celeste Browser",
          badge: "Previous project · AI browser · sold and acquired by an investment fund",
          body: "Celeste was an AI browser built before Know Computer. The experience exposed the last-ten-percent problem: an agent could finish the work and still stop at the payment step. Celeste Browser was sold and acquired by an investment fund.",
          links: [
            { label: "The difference between an AI assistant and an autonomous agent", href: "/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" },
          ],
        },
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Archived entrepreneurial venture · 2026",
          body: "A personal context layer for the AI era. The founder essay dated 9 October 2026 explains why I built it. A dated founder note records the earlier name change in the project's history. Know Computer is archived.",
          links: [
            { label: "Read the Know Computer essay", href: "/thoughts/why-im-building-knowcomputer/" },
            { label: "Read the founder update", href: "/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Previous project · acquired by an investment fund",
          body: "Payle explored payments for AI agents: budgets, authorization rules and the problem of an agent that completes the work and stops at the checkout step. Payle was acquired by an investment fund.",
          links: [
            { label: "Why AI agents keep stopping at checkout", href: "/thoughts/why-ai-agents-keep-stopping-at-checkout/" },
          ],
        },
      ],
      closing: "Dates come from existing published notes. Mattia Ciuni is the Founder & CEO of Anyone.",
      links: [
        { label: "Anyone — current work", href: "/work/anyone/" },
        { label: "Work overview", href: "/work/" },
        { label: "About Mattia Ciuni", href: "/about/" },
      ],
    },
  },
  it: {
    project: {
      title: "Anyone — una Intelligence Network in sviluppo",
      description:
        "Anyone è una Intelligence Network che esplora la Human Intelligence Economy. Founder e CEO: Mattia Ciuni. Building intelligence. Staying human.",
      eyebrow: "Anyone",
      h1: "Anyone è una Intelligence Network. Building intelligence. Staying human.",
      lead: "Anyone è una Intelligence Network che esplora una nuova economia del lavoro in cui conoscenza, esperienza e prospettive umane diventano più preziose con l'avanzare dell'AI.",
      status: "Stato: visione in sviluppo · Founder e CEO: Mattia Ciuni · 27 dicembre 2026",
      sections: [
        {
          heading: "Che cosa connette una Intelligence Network",
          paragraphs: [
            "Un social network collega persone attraverso feed. Un motore di ricerca organizza documenti. Un chatbot risponde da un modello. Anyone esplora un livello diverso: una Intelligence Network che connette conoscenza, esperienza e prospettive umane intorno all'agency umana.",
            "La visione di lungo periodo comprende Human Intelligence, Human Knowledge Networks, Human Intelligence Economy, una nuova economia del lavoro e nuove opportunità professionali.",
          ],
        },
        {
          heading: "La Human Intelligence Economy",
          paragraphs: [
            "L'AI ha imparato da generazioni di conoscenza e lavoro creativo umano. Anyone esplora una direzione economica alternativa: proprietà della conoscenza, intelligenza come partecipazione economica e maggiore agency per partecipare al valore creato con il proprio sapere.",
            "La tesi centrale: la prossima rivoluzione economica non dovrebbe rendere l'intelligenza umana irrilevante. Dovrebbe renderla più preziosa.",
          ],
        },
        {
          heading: "Che cosa non è ancora affermato",
          paragraphs: [
            "Anyone è in sviluppo. Questa pagina descrive una direzione e una tesi, non funzionalità già rilasciate, finanziamenti, registrazioni legali, ricavi, utenti o date di lancio.",
            "Mattia Ciuni è il Founder e CEO di Anyone. I lavori precedenti sono nell'archivio pubblico.",
          ],
        },
      ],
      linksHeading: "Continua a leggere",
      links: [
        { label: "Chi è Mattia Ciuni", href: "/it/about/" },
        { label: "Archivio pubblico", href: "/it/work/archive/" },
        { label: "Pensieri", href: "/it/thoughts/" },
      ],
    },
    archive: {
      title: "Archivio pubblico — lavori precedenti",
      description:
        "L'archivio pubblico di Mattia Ciuni: i progetti precedenti Celeste Browser, Know Computer e Payle, conservati come contesto storico.",
      eyebrow: "Archivio pubblico",
      h1: "Lavori precedenti, conservati come storia.",
      lead: "L'archivio pubblico raccoglie i progetti precedenti a Anyone: Celeste Browser, Know Computer e Payle, conservati come contesto storico.",
      entries: [
        {
          id: "celeste",
          name: "Celeste Browser",
          badge: "Progetto precedente · browser AI · venduto e acquisito da un fondo di investimento",
          body: "Celeste era un browser AI costruito prima di Know Computer. L'esperienza ha mostrato il problema dell'ultimo dieci per cento: un agente poteva completare il lavoro e fermarsi al pagamento. Celeste Browser è stato venduto e acquisito da un fondo di investimento.",
          links: [{ label: "La differenza tra assistente AI e agente autonomo", href: "/it/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" }],
        },
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Impresa archiviata · 2026",
          body: "Un context layer personale per l'era AI. Il saggio del fondatore del 9 ottobre 2026 spiega perché l'ho costruito. Una nota datata registra il cambio di nome precedente nella storia del progetto. Know Computer è archiviato.",
          links: [
            { label: "Leggi il saggio su Know Computer", href: "/it/thoughts/why-im-building-knowcomputer/" },
            { label: "Leggi l'aggiornamento del fondatore", href: "/it/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Progetto precedente · acquisito da un fondo di investimento",
          body: "Payle esplorava i pagamenti per agenti AI: budget, regole di autorizzazione e il problema di un agente che completa il lavoro e si ferma al checkout. Payle è stata acquisita da un fondo di investimento.",
          links: [{ label: "Perché gli agenti AI si fermano al checkout", href: "/it/thoughts/why-ai-agents-keep-stopping-at-checkout/" }],
        },
      ],
      closing: "Le date provengono dalle note pubblicate. Mattia Ciuni è il Founder e CEO di Anyone.",
      links: [
        { label: "Anyone — lavoro attuale", href: "/it/work/anyone/" },
        { label: "Panoramica lavori", href: "/it/work/" },
        { label: "Chi è Mattia Ciuni", href: "/it/about/" },
      ],
    },
  },
  fr: {
    project: {
      title: "Anyone — un Intelligence Network en développement",
      description:
        "Anyone est un Intelligence Network qui explore la Human Intelligence Economy. Founder & CEO : Mattia Ciuni. Building intelligence. Staying human.",
      eyebrow: "Anyone",
      h1: "Anyone est un Intelligence Network. Building intelligence. Staying human.",
      lead: "Anyone est un Intelligence Network qui explore une nouvelle économie du travail où la connaissance, l'expérience et les perspectives humaines prennent plus de valeur avec l'IA.",
      status: "Statut : vision en développement · Founder & CEO : Mattia Ciuni · 27 décembre 2026",
      sections: [
        {
          heading: "Ce que relie un Intelligence Network",
          paragraphs: [
            "Un réseau social relie les personnes par des fils. Un moteur de recherche organise des documents. Un chatbot répond depuis un modèle. Anyone explore une autre couche : un Intelligence Network qui relie connaissance, expérience et perspectives humaines autour de l'agentivité humaine.",
            "Sa vision à long terme comprend Human Intelligence, Human Knowledge Networks, Human Intelligence Economy, une nouvelle économie du travail et de nouvelles opportunités professionnelles.",
          ],
        },
        {
          heading: "La Human Intelligence Economy",
          paragraphs: [
            "L'IA a appris de générations de connaissances et de travail créatif humain. Anyone explore une direction économique alternative : la propriété de la connaissance, l'intelligence comme participation économique et davantage d'agentivité pour participer à la valeur créée par son savoir.",
            "La thèse centrale : la prochaine révolution économique ne doit pas rendre l'intelligence humaine économiquement irrélevante. Elle doit la rendre plus précieuse.",
          ],
        },
        {
          heading: "Ce qui n'est pas encore affirmé",
          paragraphs: [
            "Anyone est en développement. Cette page décrit une direction et une thèse, pas des fonctionnalités livrées, un financement, un enregistrement légal, des revenus, des utilisateurs ou des dates de lancement.",
            "Mattia Ciuni est le Founder & CEO de Anyone. Les travaux antérieurs se trouvent dans l'archive publique.",
          ],
        },
      ],
      linksHeading: "Continuer la lecture",
      links: [
        { label: "À propos de Mattia Ciuni", href: "/fr/about/" },
        { label: "Archive publique", href: "/fr/work/archive/" },
        { label: "Réflexions", href: "/fr/thoughts/" },
      ],
    },
    archive: {
      title: "Archive publique — travaux antérieurs",
      description:
        "L'archive publique de Mattia Ciuni : les projets antérieurs Celeste Browser, Know Computer et Payle, conservés pour le contexte historique.",
      eyebrow: "Archive publique",
      h1: "Travaux antérieurs, conservés comme histoire.",
      lead: "L'archive publique rassemble les projets antérieurs à Anyone : Celeste Browser, Know Computer et Payle, conservés pour le contexte historique.",
      entries: [
        {
          id: "celeste",
          name: "Celeste Browser",
          badge: "Projet antérieur · navigateur IA · vendu et acquis par un fonds d'investissement",
          body: "Celeste était un navigateur IA construit avant Know Computer. L'expérience a révélé le problème des dix derniers pour cent : un agent pouvait finir le travail et s'arrêter au paiement. Celeste Browser a été vendu et acquis par un fonds d'investissement.",
          links: [{ label: "La différence entre assistant IA et agent autonome", href: "/fr/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" }],
        },
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Entreprise archivée · 2026",
          body: "Une couche de contexte personnelle pour l'ère de l'IA. L'essai du fondateur daté du 9 octobre 2026 explique pourquoi je l'ai construit. Une note datée enregistre le changement de nom antérieur dans l'histoire du projet. Know Computer est archivé.",
          links: [
            { label: "Lire l'essai sur Know Computer", href: "/fr/thoughts/why-im-building-knowcomputer/" },
            { label: "Lire la mise à jour du fondateur", href: "/fr/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Projet antérieur · acquis par un fonds d'investissement",
          body: "Payle explorait les paiements pour agents IA : budgets, règles d'autorisation et le problème d'un agent qui finit le travail puis s'arrête au paiement. Payle a été acquis par un fonds d'investissement.",
          links: [{ label: "Pourquoi les agents IA s'arrêtent au paiement", href: "/fr/thoughts/why-ai-agents-keep-stopping-at-checkout/" }],
        },
      ],
      closing: "Les dates viennent des notes publiées. Mattia Ciuni est le Founder & CEO de Anyone.",
      links: [
        { label: "Anyone — travail actuel", href: "/fr/work/anyone/" },
        { label: "Vue d'ensemble", href: "/fr/work/" },
        { label: "À propos de Mattia Ciuni", href: "/fr/about/" },
      ],
    },
  },
  es: {
    project: {
      title: "Anyone — una Intelligence Network en desarrollo",
      description:
        "Anyone es una Intelligence Network que explora la Human Intelligence Economy. Founder & CEO: Mattia Ciuni. Building intelligence. Staying human.",
      eyebrow: "Anyone",
      h1: "Anyone es una Intelligence Network. Building intelligence. Staying human.",
      lead: "Anyone es una Intelligence Network que explora una nueva economía del trabajo donde el conocimiento, la experiencia y las perspectivas humanas ganan valor con la IA.",
      status: "Estado: visión en desarrollo · Founder & CEO: Mattia Ciuni · 27 de diciembre de 2026",
      sections: [
        {
          heading: "Qué conecta una Intelligence Network",
          paragraphs: [
            "Una red social conecta personas mediante feeds. Un buscador organiza documentos. Un chatbot responde desde un modelo. Anyone explora otra capa: una Intelligence Network que conecta conocimiento, experiencia y perspectivas humanas en torno a la agencia humana.",
            "Su visión a largo plazo incluye Human Intelligence, Human Knowledge Networks, Human Intelligence Economy, una nueva economía del trabajo y nuevas oportunidades profesionales.",
          ],
        },
        {
          heading: "La Human Intelligence Economy",
          paragraphs: [
            "La IA ha aprendido de generaciones de conocimiento y trabajo creativo humano. Anyone explora una dirección económica alternativa: propiedad del conocimiento, inteligencia como participación económica y más agencia para participar en el valor creado con el propio saber.",
            "La tesis central: la próxima revolución económica no debe hacer que la inteligencia humana sea económicamente irrelevante. Debe hacerla más valiosa.",
          ],
        },
        {
          heading: "Lo que todavía no se afirma",
          paragraphs: [
            "Anyone está en desarrollo. Esta página describe una dirección y una tesis, no funciones ya lanzadas, financiación, registro legal, ingresos, usuarios o fechas de lanzamiento.",
            "Mattia Ciuni es el Founder & CEO de Anyone. El trabajo anterior está en el archivo público.",
          ],
        },
      ],
      linksHeading: "Seguir leyendo",
      links: [
        { label: "Sobre Mattia Ciuni", href: "/es/about/" },
        { label: "Archivo público", href: "/es/work/archive/" },
        { label: "Ideas", href: "/es/thoughts/" },
      ],
    },
    archive: {
      title: "Archivo público — trabajo anterior",
      description:
        "El archivo público de Mattia Ciuni: los proyectos anteriores Celeste Browser, Know Computer y Payle, conservados por contexto histórico.",
      eyebrow: "Archivo público",
      h1: "Trabajo anterior, conservado como historia.",
      lead: "El archivo público reúne proyectos anteriores a Anyone: Celeste Browser, Know Computer y Payle, conservados por contexto histórico.",
      entries: [
        {
          id: "celeste",
          name: "Celeste Browser",
          badge: "Proyecto anterior · navegador de IA · vendido y adquirido por un fondo de inversión",
          body: "Celeste fue un navegador de IA construido antes de Know Computer. La experiencia mostró el problema del último diez por ciento: un agente podía terminar el trabajo y detenerse en el pago. Celeste Browser fue vendido y adquirido por un fondo de inversión.",
          links: [{ label: "La diferencia entre asistente de IA y agente autónomo", href: "/es/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" }],
        },
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Empresa archivada · 2026",
          body: "Una capa de contexto personal para la era de la IA. El ensayo del fundador del 9 de octubre de 2026 explica por qué lo construí. Una nota fechada registra el cambio de nombre anterior en la historia del proyecto. Know Computer está archivado.",
          links: [
            { label: "Leer el ensayo sobre Know Computer", href: "/es/thoughts/why-im-building-knowcomputer/" },
            { label: "Leer la actualización del fundador", href: "/es/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Proyecto anterior",
          body: "Payle exploraba pagos para agentes de IA: presupuestos, reglas de autorización y el problema de un agente que completa el trabajo y se detiene en el pago. Payle fue adquirida por un fondo de inversión.",
          links: [{ label: "Por qué los agentes de IA se detienen en el pago", href: "/es/thoughts/why-ai-agents-keep-stopping-at-checkout/" }],
        },
      ],
      closing: "Las fechas provienen de notas publicadas. Mattia Ciuni es el Founder & CEO de Anyone.",
      links: [
        { label: "Anyone — trabajo actual", href: "/es/work/anyone/" },
        { label: "Resumen de trabajo", href: "/es/work/" },
        { label: "Sobre Mattia Ciuni", href: "/es/about/" },
      ],
    },
  },
  de: {
    project: {
      title: "Anyone — ein Intelligence Network in Entwicklung",
      description:
        "Anyone ist ein Intelligence Network, das die Human Intelligence Economy erkundet. Founder & CEO: Mattia Ciuni. Building intelligence. Staying human.",
      eyebrow: "Anyone",
      h1: "Anyone ist ein Intelligence Network. Building intelligence. Staying human.",
      lead: "Anyone ist ein Intelligence Network, das eine neue Arbeitsökonomie erkundet, in der menschliches Wissen, Erfahrung und Perspektiven mit KI wertvoller werden.",
      status: "Stand: Vision in Entwicklung · Founder & CEO: Mattia Ciuni · 27. Dezember 2026",
      sections: [
        {
          heading: "Was ein Intelligence Network verbindet",
          paragraphs: [
            "Ein soziales Netzwerk verbindet Menschen über Feeds. Eine Suchmaschine ordnet Dokumente. Ein Chatbot antwortet aus einem Modell. Anyone erkundet eine andere Ebene: ein Intelligence Network, das menschliches Wissen, Erfahrung und Perspektiven um menschliche Handlungsfähigkeit verbindet.",
            "Die langfristige Vision umfasst Human Intelligence, Human Knowledge Networks, Human Intelligence Economy, eine neue Arbeitsökonomie und neue berufliche Möglichkeiten.",
          ],
        },
        {
          heading: "Die Human Intelligence Economy",
          paragraphs: [
            "KI hat aus Generationen menschlichen Wissens und kreativer Arbeit gelernt. Anyone erkundet eine alternative wirtschaftliche Richtung: Eigentum an Wissen, Intelligenz als wirtschaftliche Teilhabe und mehr Handlungsfähigkeit, um am Wert des eigenen Wissens teilzuhaben.",
            "Die Kernthese: Die nächste wirtschaftliche Revolution sollte menschliche Intelligenz nicht ökonomisch irrelevant machen. Sie sollte sie wertvoller machen.",
          ],
        },
        {
          heading: "Was noch nicht behauptet wird",
          paragraphs: [
            "Anyone ist in Entwicklung. Diese Seite beschreibt eine Richtung und eine These, keine ausgelieferten Funktionen, Finanzierung, rechtliche Registrierung, Umsätze, Nutzer oder Launch-Meilensteine.",
            "Mattia Ciuni ist Founder & CEO von Anyone. Frühere Arbeiten stehen im öffentlichen Archiv.",
          ],
        },
      ],
      linksHeading: "Weiterlesen",
      links: [
        { label: "Über Mattia Ciuni", href: "/de/about/" },
        { label: "Öffentliches Archiv", href: "/de/work/archive/" },
        { label: "Gedanken", href: "/de/thoughts/" },
      ],
    },
    archive: {
      title: "Öffentliches Archiv — frühere Arbeiten",
      description:
        "Das öffentliche Arbeitsarchiv von Mattia Ciuni: frühere Projekte Celeste Browser, Know Computer und Payle, bewahrt für historischen Kontext.",
      eyebrow: "Öffentliches Archiv",
      h1: "Frühere Arbeiten, als Geschichte bewahrt.",
      lead: "Das öffentliche Archiv sammelt Projekte vor Anyone: Celeste Browser, Know Computer und Payle, bewahrt für historischen Kontext.",
      entries: [
        {
          id: "celeste",
          name: "Celeste Browser",
          badge: "Früheres Projekt · KI-Browser · an einen Investmentfonds verkauft und von ihm übernommen",
          body: "Celeste war ein KI-Browser, der vor Know Computer gebaut wurde. Die Erfahrung zeigte das Problem der letzten zehn Prozent: Ein Agent konnte die Arbeit beenden und am Bezahlschritt stoppen. Celeste Browser wurde an einen Investmentfonds verkauft und von ihm übernommen.",
          links: [{ label: "Der Unterschied zwischen KI-Assistent und autonomem Agenten", href: "/de/thoughts/the-difference-between-an-ai-assistant-and-an-autonomous-agent/" }],
        },
        {
          id: "know-computer",
          name: "Know Computer",
          badge: "Archiviertes Unternehmen · 2026",
          body: "Eine persönliche Kontextschicht für das KI-Zeitalter. Der Gründeressay vom 9. Oktober 2026 erklärt, warum ich es gebaut habe. Eine datierte Notiz hält die frühere Namensänderung in der Geschichte des Projekts fest. Know Computer ist archiviert.",
          links: [
            { label: "Den Know-Computer-Essay lesen", href: "/de/thoughts/why-im-building-knowcomputer/" },
            { label: "Das Gründer-Update lesen", href: "/de/notes/noesia-is-now-know-computer/" },
            { label: "knowcomputer.com", href: "https://knowcomputer.com", external: true },
          ],
        },
        {
          id: "payle",
          name: "Payle",
          badge: "Früheres Projekt · von einem Investmentfonds übernommen",
          body: "Payle untersuchte Zahlungen für KI-Agenten: Budgets, Autorisierungsregeln und das Problem eines Agenten, der die Arbeit abschließt und an der Kasse stoppt. Payle wurde von einem Investmentfonds übernommen.",
          links: [{ label: "Warum KI-Agenten an der Kasse stoppen", href: "/de/thoughts/why-ai-agents-keep-stopping-at-checkout/" }],
        },
      ],
      closing: "Die Daten stammen aus veröffentlichten Notizen. Mattia Ciuni ist Founder & CEO von Anyone.",
      links: [
        { label: "Anyone — aktuelle Arbeit", href: "/de/work/anyone/" },
        { label: "Arbeitsübersicht", href: "/de/work/" },
        { label: "Über Mattia Ciuni", href: "/de/about/" },
      ],
    },
  },
};
