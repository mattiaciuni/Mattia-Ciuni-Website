/**
 * L'orario di uscita dei pezzi: quattro slot al giorno, in ora italiana.
 *
 * Perché un modulo a parte. `lib/publication.ts` risponde a una domanda sola —
 * "la data di questo pezzo è arrivata?" — e la risposta è un confronto fra
 * stringhe `YYYY-MM-DD`. Qui invece la domanda è un'altra: *quando*, dentro
 * quella giornata, un pezzo dovrebbe uscire. Sono due verità diverse e vanno
 * tenute separate, perché la prima è quella che il build statico riesce davvero
 * a far rispettare e la seconda è quella che il calendario editoriale dichiara.
 *
 * Cosa questa roba **non** fa: non trattiene nulla. Un export statico non ha un
 * processo che gira alle 09:00: quando la build parte, esporta tutte le pagine
 * con `date <= giorno della build`. L'ora è quindi una dichiarazione di intenti
 * che vale solo se qualcuno costruisce *a quell'ora*: chi la fa rispettare è il
 * cron di `.github/workflows/publish-scheduled.yml`, non la pagina. Il modulo
 * dice la verità sull'orario, `lib/publication.ts` dice la verità sul build, e
 * il commento in testa a quel file lo scrive a chiare lettere.
 *
 * Perché il fuso è calcolato e non scritto. `Europe/Rome` è UTC+1 d'inverno e
 * UTC+2 d'estate, e cambiare fra i due è esattamente il momento in cui un
 * calendario scritto a mano sbaglia di un'ora per metà dell'anno. Le regole del
 * cambio ora sono dentro `Intl` (che c'è in Node e nei Worker Cloudflare),
 * quindi si chiede l'offset all'ora giusta invece di ricordarselo: il server
 * può stare in qualsiasi fuso, il risultato è lo stesso.
 *
 * Perché gli slot sono a quest'ora. 09:00 apre la giornata con il pezzo che
 * deve prendersi la ricerca (SEO strategico), 12:00 è la pausa pranzo europea e
 * prende il pezzo tecnico o di ricerca, 15:00 è il secondo slot strategico, e
 * 18:00 chiude con il pezzo del fondatore, quello che conta per chi torna a
 * casa. Nessuno dei quattro cade vicino al cambio d'ora (02:00 → 03:00), quindi
 * non esiste un'ora che non esiste e nemmeno un'ora che esiste due volte: le
 * ore ambigue del fuso sono fuori da questo insieme, e la matematica sotto le
 * gestirebbe comunque.
 *
 * `scripts/is-anything-due-today.mjs` non può importare TypeScript: ricava le
 * stesse ore leggendo i registri come testo. Due copie della stessa regola sono
 * un rischio noto, ed è per questo che `scripts/test-publication-schedule.mjs`
 * confronta le due copie: se divergono, il test lo dice.
 */

/** Il fuso in cui gli orari sono scritti. Non è la timezone del server, e non
 *  deve diventarlo: le ore qui sotto sono ore di Roma. */
export const RELEASE_TIME_ZONE = "Europe/Rome";

/** Il tetto della giornata. Oltre il quarto slot un pezzo non ha un'ora: resta
 *  fuori dalla coda invece di accodarsi al primo posto libero. Un quinto pezzo
 *  in un giorno è il segnale che il piano editoriale si sta gonfiando, e il
 *  posto dove accorgersene è questo, non una pagina del sito. */
export const MAX_RELEASES_PER_DAY = 4;

/** Le corsie editoriali. Ognuna dice a chi parla quel pezzo, e quindi in quale
 *  ora della giornata ha senso metterlo. */
export type EditorialLane = "strategic-seo" | "technical-research" | "founding";

export type ReleaseLane = 1 | 2 | 3 | 4;

export interface ReleaseSlot {
  readonly lane: ReleaseLane;
  /** Ora locale a `Europe/Rome`, 0-23. */
  readonly hour: number;
  readonly minute: number;
  /** L'ora come si scrive: `09:00`. */
  readonly label: string;
  readonly editorialLane: EditorialLane;
  readonly brief: string;
}

