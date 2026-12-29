/**
 * Oggi esce qualcosa?
 *
 * Il sito e' statico e la data di pubblicazione e' un campo dei registri, come
 * in `lib/publication.ts`: un pezzo diventa pagina quando una build gira dopo
 * la sua data. La build e' quella di Cloudflare, e Cloudflare la fa partire da
 * un push. Percio' la domanda che questo script risponde e' l'unica che conta
 * per il workflow: c'e' uno slot di oggi che e' passato e che non e' ancora
 * stato rilasciato, e quindi vale la pena di spingere?
 *
 * Se la risposta fosse sempre si', quattro build a settimana finirebbero per
 * lasciare in cronologia duecento commit vuoti che non cambiavano nulla, e un
 * registro di commit illeggibile e' il modo piu' rapido per far smettere di
 * usare la cronologia. Il workflow ricostruisce solo quando questo script dice
 * che qualcosa esce davvero.
 *
 * Gli slot. La giornata editoriale ha quattro uscite, 09:00, 12:00, 15:00 e
 * 18:00 ora di Roma (`lib/publication-schedule.ts`): un pezzo prende la corsia
 * che gli tocca per posizione fra i pezzi con la sua stessa data, e se i pezzi
 * di un giorno sono piu' di quattro il quinto resta fuori — il tetto vale qui
 * come vale la'. "Dovuto" non vuol dire "la data di oggi corrisponde" ma "uno
 * slot di oggi e' passato dopo la mia ultima build", e la risposta dice quale.
 *
 * Perche' le ore sono ricalcolate qui invece di importarle. Questo file gira
 * sul runner di GitHub Actions e su una macchina qualsiasi, senza build e senza
 * bundler: importare TypeScript funziona su Node 24 ma non e' una promessa che
 * si possa fare su un runner che cambia versione da solo. La copia e' piccola
 * (l'offset lo da' `Intl`, non una tabella scritta a mano) e
 * `scripts/test-publication-schedule.mjs` confronta le due copie: se
 * divergono, il test lo dice invece di lasciarlo scoprire a un pezzo uscito
 * all'ora sbagliata.
 *
 * Il marcatore. "Dopo l'ultima build" ha un significato preciso: l'ultimo
 * commit su `main` e' l'ultima volta che Cloudflare ha ricostruito. Il
 * marcatore predefinito e' quindi l'istante di quel commit, letto da git; se
 * git non risponde (o se il checkout e' piu' profondo di un commit e non e' un
 * problema) si usa `--since`. Senza nessuno dei due, il marcatore e' la
 * mezzanotte italiana del giorno in esame: nessuno slot e' ancora uscito.
 *
 * I registri si leggono come testo e non si importano: `scripts/verify.js`
 * gia' fa cosi' perche' non puo' importare TypeScript, e la finestra usata qui
 * e' la stessa, cioe' `slug` e la prima `date` che lo segue appartengono allo
 * stesso oggetto. Il prezzo e' che questa copia della regola puo' separarsi da
 * quella in `lib/publication.ts`, ed e' un rischio noto: se i due si separano,
 * il controllo di `verify.js` che confronta le pagine esportate con i pezzi
 * pubblicati cade, e dice perche'.
 *
 * L'uscita e' su stdout perche' sia il workflow GitHub sia una persona dal
 * terminale la possano leggere. Il contratto con il workflow e' la **prima
 * riga**: `due=true` o `due=false` (`head -1 | cut -d= -f2`). Le righe dopo
 * dicono quale slot e quali pezzi; le note vanno su stderr, cosi' chi legge
 * stdout non deve filtrare niente.
 *
 *   node scripts/is-anything-due-today.mjs
 *   node scripts/is-anything-due-today.mjs --at 2026-03-29T07:00:00Z
 *   node scripts/is-anything-due-today.mjs --day 2026-03-29 --since 2026-03-29T06:00:00Z
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Gli stessi registri che esportano pagine. Le offerte di lavoro hanno una
 *  data di pubblicazione propria ma non fanno parte della coda: `careers` le
 *  genera dal pannello e non ha pezzi con data futura da sbloccare. */
const REGISTRIES = ["lib/posts.ts", "lib/notes.ts", "lib/feedback.ts"];

export const RELEASE_TIME_ZONE = "Europe/Rome";

/** Il tetto della giornata, come in `lib/publication-schedule.ts`. */
export const MAX_RELEASES_PER_DAY = 4;

