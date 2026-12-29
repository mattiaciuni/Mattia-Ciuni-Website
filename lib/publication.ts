/**
 * Quando un pezzo diventa pubblico.
 *
 * Il sito è statico, quindi una data nel futuro non si sblocca da sola: il
 * pezzo è scritto, revisionato e committato **oggi**, e resta invisibile
 * finché il momento non arriva. La build che gira quel giorno lo esporta, e
 * nient'altro cambia. Così il piano editoriale vive nel repository invece che
 * in un calendario a parte, e la revisione ha tutto lo spazio che vuole: un
 * pezzo con data futura è una bozza che si vede, non una pagina pubblicata.
 *
 * Il calendario ha una frequenza fissa e bassa: al massimo **due pezzi al
 * giorno**, alle **09:00** e alle **17:00** ora di Roma (`Europe/Rome`), e il
 * cron del workflow gira abbastanza spesso da coprire entrambe le ore anche
 * quando l'ora legale cambia. Un pezzo senza `time` (l'archivio già uscito e le
 * note) resta legato al solo giorno, come prima.
 *
 * La regola è `data <= oggi, e se oggi la fascia oraria è arrivata`, e `date`
 * è già il campo che il resto del sito usa per ordinare, per il sitemap, per
 * il feed e per le liste correlate. Non esiste un secondo calendario da tenere
 * allineato al primo.
 *
 * ---------------------------------------------------------------------------
 * L'ORA. Il piano editoriale ha quattro uscite al giorno — 09:00, 12:00, 15:00
 * e 18:00 ora di Roma, vedi `lib/publication-schedule.ts` — ma **questo file
 * non le fa rispettare, e non può**. Un export statico non ha niente che gira
 * alle 09:00: quando la build parte, esporta tutte le pagine la cui data è
 * arrivata, e quel pacchetto resta com'è fino alla build dopo. Se una build
 * gira alle 07:00 di Roma, il pezzo delle 18:00 di quel giorno esce alle 07:00.
 * Scrivere qui un filtro sull'ora non lo renderebbe più puntuale: lo
 * renderebbe *assente*, perché il cron gira prima del primo slot e ogni pezzo
 * resterebbe fuori fino alla giornata successiva.
 *
 * Quindi la divisione dei compiti è questa, ed è l'unica onesta:
 *
 *   - **questo file** decide *cosa* il build esporta: tutto ciò che porta la
 *     data di oggi o una data passata (`date <= BUILD_DAY`);
 *   - **l'ora** la dichiara `lib/publication-schedule.ts` e la fa rispettare
 *     `.github/workflows/publish-scheduled.yml`, che decide *quando* spingere
 *     il commit che fa ripartire la build. Lo slot esiste nel calendario e nel
 *     cron, non nella pagina;
 *   - **chi non è una pagina** — la notifica Telegram di un'uscita, un
 *     controllo su cosa è già uscito — usa `isPublishedBySlot()` qui sotto,
 *     che è l'unica funzione che risponde "è uscito?" guardando l'orologio.
 *
 * Il giorno è quello UTC (`toISOString`), non quello di Roma. È una
 * approssimazione che esiste per necessità: `date` è una stringa senza fuso, e
 * confrontarla con un giorno UTC significa che fra le 00:00 e le 01:00 (o le
 * 02:00) italiane la build vede ancora il giorno prima. Per un pezzo che esce
 * alle 09:00 non cambia nulla — la prima build utile è comunque dopo — e
 * cambiare la regola adesso vorrebbe dire cambiare il senso di tutte le date
 * già pubblicate.
 *
 * `scripts/verify.js` non può importare TypeScript: legge i registri come
 * testo e ricava da sé la stessa regola, fuso di Roma compreso. Due copie
 * della stessa verità sono un rischio noto, ed è per questo che il controllo
 * che confronta il numero di pagine esportate con il numero di pezzi pubblicati
 * resta al suo posto: se il filtro e la sua copia si separano, quel controllo
 * cade e lo dice.
 */

export const PUBLICATION_TIME_ZONE = "Europe/Rome";

/** Giorno e minuto locali a Roma per un istante dato, calcolati una volta. */
function romeParts(instant: Date): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: PUBLICATION_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return {
    day: `${value("year")}-${value("month")}-${value("day")}`,
    minutes: Number(value("hour")) * 60 + Number(value("minute")),
  };
}

const NOW = romeParts(new Date());

/** Il giorno di questa build, a Roma. Calcolato una volta, non a ogni pezzo:
 *  un pezzo che si pubblica mentre la build attraversa la mezzanotte deve
 *  avere una risposta sola. */
const BUILD_DAY = NOW.day;

/** Il minuto del giorno di questa build, a Roma. */
const BUILD_MINUTES = NOW.minutes;

function minutesOf(time?: string): number {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Un pezzo è pubblico quando la sua data è arrivata, e oggi quando la sua
 *  fascia oraria (se c'è) è arrivata. */
export function isPublished(date: string, time?: string): boolean {
  if (date < BUILD_DAY) return true;
  if (date > BUILD_DAY) return false;
  return !time || minutesOf(time) <= BUILD_MINUTES;
}

/** I pezzi che questa build rende pubblici adesso, cioè quelli di oggi la cui
 *  fascia oraria è già arrivata. */
export function isNewToday(date: string, time?: string): boolean {
  return date === BUILD_DAY && (!time || minutesOf(time) <= BUILD_MINUTES);
}

export const buildDay = BUILD_DAY;
export const buildTime = `${String(Math.floor(BUILD_MINUTES / 60)).padStart(2, "0")}:${String(BUILD_MINUTES % 60).padStart(2, "0")}`;

/**
 * L'orario di uscita, riesportato da qui perché chi cerca "quando esce" apre
 * questo file e non un secondo. Le funzioni sono pure e non dipendono da questo
 * build: vedono l'istante che gli si passa.
 */
export {
  MAX_RELEASES_PER_DAY,
  RELEASE_SLOTS,
  RELEASE_TIME_ZONE,
  isPublishedBySlot,
  isSlotReleased,
  nextSlotAfter,
  romeDayOf,
  scheduledInstant,
  scheduledInstantsForDay,
  scheduledRelease,
  slotsDueBy,
  slotsReleasedBetween,
  zoneOffsetMs,
  zonedDateTimeToInstant,
} from "./publication-schedule";

export type { EditorialLane, ReleaseLane, ReleaseSlot, ScheduledRelease } from "./publication-schedule";
