import type { Locale } from "./i18n";

export type AudioUi = {
  listen: string;
  listenShort: string;
  play: string;
  pause: string;
  resume: string;
  aiNote: string;
  speed: string;
  skipBack: string;
  skipForward: string;
  previous: string;
  next: string;
  save: string;
  saved: string;
  listenLater: string;
  queue: string;
  archive: string;
  history: string;
  offline: string;
  sleep: string;
  sleepOff: string;
  sleepEnd: string;
  sleepMinutes: (minutes: number) => string;
  autoplay: string;
  download: string;
  downloaded: string;
  downloading: string;
  remove: string;
  clearOffline: string;
  storage: string;
  remaining: string;
  playFromHere: string;
  autoScroll: string;
  close: string;
  expand: string;
  collapse: string;
  categories: string;
  topics: string;
  languages: string;
  all: string;
  filterAll: string;
  addToQueue: string;
  playNext: string;
  listenAll: string;
  latest: string;
  fallback: string;
  fallbackNote: string;
  seek: string;
  moveUp: string;
  moveDown: string;
  emptyQueue: string;
  emptySaved: string;
  emptyHistory: string;
  emptyOffline: string;
  loadError: string;
};

export const audioUi: Record<Locale, AudioUi> = {
  en: {
    listen: "Listen to this article", listenShort: "Listen", play: "Play", pause: "Pause", resume: "Resume",
    aiNote: "AI-generated narration. Human author, local neural voice.",
    speed: "Playback speed", skipBack: "Back 15 seconds", skipForward: "Forward 15 seconds", previous: "Previous article", next: "Next article",
    save: "Save for later", saved: "Saved", listenLater: "Saved", queue: "Queue", archive: "Listen", history: "History", offline: "Offline",
    sleep: "Sleep timer", sleepOff: "Off", sleepEnd: "End of article", sleepMinutes: (m) => `${m} minutes`,
    autoplay: "Autoplay next article", download: "Download for offline", downloaded: "Available offline", downloading: "Downloading…",
    remove: "Remove", clearOffline: "Delete offline audio", storage: "Local storage", remaining: "Remaining", playFromHere: "Play from here",
    autoScroll: "Follow the text", close: "Close player", expand: "Expand player", collapse: "Minimise player",
    categories: "Category", topics: "Topic", languages: "Language", all: "All", filterAll: "All articles", addToQueue: "Add to queue",
    playNext: "Play next", listenAll: "Listen to all articles", latest: "Latest articles", fallback: "Use browser voice",
    fallbackNote: "Audio unavailable. You can continue with your browser voice.", seek: "Seek in article audio",
    moveUp: "Move up", moveDown: "Move down", emptyQueue: "The queue is empty.", emptySaved: "Nothing saved yet.", emptyHistory: "No listening history yet.",
    emptyOffline: "No offline audio stored.", loadError: "Could not load this audio. Check the connection or use the browser voice.",
  },
  it: {
    listen: "Ascolta questo articolo", listenShort: "Ascolta", play: "Riproduci", pause: "Pausa", resume: "Riprendi",
    aiNote: "Narrazione generata con AI. Testo dell'autore, voce neurale locale.",
    speed: "Velocità di riproduzione", skipBack: "Indietro di 15 secondi", skipForward: "Avanti di 15 secondi", previous: "Articolo precedente", next: "Articolo successivo",
    save: "Salva per dopo", saved: "Salvato", listenLater: "Salvati", queue: "Coda", archive: "Ascolta", history: "Cronologia", offline: "Offline",
    sleep: "Timer di spegnimento", sleepOff: "Off", sleepEnd: "Fine articolo", sleepMinutes: (m) => `${m} minuti`,
    autoplay: "Riproduci il prossimo articolo", download: "Scarica per l'offline", downloaded: "Disponibile offline", downloading: "Download…",
    remove: "Rimuovi", clearOffline: "Elimina audio offline", storage: "Spazio locale", remaining: "Rimanente", playFromHere: "Riproduci da qui",
    autoScroll: "Segui il testo", close: "Chiudi lettore", expand: "Apri lettore", collapse: "Riduci lettore",
    categories: "Categoria", topics: "Tema", languages: "Lingua", all: "Tutti", filterAll: "Tutti gli articoli", addToQueue: "Aggiungi alla coda",
    playNext: "Riproduci dopo", listenAll: "Ascolta tutti gli articoli", latest: "Ultimi articoli", fallback: "Usa la voce del browser",
    fallbackNote: "Audio non disponibile. Puoi continuare con la voce del browser.", seek: "Posizione nell'audio dell'articolo",
    moveUp: "Sposta su", moveDown: "Sposta giù", emptyQueue: "La coda è vuota.", emptySaved: "Nessun articolo salvato.", emptyHistory: "Nessuna cronologia di ascolto.",
    emptyOffline: "Nessun audio offline salvato.", loadError: "Impossibile caricare l'audio. Controlla la connessione o usa la voce del browser.",
  },
  fr: {
    listen: "Écouter cet article", listenShort: "Écouter", play: "Lire", pause: "Pause", resume: "Reprendre",
    aiNote: "Narration générée par IA. Texte de l'auteur, voix neurale locale.",
    speed: "Vitesse de lecture", skipBack: "Reculer de 15 secondes", skipForward: "Avancer de 15 secondes", previous: "Article précédent", next: "Article suivant",
    save: "Enregistrer pour plus tard", saved: "Enregistré", listenLater: "À écouter", queue: "File", archive: "Écouter", history: "Historique", offline: "Hors ligne",
    sleep: "Minuteur de sommeil", sleepOff: "Désactivé", sleepEnd: "Fin de l'article", sleepMinutes: (m) => `${m} minutes`,
    autoplay: "Lire l'article suivant", download: "Télécharger hors ligne", downloaded: "Disponible hors ligne", downloading: "Téléchargement…",
    remove: "Retirer", clearOffline: "Supprimer l'audio hors ligne", storage: "Stockage local", remaining: "Restant", playFromHere: "Lire à partir d'ici",
    autoScroll: "Suivre le texte", close: "Fermer le lecteur", expand: "Agrandir le lecteur", collapse: "Réduire le lecteur",
    categories: "Catégorie", topics: "Sujet", languages: "Langue", all: "Tous", filterAll: "Tous les articles", addToQueue: "Ajouter à la file",
    playNext: "Lire ensuite", listenAll: "Écouter tous les articles", latest: "Derniers articles", fallback: "Utiliser la voix du navigateur",
    fallbackNote: "Audio indisponible. Vous pouvez continuer avec la voix du navigateur.", seek: "Position dans l'audio de l'article",
    moveUp: "Monter", moveDown: "Descendre", emptyQueue: "La file est vide.", emptySaved: "Rien d'enregistré.", emptyHistory: "Aucun historique d'écoute.",
    emptyOffline: "Aucun audio hors ligne.", loadError: "Impossible de charger l'audio. Vérifiez la connexion ou utilisez la voix du navigateur.",
  },
  es: {
    listen: "Escuchar este artículo", listenShort: "Escuchar", play: "Reproducir", pause: "Pausa", resume: "Reanudar",
    aiNote: "Narración generada con IA. Texto del autor, voz neuronal local.",
    speed: "Velocidad de reproducción", skipBack: "Retroceder 15 segundos", skipForward: "Avanzar 15 segundos", previous: "Artículo anterior", next: "Artículo siguiente",
    save: "Guardar para después", saved: "Guardado", listenLater: "Guardados", queue: "Cola", archive: "Escuchar", history: "Historial", offline: "Sin conexión",
    sleep: "Temporizador de sueño", sleepOff: "Desactivado", sleepEnd: "Fin del artículo", sleepMinutes: (m) => `${m} minutos`,
    autoplay: "Reproducir el siguiente artículo", download: "Descargar sin conexión", downloaded: "Disponible sin conexión", downloading: "Descargando…",
    remove: "Quitar", clearOffline: "Eliminar audio sin conexión", storage: "Almacenamiento local", remaining: "Restante", playFromHere: "Reproducir desde aquí",
    autoScroll: "Seguir el texto", close: "Cerrar reproductor", expand: "Ampliar reproductor", collapse: "Minimizar reproductor",
    categories: "Categoría", topics: "Tema", languages: "Idioma", all: "Todos", filterAll: "Todos los artículos", addToQueue: "Añadir a la cola",
    playNext: "Reproducir después", listenAll: "Escuchar todos los artículos", latest: "Últimos artículos", fallback: "Usar la voz del navegador",
    fallbackNote: "Audio no disponible. Puedes continuar con la voz del navegador.", seek: "Posición en el audio del artículo",
    moveUp: "Subir", moveDown: "Bajar", emptyQueue: "La cola está vacía.", emptySaved: "Nada guardado todavía.", emptyHistory: "Aún no hay historial.",
    emptyOffline: "No hay audio sin conexión.", loadError: "No se pudo cargar el audio. Comprueba la conexión o usa la voz del navegador.",
  },
  de: {
    listen: "Diesen Artikel anhören", listenShort: "Anhören", play: "Abspielen", pause: "Pause", resume: "Fortsetzen",
    aiNote: "KI-generierte Erzählung. Text vom Autor, lokale neuronale Stimme.",
    speed: "Wiedergabegeschwindigkeit", skipBack: "15 Sekunden zurück", skipForward: "15 Sekunden vor", previous: "Vorheriger Artikel", next: "Nächster Artikel",
    save: "Für später speichern", saved: "Gespeichert", listenLater: "Gespeichert", queue: "Warteschlange", archive: "Anhören", history: "Verlauf", offline: "Offline",
    sleep: "Schlaftimer", sleepOff: "Aus", sleepEnd: "Ende des Artikels", sleepMinutes: (m) => `${m} Minuten`,
    autoplay: "Nächsten Artikel automatisch abspielen", download: "Für offline herunterladen", downloaded: "Offline verfügbar", downloading: "Wird geladen…",
    remove: "Entfernen", clearOffline: "Offline-Audio löschen", storage: "Lokaler Speicher", remaining: "Verbleibend", playFromHere: "Ab hier abspielen",
    autoScroll: "Text folgen", close: "Player schließen", expand: "Player öffnen", collapse: "Player minimieren",
    categories: "Kategorie", topics: "Thema", languages: "Sprache", all: "Alle", filterAll: "Alle Artikel", addToQueue: "Zur Warteschlange",
    playNext: "Als Nächstes abspielen", listenAll: "Alle Artikel anhören", latest: "Neueste Artikel", fallback: "Browserstimme verwenden",
    fallbackNote: "Audio nicht verfügbar. Du kannst mit der Browserstimme fortfahren.", seek: "Position im Artikel-Audio",
    moveUp: "Nach oben", moveDown: "Nach unten", emptyQueue: "Die Warteschlange ist leer.", emptySaved: "Noch nichts gespeichert.", emptyHistory: "Noch kein Hörverlauf.",
    emptyOffline: "Kein Offline-Audio gespeichert.", loadError: "Audio konnte nicht geladen werden. Prüfe die Verbindung oder nutze die Browserstimme.",
  },
};