/** Le quattro uscite. L'ordine e' la corsia: la prima e' la 1. */
export const RELEASE_SLOTS = [
  { lane: 1, hour: 9, minute: 0, label: "09:00", editorialLane: "strategic-seo" },
  { lane: 2, hour: 12, minute: 0, label: "12:00", editorialLane: "technical-research" },
  { lane: 3, hour: 15, minute: 0, label: "15:00", editorialLane: "strategic-seo" },
  { lane: 4, hour: 18, minute: 0, label: "18:00", editorialLane: "founding" },
];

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

/**
 * L'ora di Roma per un istante, e da li' l'offset. `Intl` sa quando si cambia
 * l'ora, quindi non c'e' nessuna tabella da tenere aggiornata: si chiede alla
 * zona che ora e' e si sottrae.
 */
export function zoneOffsetMs(instant) {
  const out = {};
  for (const part of zoneFormatter.formatToParts(instant)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  const asUtc = Date.UTC(out.year, out.month - 1, out.day, out.hour, out.minute, out.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Il giorno italiano di un istante: e' questo "oggi" per la coda. */
export function romeDayOf(instant) {
  const out = {};
  for (const part of zoneFormatter.formatToParts(instant)) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return `${String(out.year).padStart(4, "0")}-${String(out.month).padStart(2, "0")}-${String(out.day).padStart(2, "0")}`;
}

/**
 * L'istante di un'ora locale. Due passaggi: il primo usa l'offset letto in un
 * istante che nel giorno del cambio d'ora puo' stare dal lato sbagliato della
 * transizione, il secondo lo rilegge dove l'istante e' finito.
 */
export function zonedInstant(date, hour, minute = 0) {
  const [year, month, day] = date.split("-").map(Number);
  const naive = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstGuess = naive - zoneOffsetMs(new Date(naive));
  return new Date(naive - zoneOffsetMs(new Date(firstGuess)));
}

/** Le quattro uscite di un giorno, con l'istante vero di ognuna. */
export function daySlots(date) {
  return RELEASE_SLOTS.map((slot) => ({
    ...slot,
    instant: zonedInstant(date, slot.hour, slot.minute),
  }));
}

/**
 * Gli slot usciti fra il marcatore e adesso: `since` escluso, `at` incluso. Uno
 * slot gia' rilasciato non si rilascia due volte, e alle 09:00:00 in punto
 * quello delle 09:00 e' dovuto.
 */
export function releasedSlotsBetween(date, since, at) {
  return daySlots(date).filter(
    (slot) => slot.instant.getTime() > since.getTime() && slot.instant.getTime() <= at.getTime(),
  );
}

/**
 * I pezzi per giorno, letti come testo.
 *
 * La corsia di un pezzo e' la sua posizione fra i pezzi con la stessa data:
 * nell'ordine in cui il registro li elenca, che e' un ordine stabile e non
 * dipende dall'ora in cui si guarda. Una data con cinque pezzi restituisce i
 * primi quattro e segnala il quinto, perche' oltre il tetto non c'e' un'ora.
 */
export function piecesByDay(registries = REGISTRIES, base = root) {
  const byDay = new Map();
  for (const file of registries) {
    const source = readFileSync(join(base, file), "utf8");
    for (const match of source.matchAll(/slug:\s*"([^"]+)"[\s\S]*?date:\s*"([^"]+)"/g)) {
      const date = match[2];
      if (!byDay.has(date)) byDay.set(date, []);
      byDay.get(date).push({ slug: match[1], file: file.replace("lib/", "").replace(".ts", "") });
    }
  }
  return byDay;
}

/**
 * Le corsie di una lista di pezzi, e l'eventuale eccedenza.
 *
 * Il taglio e' a `MAX_RELEASES_PER_DAY`: oltre il quarto pezzo non c'e' un'ora,
 * e quei pezzi tornano in `overflow` invece di sparire, perche' chi legge deve
 * poterli spostare a mano. Ordinare e tagliare qui, in una funzione senza I/O,
 * e' quello che rende il tetto verificabile senza dover scrivere cinque pezzi
 * in un registro vero.
 */
export function queueFrom(pieces) {
  return {
    queued: pieces.slice(0, MAX_RELEASES_PER_DAY).map((piece, index) => ({
      ...piece,
      lane: index + 1,
      label: RELEASE_SLOTS[index].label,
    })),
    overflow: pieces.slice(MAX_RELEASES_PER_DAY),
  };
}

/** La coda di un giorno con le corsie assegnate, e l'eventuale eccedenza. */
export function laneQueue(date, registries = REGISTRIES, base = root) {
  return queueFrom(piecesByDay(registries, base).get(date) ?? []);
}

/** Il marcatore predefinito: l'istante dell'ultimo commit, cioe' l'ultima
 *  volta che una build e' partita. `null` se git non risponde. */
function lastBuildMarker() {
  try {
    const iso = execFileSync("git", ["log", "-1", "--format=%cI"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const parsed = new Date(iso);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  } catch {
    return null;
  }
}

function parseArgs(argv) {
  const args = { at: null, since: null, day: null };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    if (value === "--at") args.at = argv[++i] ?? null;
    else if (value === "--since") args.since = argv[++i] ?? null;
    else if (value === "--day") args.day = argv[++i] ?? null;
    else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) args.day = value;
  }
  return args;
}

function note(message) {
  console.error(`is-anything-due-today: ${message}`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));

  // Il giorno accettato senza `--day` resta quello di sempre: una data
  // YYYY-MM-DD passata come primo argomento. Chi non passa niente prende
  // l'istante di adesso e ne ricava il giorno italiano.
  const at = args.at ? new Date(args.at) : new Date();
  if (Number.isNaN(at.getTime())) {
    console.log("due=false");
    console.log(`is-anything-due-today: ${args.at} non e' un istante ISO leggibile`);
    process.exit(1);
  }

  const day = args.day ?? romeDayOf(at);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    console.log("due=false");
    console.log(`is-anything-due-today: ${day} non e' una data YYYY-MM-DD`);
    process.exit(1);
  }

  const midnight = zonedInstant(day, 0, 0);
  let since = midnight;
  let sinceSource = "mezzanotte italiana (nessuno slot ancora uscito)";
  if (args.since) {
    const parsed = new Date(args.since);
    if (Number.isNaN(parsed.getTime())) {
      console.log("due=false");
      console.log(`is-anything-due-today: --since ${args.since} non e' un istante ISO leggibile`);
      process.exit(1);
    }
    since = parsed;
    sinceSource = "--since";
  } else {
    const marker = lastBuildMarker();
    if (marker && marker.getTime() > midnight.getTime()) {
      since = marker;
      sinceSource = "ultimo commit (ultima build)";
    }
  }

  const { queued, overflow } = laneQueue(day);
  const released = releasedSlotsBetween(day, since, at);
  for (const piece of overflow) {
    note(`${day} ha piu' di ${MAX_RELEASES_PER_DAY} pezzi: ${piece.file}/${piece.slug} resta fuori dalla coda (tetto giornaliero)`);
  }

  const duePieces = [];
  const dueSlots = [];
  for (const slot of released) {
    const piece = queued.find((candidate) => candidate.lane === slot.lane);
    if (!piece) continue;
    dueSlots.push(slot);
    duePieces.push(`- ${piece.file}/${piece.slug} (${slot.label} ${RELEASE_TIME_ZONE}, corsia ${slot.editorialLane})`);
  }

  if (duePieces.length > 0) {
    // Prima riga: il contratto con il workflow. `cut -d= -f2` legge solo questa.
    console.log("due=true");
    console.log(`slot=${dueSlots.map((slot) => `${slot.label} ${RELEASE_TIME_ZONE} (${slot.instant.toISOString()})`).join(" + ")}`);
    console.log(`day=${day}`);
    console.log(`since=${since.toISOString()} (${sinceSource})`);
    console.log(duePieces.join("\n"));
    return;
  }

  console.log("due=false");
  console.log(`day=${day}`);
  console.log(`since=${since.toISOString()} (${sinceSource})`);

  const next = daySlots(day).find((slot) => slot.instant.getTime() > at.getTime());
  if (queued.length === 0) {
    note(`nessun pezzo porta la data ${day}: il registro non ha niente da pubblicare`);
  } else if (released.length > 0 && next) {
    note(`slot passati ma senza pezzo: la coda di ${day} e' ${queued.map((p) => `#${p.lane} ${p.slug}`).join(", ")}; prossimo slot ${next.label} ${RELEASE_TIME_ZONE} (${next.instant.toISOString()})`);
  } else if (next) {
    note(`nessuno slot di ${day} e' passato dopo ${since.toISOString()}: il primo e' ${next.label} ${RELEASE_TIME_ZONE} (${next.instant.toISOString()})`);
  } else {
    note(`gli slot di ${day} sono tutti passati dopo ${since.toISOString()}, ma nessuno aveva un pezzo: niente da spingere`);
  }
}

// Eseguito come script, non importato (il test lo importa per confrontare le due
// copie della regola). `resolve` normalizza i separatori: su Windows
// `process.argv[1]` e `import.meta.url` possono scrivere la stessa cartella in
// due modi diversi.
if (resolve(process.argv[1] ?? "") === resolve(fileURLToPath(import.meta.url))) {
  main();
}
