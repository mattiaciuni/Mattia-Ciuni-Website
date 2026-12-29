// Mette alla prova gli orari di uscita: le quattro corsie al giorno in ora di
// Roma, il cambio d'ora e il tetto giornaliero.
//
// Perche' esiste: qui dentro ci sono le promesse che non lasciano traccia
// nell'HTML e che si rompono in silenzio. Che un pezzo delle 18:00 non sia
// pubblico alle 15:00. Che l'ultima domenica di marzo e l'ultima di ottobre
// spostino l'ora di un'ora soltanto. Che il quinto pezzo di un giorno non
// abbia un'ora invece di prendersi quella di qualcun altro. Che il risultato
// non cambi col fuso del server: la CI gira in UTC, la macchina di Mattia in
// Europa, e un orario che dipende da dove gira il test non e' un orario.
//
// E che le due copie della regola dicano la stessa cosa: quella TypeScript che
// decide (lib/publication-schedule.ts) e quella in JavaScript che il workflow
// esegue senza build (scripts/is-anything-due-today.mjs).
//
// Non usa nessun framework: `node scripts/test-publication-schedule.mjs`.
// Esce con codice diverso da zero al primo FAIL, con la riga che spiega cosa
// non torna.
const schedule = await import(new URL("../lib/publication-schedule.ts", import.meta.url).href);
const script = await import(new URL("./is-anything-due-today.mjs", import.meta.url).href);

let failures = 0;
function check(name, condition, detail = "") {
  console.log((condition ? "PASS" : "FAIL") + " " + name + (condition || !detail ? "" : ` -> ${detail}`));
  if (!condition) failures += 1;
}

const iso = (date) => date.toISOString();
const same = (actual, expected) => iso(actual) === expected;

// --- 1. le quattro uscite di un giorno d'inverno -----------------------------
// Gennaio e' ora solare: 09:00 a Roma sono le 08:00 UTC.
const january = schedule.scheduledInstantsForDay("2026-01-15");
check(
  "inverno: 09:00 Roma = 08:00 UTC",
  same(january[0].instant, "2026-01-15T08:00:00.000Z"),
  iso(january[0].instant),
);
check(
  "inverno: le quattro uscite cadono a 08, 11, 14, 17 UTC",
  january.map((release) => iso(release.instant)).join(",") ===
    "2026-01-15T08:00:00.000Z,2026-01-15T11:00:00.000Z,2026-01-15T14:00:00.000Z,2026-01-15T17:00:00.000Z",
  january.map((release) => iso(release.instant)).join(","),
);
check(
  "le corsie sono quattro e sono quelle dichiarate",
  schedule.RELEASE_SLOTS.map((slot) => `${slot.label}:${slot.editorialLane}`).join(" ") ===
    "09:00:strategic-seo 12:00:technical-research 15:00:strategic-seo 18:00:founding",
  schedule.RELEASE_SLOTS.map((slot) => `${slot.label}:${slot.editorialLane}`).join(" "),
);

// --- 2. il confine d'ora legale di marzo 2026 --------------------------------
// L'ultima domenica di marzo e' il 29: alle 02:00 locali l'orologio salta alle
// 03:00, e da li' in poi Roma e' UTC+2. Il sabato prima e' ancora UTC+1.
check("il 2026-03-29 e' l'ultima domenica di marzo", new Date("2026-03-29T12:00:00Z").getUTCDay() === 0);
check("il 2026-10-25 e' l'ultima domenica di ottobre", new Date("2026-10-25T12:00:00Z").getUTCDay() === 0);
check(
  "l'ora legale: sabato 28 marzo 09:00 Roma = 08:00 UTC (ora solare)",
  same(schedule.scheduledInstant("2026-03-28", 1), "2026-03-28T08:00:00.000Z"),
  iso(schedule.scheduledInstant("2026-03-28", 1)),
);
check(
  "l'ora legale: domenica 29 marzo 09:00 Roma = 07:00 UTC (ora legale)",
  same(schedule.scheduledInstant("2026-03-29", 1), "2026-03-29T07:00:00.000Z"),
  iso(schedule.scheduledInstant("2026-03-29", 1)),
);
check(
  "l'ora legale: la domenica di marzo tutte le uscite sono un'ora prima in UTC",
  schedule
    .scheduledInstantsForDay("2026-03-29")
    .map((release) => iso(release.instant))
    .join(",") ===
    "2026-03-29T07:00:00.000Z,2026-03-29T10:00:00.000Z,2026-03-29T13:00:00.000Z,2026-03-29T16:00:00.000Z",
  schedule
    .scheduledInstantsForDay("2026-03-29")
    .map((release) => iso(release.instant))
    .join(","),
);