export const RELEASE_SLOTS: readonly ReleaseSlot[] = [
  {
    lane: 1,
    hour: 9,
    minute: 0,
    label: "09:00",
    editorialLane: "strategic-seo",
    brief: "SEO strategico: il pezzo che deve prendersi una ricerca.",
  },
  {
    lane: 2,
    hour: 12,
    minute: 0,
    label: "12:00",
    editorialLane: "technical-research",
    brief: "Tecnico o di ricerca: il pezzo che deve essere corretto.",
  },
  {
    lane: 3,
    hour: 15,
    minute: 0,
    label: "15:00",
    editorialLane: "strategic-seo",
    brief: "SEO strategico: il secondo pezzo della giornata che guarda alla ricerca.",
  },
  {
    lane: 4,
    hour: 18,
    minute: 0,
    label: "18:00",
    editorialLane: "founding",
    brief: "Fondatore e thought leadership: il pezzo che firma Mattia.",
  },
];

export interface ScheduledRelease {
  readonly lane: ReleaseLane;
  readonly label: string;
  readonly editorialLane: EditorialLane;
  /** L'istante vero: è questo che si confronta con l'orologio. */
  readonly instant: Date;
  /** `date` più l'ora locale, per leggere la riga senza convertire niente. */
  readonly local: string;
}

/** Il formatter si costruisce una volta sola: `Intl` su un fuso è la parte
 *  lenta, e questo file viene chiamato per ogni pezzo in ogni build. */
const zoneFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: RELEASE_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Il muro dell'orologio a Roma per un istante dato: `2026-03-29`, `09:00`. */
function zoneWallClock(instant: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const out: Record<string, number> = {};
  for (const part of zoneFormatter.formatToParts(instant)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
    hour: out.hour,
    minute: out.minute,
    second: out.second,
  };
}

/**
 * Quanto la zona è avanti rispetto a UTC in quell'istante: 3600000 d'inverno,
 * 7200000 d'estate. Si ricava leggendo l'ora locale dell'istante e trattandola
 * come se fosse UTC: la differenza è l'offset. I millisecondi vengono tolti
 * perché `formatToParts` non li riporta e altrimenti finirebbero nella
 * sottrazione.
 */
export function zoneOffsetMs(instant: Date): number {
  const wall = zoneWallClock(instant);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return asUtc - wholeSeconds;
}

/** Il giorno di calendario a Roma per un istante. Il giorno UTC e il giorno di
 *  Roma non coincidono per un'ora o due ogni notte, ed è la ragione per cui
 *  questa funzione esiste: "oggi" per la coda editoriale è il giorno italiano. */
export function romeDayOf(instant: Date): string {
  const wall = zoneWallClock(instant);
  return `${String(wall.year).padStart(4, "0")}-${String(wall.month).padStart(2, "0")}-${String(wall.day).padStart(2, "0")}`;
}

/**
 * Da un'ora locale a un istante vero.
 *
 * Due passaggi, non uno. Il primo usa l'offset che la zona ha in quell'istante
 * letto come UTC: nel giorno del cambio d'ora quell'offset può essere quello
 * sbagliato, perché la lettura cade dal lato opposto della transizione. Il
 * secondo rilegge l'offset nell'istante corretto e rifà la sottrazione. Per un
 * offset che cambia una volta sola in un giorno basta, e la differenza di un'ora
 * si vede solo nei minuti attorno alle 02:00 — cioè mai, per gli slot qui sopra.
 */
export function zonedDateTimeToInstant(date: string, hour: number, minute = 0): Date {
  const [year, month, day] = date.split("-").map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstGuess = naive - zoneOffsetMs(new Date(naive));
  const corrected = naive - zoneOffsetMs(new Date(firstGuess));
  return new Date(corrected);
}

/** L'ora locale di un giorno, scritta come la scrive un calendario. */
function localLabel(date: string, hour: number, minute: number): string {
  return `${date} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${RELEASE_TIME_ZONE}`;
}

/**
 * L'istante dell'uscita numero `lane` di un dato giorno.
 *
 * `null` quando la corsia non esiste: prima di 1 o dopo `MAX_RELEASES_PER_DAY`.
 * Non è un caso limite da nascondere con un'eccezione — è il tetto della
 * giornata che si fa valere. Chi chiede l'ora del quinto pezzo di un giorno
 * riceve "non c'è", e chi pubblica decide di spostare il pezzo invece di
 * ammucchiarlo.
 */
