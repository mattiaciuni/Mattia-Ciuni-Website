/**
 * Oggi esce qualcosa adesso?
 *
 * Il sito e' statico e la data (piu' la fascia oraria, se c'e') decide se un
 * pezzo e' pubblico, come in `lib/publication.ts`: un pezzo diventa pagina
 * quando una build gira dopo il suo momento di pubblicazione. La build e' quella
 * di Cloudflare, e Cloudflare la fa partire da un push. Percio' la domanda che
 * questo script risponde e' l'unica che conta per il workflow: in questo
 * momento e' scaduta una fascia oraria, e quindi vale la pena di spingere?
 *
 * Il calendario editoriale pubblica al massimo quattro pezzi al giorno, alle
 * 09:00, 12:00, 15:00 e 18:00 ora di Roma (`Europe/Rome`). Il workflow gira
 * otto volte al giorno (07:00, 08:00, 10:00, 11:00, 13:00, 14:00, 16:00,
 * 17:00 UTC) per coprire tutte le fasce in inverno e in estate: solo la corsa
 * dentro la finestra di una fascia spinge, le altre escono verdi senza fare
 * niente.
 *
 * La finestra e' di 59 minuti: una fascia scaduta da meno di un'ora e' "di
 * oggi adesso". Serve a non spingere due volte la stessa fascia nella stessa
 * giornata, e a lasciare il tempo a GitHub Actions di partire in ritardo.
 *
 * I registri si leggono come testo e non si importano: `scripts/verify.js`
 * gia' fa cosi' perche' non puo' importare TypeScript. La copia della regola
 * puo' separarsi da quella in `lib/publication.ts`, ed e' un rischio noto: se
 * i due si separano, il controllo di `verify.js` che confronta le pagine
 * esportate con i pezzi pubblicati cade, e dice perche'.
 *
 * L'uscita e' su stdout perche' sia il workflow GitHub sia una persona dal
 * terminale la possano leggere: `due=true`, `due=false`, o un elenco di slug
 * quando qualcosa non torna.
 *
 * Per provarlo a un'ora precisa: `--now=2026-12-30T09:01:00+01:00`.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// Gli stessi registri che esportano pagine. Le offerte di lavoro hanno una data
// di pubblicazione propria ma non fanno parte della coda: `careers` le genera
// dal pannello e non ha pezzi con data futura da sbloccare.
const REGISTRIES = ["lib/posts.ts", "lib/notes.ts", "lib/feedback.ts"];

const nowArg = process.argv.find((arg) => arg.startsWith("--now="))?.slice(6);
const now = nowArg ? new Date(nowArg) : new Date();
if (Number.isNaN(now.getTime())) {
  console.log("due=false");
  console.log(`is-anything-due-today: --now=${nowArg} non e' un istante ISO valido`);
  process.exit(1);
}

const parts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
}).formatToParts(now);
const rome = (type) => parts.find((p) => p.type === type)?.value ?? "00";
const day = `${rome("year")}-${rome("month")}-${rome("day")}`;
const nowMinutes = Number(rome("hour")) * 60 + Number(rome("minute"));

const slotMinutes = (time) => {
  if (!time) return 0;
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

// Una fascia e' "di oggi adesso" quando e' scaduta da meno di un'ora.
const WINDOW_MINUTES = 59;

const due = [];
for (const file of REGISTRIES) {
  const source = readFileSync(join(root, file), "utf8");
  for (const block of source.split(/slug:\s*"/).slice(1)) {
    const slug = block.slice(0, block.indexOf('"'));
    const head = block.slice(0, block.indexOf("content: [") >= 0 ? block.indexOf("content: [") : 600);
    const date = (head.match(/date:\s*"([^"]+)"/) || [])[1];
    const time = (head.match(/time:\s*"([^"]+)"/) || [])[1];
    if (!date || date !== day) continue;
    const age = nowMinutes - slotMinutes(time);
    if (age >= 0 && age <= WINDOW_MINUTES) {
      due.push(`${file.replace("lib/", "").replace(".ts", "")}/${slug}`);
    }
  }
}

if (due.length > 0) console.log(`due=true\n- ${due.join("\n- ")}`);
else console.log("due=false");
