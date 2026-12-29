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