// --- 3. il confine d'ora solare di ottobre 2026 ------------------------------
// L'ultima domenica di ottobre e' il 25: alle 03:00 locali si torna alle 02:00.
// Il sabato prima e' ancora UTC+2, la domenica e' UTC+1.
check(
  "ritorno all'ora solare: sabato 24 ottobre 09:00 Roma = 07:00 UTC",
  same(schedule.scheduledInstant("2026-10-24", 1), "2026-10-24T07:00:00.000Z"),
  iso(schedule.scheduledInstant("2026-10-24", 1)),
);
check(
  "ritorno all'ora solare: domenica 25 ottobre 09:00 Roma = 08:00 UTC",
  same(schedule.scheduledInstant("2026-10-25", 1), "2026-10-25T08:00:00.000Z"),
  iso(schedule.scheduledInstant("2026-10-25", 1)),
);

// La prova che l'istante e' davvero quell'ora a Roma, senza fidarsi della
// funzione che l'ha calcolato: si rilegge l'istante con `Intl` e si guarda il
// muro dell'orologio.
const wall = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Rome",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  day: "2-digit",
  month: "2-digit",
}).format(schedule.scheduledInstant("2026-03-29", 4));
check("l'istante delle 18:00 riletto a Roma e' 18:00 del 29/03", wall === "29/03, 18:00", wall);

// --- 4. nessun pezzo esce prima del suo istante -------------------------------
const march29Slot4 = schedule.scheduledInstant("2026-03-29", 4);
check(
  "un pezzo non e' pubblico un millisecondo prima del suo istante",
  schedule.isPublishedBySlot("2026-03-29", 4, new Date(march29Slot4.getTime() - 1)) === false,
);
check(
  "un pezzo e' pubblico esattamente al suo istante",
  schedule.isPublishedBySlot("2026-03-29", 4, march29Slot4) === true,
);
check(
  "un pezzo delle 18:00 non e' pubblico alle 15:00 dello stesso giorno",
  schedule.isPublishedBySlot("2026-03-29", 4, schedule.scheduledInstant("2026-03-29", 3)) === false,
);
check(
  "un pezzo delle 09:00 e' pubblico quando le 18:00 sono passate",
  schedule.isPublishedBySlot("2026-03-29", 1, march29Slot4) === true,
);

// --- 5. quali uscite sono dovute a un istante --------------------------------
check(
  "alle 08:59 di Roma del 15 gennaio nessuna uscita e' dovuta",
  schedule.slotsDueBy("2026-01-15", "2026-01-15T07:59:00Z").length === 0,
);
check(
  "alle 09:00 in punto di Roma e' dovuta solo la prima",
  schedule.slotsDueBy("2026-01-15", "2026-01-15T08:00:00Z").map((r) => r.lane).join(",") === "1",
);
check(
  "alle 18:00 in punto sono dovute tutte e quattro",
  schedule.slotsDueBy("2026-01-15", "2026-01-15T17:00:00Z").map((r) => r.lane).join(",") === "1,2,3,4",
);
check(
  "la finestra fra due build e' semiaperta: lo slot gia' rilasciato non torna",
  schedule
    .slotsReleasedBetween("2026-01-15", "2026-01-15T08:00:00Z", "2026-01-15T11:00:00Z")
    .map((r) => r.lane)
    .join(",") === "2",
);
check(
  "il prossimo slot dopo le 15:00 e' quello delle 18:00",
  schedule.nextSlotAfter("2026-01-15", "2026-01-15T14:30:00Z")?.label === "18:00",
);

// --- 6. il tetto di quattro pezzi al giorno -----------------------------------
check("il tetto dichiarato e' quattro", schedule.MAX_RELEASES_PER_DAY === 4);
check("la corsia 5 non ha un istante", schedule.scheduledInstant("2026-01-15", 5) === null);
check("la corsia 0 non ha un istante", schedule.scheduledInstant("2026-01-15", 0) === null);
check("la corsia -1 non ha un istante", schedule.scheduledInstant("2026-01-15", -1) === null);
check(
  "una corsia inesistente non e' mai pubblicata",
  schedule.isPublishedBySlot("2026-01-15", 5, "2030-01-01T00:00:00Z") === false,
);
check(
  "un'uscita per corsia: quattro corsie, quattro istanti distinti",
  new Set(schedule.scheduledInstantsForDay("2026-01-15").map((r) => iso(r.instant))).size === 4,
);