export function scheduledInstant(date: string, lane: number): Date | null {
  const slot = RELEASE_SLOTS.find((candidate) => candidate.lane === lane);
  if (!slot) return null;
  return zonedDateTimeToInstant(date, slot.hour, slot.minute);
}

/** La stessa cosa, ma con la corsia allegata: serve a chi deve dire *quale*
 *  slot è uscito, non solo che qualcosa è uscito. */
export function scheduledRelease(date: string, lane: number): ScheduledRelease | null {
  const slot = RELEASE_SLOTS.find((candidate) => candidate.lane === lane);
  if (!slot) return null;
  return {
    lane: slot.lane,
    label: slot.label,
    editorialLane: slot.editorialLane,
    instant: zonedDateTimeToInstant(date, slot.hour, slot.minute),
    local: localLabel(date, slot.hour, slot.minute),
  };
}

/** Le quattro uscite di un giorno, in ordine di corsia. */
export function scheduledInstantsForDay(date: string): ScheduledRelease[] {
  return RELEASE_SLOTS.map((slot) => scheduledRelease(date, slot.lane)).filter(
    (release): release is ScheduledRelease => release !== null,
  );
}

/**
 * Gli slot di un giorno che, a questo istante, sono già passati.
 *
 * "Passato" vuol dire `instant <= now`, non `instant < now`: allo scoccare del
 * minuto l'uscita è dovuta. La differenza conta perché un cron che parte alle
 * 09:00:00 deve trovare il pezzo delle 09:00, non quello di tre ore dopo.
 */
export function slotsDueBy(date: string, now: Date | string): ScheduledRelease[] {
  const at = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(at.getTime())) return [];
  return scheduledInstantsForDay(date).filter((release) => release.instant.getTime() <= at.getTime());
}

/**
 * Gli slot usciti **dopo** l'ultima build e non oltre questo istante.
 *
 * È la domanda del cron: la build precedente ha già esportato tutto quello che
 * c'era fino a `since`, quindi questa corsa deve ricostruire solo per gli slot
 * che le sono passati dopo. La finestra è semiaperta a sinistra (`since` escluso)
 * perché uno slot già rilasciato non si rilascia una seconda volta, e chiusa a
 * destra perché alle 09:00:00 lo slot delle 09:00 è dovuto.
 */
export function slotsReleasedBetween(date: string, since: Date | string, now: Date | string): ScheduledRelease[] {
  const from = since instanceof Date ? since : new Date(since);
  const at = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(from.getTime()) || Number.isNaN(at.getTime())) return [];
  return scheduledInstantsForDay(date).filter(
    (release) => release.instant.getTime() > from.getTime() && release.instant.getTime() <= at.getTime(),
  );
}

/** Uno slot è uscito se il suo istante è arrivato. */
export function isSlotReleased(date: string, lane: number, now: Date | string): boolean {
  const instant = scheduledInstant(date, lane);
  const at = now instanceof Date ? now : new Date(now);
  if (!instant || Number.isNaN(at.getTime())) return false;
  return instant.getTime() <= at.getTime();
}

/**
 * Un pezzo è pubblico **solo** quando l'istante della sua corsia è passato.
 *
 * Questa è la risposta onesta alla domanda "è uscito?": non lo decide il giorno,
 * lo decide l'ora. Il build statico non è in grado di farla rispettare (una
 * pagina esiste o non esiste nel pacchetto esportato, e il pacchetto si genera
 * quando gira la build), quindi chi la usa deve essere un processo che gira
 * a un'ora precisa — il cron del workflow o l'invio di una notifica. Le pagine
 * del sito continuano a usare `isPublished` in `lib/publication.ts`, che è
 * giorno con giorno e resta l'unico filtro che il build può applicare.
 */
export function isPublishedBySlot(date: string, lane: number, now: Date | string): boolean {
  return isSlotReleased(date, lane, now);
}

/** Il primo slot che, a questo istante, non è ancora uscito. Serve a `/next` e
 *  al dry run: dire quando esce il prossimo pezzo invece di "oggi". */
export function nextSlotAfter(date: string, now: Date | string): ScheduledRelease | null {
  const at = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(at.getTime())) return null;
  return scheduledInstantsForDay(date).find((release) => release.instant.getTime() > at.getTime()) ?? null;
}