// Il tetto vale anche sulla coda vera dei registri: se un giorno ne avesse
// cinque, il quinto non deve ricevere un'ora in prestito.
const queue = script.laneQueue("2026-11-02");
check(
  "la coda di un giorno vero rispetta il tetto",
  queue.queued.length <= script.MAX_RELEASES_PER_DAY && queue.overflow.length === 0,
  `queued=${queue.queued.length} overflow=${queue.overflow.length}`,
);
check(
  "la coda assegna le corsie in ordine, dalla 1",
  queue.queued.every((piece, index) => piece.lane === index + 1),
);
// Cinque pezzi con la stessa data: il quinto non riceve un'ora in prestito,
// torna indietro come eccedenza da spostare a mano.
const five = script.queueFrom([
  { slug: "a", file: "posts" },
  { slug: "b", file: "posts" },
  { slug: "c", file: "posts" },
  { slug: "d", file: "posts" },
  { slug: "e", file: "posts" },
]);
check(
  "cinque pezzi in un giorno: quattro in coda, il quinto in eccedenza",
  five.queued.length === 4 && five.overflow.length === 1 && five.overflow[0].slug === "e" && five.queued[3].label === "18:00",
  `queued=${five.queued.map((p) => p.slug + "@" + p.label).join(",")} overflow=${five.overflow.map((p) => p.slug).join(",")}`,
);

// --- 7. le due copie della regola dicono la stessa cosa -----------------------
// Se questa parte cade, il workflow spinge la build all'ora sbagliata e niente
// nel sito se ne accorge: per questo il confronto sta qui e non in un commento.
const days = ["2026-01-15", "2026-03-28", "2026-03-29", "2026-10-24", "2026-10-25", "2026-07-04"];
let copiesAgree = true;
let disagreement = "";
for (const day of days) {
  const fromTs = schedule.scheduledInstantsForDay(day).map((release) => iso(release.instant));
  const fromScript = script.daySlots(day).map((slot) => iso(slot.instant));
  if (fromTs.join(",") !== fromScript.join(",")) {
    copiesAgree = false;
    disagreement = `${day}: ${fromTs.join(",")} vs ${fromScript.join(",")}`;
  }
}
check("le due copie degli orari coincidono su sei giorni di riferimento", copiesAgree, disagreement);
check(
  "le due copie concordano sul giorno italiano di un istante a cavallo della mezzanotte",
  schedule.romeDayOf(new Date("2026-03-29T22:30:00Z")) === script.romeDayOf(new Date("2026-03-29T22:30:00Z")) &&
    schedule.romeDayOf(new Date("2026-03-29T22:30:00Z")) === "2026-03-30",
  schedule.romeDayOf(new Date("2026-03-29T22:30:00Z")),
);

// --- 8. il risultato non dipende dal fuso del server --------------------------
// Il test si rilancia in due processi con un `TZ` diverso e pretende la stessa
// risposta. E' l'unico modo di dimostrare che l'ora di Roma non e' l'ora della
// macchina su cui gira la build.
if (process.env.RELEASE_SCHEDULE_TZ_PROBE !== "1") {
  const { execFileSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");
  const self = fileURLToPath(import.meta.url);
  const probes = ["UTC", "Asia/Tokyo", "America/New_York", "Pacific/Kiritimati"];
  const answers = [];
  for (const zone of probes) {
    const out = execFileSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", self], {
      env: { ...process.env, TZ: zone, RELEASE_SCHEDULE_TZ_PROBE: "1" },
      encoding: "utf8",
    });
    const answer = out.split("\n").find((line) => line.startsWith("ANSWER ")) ?? "";
    answers.push({ zone, answer });
  }
  const reference = answers[0].answer;
  const allSame = answers.every((entry) => entry.answer === reference);
  check(
    `lo stesso risultato con quattro fusi diversi (${probes.join(", ")})`,
    allSame && reference.length > 0,
    answers.map((entry) => `${entry.zone}=${entry.answer}`).join(" | "),
  );
} else {
  // Modalita' sonda: si stampa una risposta compatta e si esce.
  const probe = [
    schedule.scheduledInstant("2026-03-29", 1).toISOString(),
    schedule.scheduledInstant("2026-03-29", 4).toISOString(),
    schedule.scheduledInstant("2026-01-15", 1).toISOString(),
    schedule.scheduledInstant("2026-10-25", 2).toISOString(),
  ].join(",");
  console.log(`ANSWER ${probe}`);
  process.exit(failures > 0 ? 1 : 0);
}

console.log(failures === 0 ? "ALL PASS" : `${failures} FAIL`);
process.exit(failures === 0 ? 0 : 1);
