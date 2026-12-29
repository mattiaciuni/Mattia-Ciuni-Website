# La cadenza di uscita: quattro slot, e cosa li fa rispettare

Quattro uscite al giorno, a ore fisse di Roma. Questo file è il registro di
come la regola è scritta, chi la fa rispettare davvero, e cosa manca perché
sia completa. La matematica degli orari sta in
[`lib/publication-schedule.ts`](../lib/publication-schedule.ts), il filtro che
decide cosa il build esporta in [`lib/publication.ts`](../lib/publication.ts),
la copia in JavaScript che il workflow esegue in
[`scripts/is-anything-due-today.mjs`](../scripts/is-anything-due-today.mjs).

---

## 1 · Le quattro uscite, e a chi parla ognuna

Le ore sono ore di **Roma** (`Europe/Rome`), non ore UTC e non l'ora della
macchina su cui gira la build. L'ora legale la decide `Intl`, non una tabella
scritta a mano: il 29 marzo 2026 e il 25 ottobre 2026 le uscite si spostano di
un'ora in UTC, e i test lo verificano.

| Corsia | Ora (Roma) | Corsia editoriale | Cosa ci va |
| --- | --- | --- | --- |
| 1 | 09:00 | `strategic-seo` | il pezzo che deve prendersi una ricerca: titolo-affermazione, query dichiarata, un dato concreto |
| 2 | 12:00 | `technical-research` | il pezzo tecnico o di ricerca: corretto prima che persuasivo, e verificabile riga per riga |
| 3 | 15:00 | `strategic-seo` | il secondo pezzo della giornata che guarda alla ricerca |
| 4 | 18:00 | `founding` | il pezzo del fondatore: quello che firma Mattia e che resta per chi torna a casa |

**La corsia è la posizione.** Un pezzo non dichiara la sua corsia: la ottiene
dall'ordine in cui i registri (`lib/posts.ts`, `lib/notes.ts`,
`lib/feedback.ts`) elencano i pezzi con la stessa data. Primo della giornata →
09:00, quarto → 18:00. L'ordine del registro è stabile, quindi la corsia di un
pezzo non cambia da una build all'altra.

**Il tetto è quattro.** `MAX_RELEASES_PER_DAY = 4`: oltre il quarto pezzo non
c'è un'ora, e il quinto ***resta fuori dalla coda*** invece di ricevere in
prestito l'ora di qualcun altro. `scheduledInstant(date, 5)` risponde `null`,
`isPublishedBySlot(date, 5, …)` risponde sempre `false`, e
`is-anything-due-today.mjs` scrive su stderr che quel pezzo è fuori. Un quinto
pezzo in un giorno è il segnale che il piano editoriale si sta gonfiando, e il
posto dove accorgersene è questo, non una pagina del sito.

### La tensione con la regola SEO, dichiarata e non nascosta

`.claude/skills/editorial-noesia/SKILL.md` §4 dice una cosa diversa: **massimo
due pezzi a settimana**, e mai più di due URL nuovi lo stesso giorno, perché
un dominio giovane che pubblica in blocco viene riconosciuto come tale. Il
tetto di quattro qui sopra è un tetto *tecnico* (quante ore esistono in una
giornata), non un permesso: la cadenza che si pubblica resta quella del
contratto editoriale. Se un giorno i registri portassero cinque pezzi datati
oggi, la risposta non è alzare il tetto. Le due regole vanno tenute presenti
insieme: quattro è il massimo che la giornata sa smaltire, due a settimana è
quanto si scrive.

---

## 2 · Cosa il build statico fa, e cosa no

Questa è la parte che si sbaglia più spesso, quindi è scritta per intero.

Il sito è un **export statico**. Non c'è un processo che gira alle 09:00: quando
la build parte, esporta tutte le pagine la cui `date` è arrivata, e quel
pacchetto resta com'è fino alla build dopo. Quindi:

| Chi | Cosa fa davvero | Cosa non può fare |
| --- | --- | --- |
| `lib/publication.ts` — `isPublished` | decide **cosa** il build esporta: `date <= BUILD_DAY` (giorno UTC) | non sa niente dell'ora: quel confronto è fra stringhe `YYYY-MM-DD` |
| `lib/publication-schedule.ts` | dice **quando** un pezzo dovrebbe uscire (istante vero, fuso calcolato) | **non trattiene niente**: è una dichiarazione di intenti, non un filtro |
| `.github/workflows/publish-scheduled.yml` + `scripts/is-anything-due-today.mjs` | decide **quando spingere**, cioè quando una build parte | non pubblica niente di suo: spinge un commit vuoto, Cloudflare ricostruisce |
| `functions/api/telegram.ts` | annuncia un'uscita già avvenuta | non pubblica, non modifica, non riprogramma niente |

**La frase che conta.** La pagina non conosce il proprio slot. Se una build gira
alle 07:00 di Roma, il pezzo delle 18:00 di quel giorno esce alle 07:00. Se
nessuna build gira quel giorno, il pezzo esce quando la build dopo gira — e se
è datato ieri, esce comunque (perché `date <= oggi`), quindi il ritardo non
perde nulla ma non si recupera nemmeno.

**Da dove viene la precisione oraria.** Dal cron del workflow, non dalla
pagina. `is-anything-due-today.mjs` risponde `due=true` solo quando uno slot di
oggi è passato **dopo il marcatore dell'ultima build** (l'istante dell'ultimo
commit su `main`, letto da git; oppure `--since`), e dice **quale** slot. La
finestra è semiaperta a sinistra (`since` escluso) e chiusa a destra, così che
uno slot già rilasciato non si rilasci due volte e che allo scoccare del minuto
lo slot sia dovuto.

### Il limite onesto di oggi: il cron gira una volta al giorno

Il cron in `.github/workflows/publish-scheduled.yml` è
`0 6 * * 1,3,4,5` — **una** corsa al giorno, su quattro giorni. Con quella
riga le ore 09:00, 12:00, 15:00 e 18:00 **non** vengono rispettate: la corsa
delle 06:00 UTC (07:00 o 08:00 a Roma, a seconda dell'ora legale) è *prima* del
primo slot, quindi lo script risponderà `due=false` e quella giornata non
spingerà nulla. Lo slot esiste nel calendario e nel codice, ma non nel cron.

Portare la precisione oraria a quello che il codice dichiara è una riga sola
nel workflow (una corsa per slot: `0 7,10,13,16 * * *` d'inverno,
`0 6,9,13,15 * * *` d'estate, oppure un'unica riga che chieda
`is-anything-due-today.mjs` più spesso e lasci decidere a lui). **Non è stata
cambiata in questa modifica**, perché il workflow non è fra i file di questo
lavoro e perché il cron di GitHub Actions ritarda di minuti anche quando è
giusto: è un lavoro editoriale-operativo da fare con Mattia, non un dettaglio
da infilare qui di nascosto. Fino ad allora: quanto si decide nel repository
sul *cosa* esce vale; l'*ora* vale quando qualcuno costruisce a quell'ora.

---

## 3 · Il canale Telegram: cosa serve, e cosa succede se manca

`functions/api/telegram.ts` è una Cloudflare Pages Function. Manda **un**
messaggio per ogni pezzo uscito — titolo, riga di riepilogo, categoria, link
canonico, ora del rilascio, stato LinkedIn — con due bottoni in linea: *Read
the article* (apre la pagina) e *Pause the queue* / *Resume*.

### Le tre variabili

Si mettono in `.dev.vars` in locale (`cp .dev.vars.example .dev.vars`) e fra le
variabili del progetto su Cloudflare. I segnaposto sono in
[`.dev.vars.example`](../.dev.vars.example).

| Variabile | Cosa è | Senza, succede |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | il token del bot, da BotFather | 503 `{"code":"not_configured","missing":[…"TELEGRAM_BOT_TOKEN"…]}` |
| `TELEGRAM_CHAT_ID` | la **allowlist**: l'unica chat a cui si scrive e da cui si risponde | 503 `not_configured` |
| `TELEGRAM_WEBHOOK_SECRET` | il segreto condiviso di chi chiama l'endpoint | 503 `not_configured` |

Con una variabile mancante la Function **non invia e non scrive**: nessun
messaggio, nessuna chiave nel KV, nessuna riga di log con dentro un valore. È
la regola che rende il canale sicuro: senza allowlist, una notifica che parte
parte verso chiunque. Nessun token compare nel repository e nessuno va scritto
qui.

### Come si chiama

```
POST https://mattiaciuni.com/api/telegram
Content-Type: application/json
X-Telegram-Secret: <TELEGRAM_WEBHOOK_SECRET>

{ "release": { "date": "2027-01-05", "slug": "why-im-building-anyone",
               "title": "…", "summary": "…", "category": "Thoughts",
               "path": "/thoughts/why-im-building-anyone/",
               "publishedAt": "2027-01-05T08:00:00.000Z", "lane": 1,
               "linkedin": "pending" } }
```

- `path` viene validato contro `^\/(thoughts|notes|feedback)\/<slug>\/$`: un link
  in un messaggio non può puntare fuori dal sito, e un percorso che non è un
  pezzo viene rifiutato (400) invece di essere inventato.
- L'intestazione accettata è `X-Telegram-Secret`, oppure
  `X-Telegram-Bot-Api-Secret-Token` (quella che Telegram manda da solo quando il
  webhook è registrato): un solo valore atteso, confrontato in tempo costante
  sugli hash. Senza segreto giusto: 403, e non parte niente.
- **Idempotenza.** La chiave è `tg:release:<data>:<slug>` in `supabase-kv` (lo
  stesso store del rate limit). Se la chiave c'è, la Function risponde 200
  `already_sent` e non chiama Telegram. Se il KV non è configurato, la Function
  **rifiuta** di inviare (503 `no_kv`): senza store non può promettere che il
  messaggio sia il primo.
- `GET /api/telegram` (con lo stesso segreto) dice se token, chat, segreto e
  store ci sono, senza mandare nulla.

### I comandi

Il webhook di Telegram arriva sullo stesso endpoint. Si risponde **solo** alla
chat allowlisted: da qualsiasi altra chat 200 e nessuna azione, così Telegram
non ritenta e chi scrive non ottiene informazioni.

| Comando | Risposta |
| --- | --- |
| `/today` | i pezzi di oggi secondo la fotografia della coda |
| `/queue` | le prime 10 voci della coda |
| `/stats` | quanti pezzi, quanti giorni, quanti per corsia |
| `/next` | la prossima uscita, con il suo link |
| `/pause` | la coda si ferma: le notifiche non partono e **la chiave non viene consumata** |
| `/resume` | la coda riparte dalla stessa uscita |
| `/status` | pausa sì/no, bot configurato, allowlist, store, ultima uscita, giorno a Roma |

I bottoni in linea mandano `callback_data` `pause` e `resume`, e passano dallo
stesso ramo dei comandi.

### Da dove viene la coda che i comandi leggono

Un Worker non ha un filesystem: la Function non legge i registri TypeScript.
Legge la chiave `tg:queue` dal KV, una fotografia JSON che
`scripts/telegram-dry-run.mjs` stampa (vedi §5). Se la fotografia non c'è, i
comandi lo dicono — `No queue snapshot in KV (tg:queue)` — invece di far
credere che la coda sia vuota. **Scriverla è un passo manuale che nessuno ha
ancora fatto**: è uno dei punti bloccati elencati in fondo.

`/pause` e `/resume` scrivono `tg:state`; l'ultima uscita notificata finisce in
`tg:last`. Sono tre chiavi, un KV solo, nessun servizio nuovo.

---

## 4 · LinkedIn: la regola

LinkedIn **non** è automatizzato, e in questo repository non c'è una riga di
codice che pubblichi là. La regola è editoriale, e l'unico posto dove finisce
in un automatismo è il campo `linkedin` del payload Telegram.

- **Massimo 2 post al giorno**, e uno solo per ogni articolo *forte*: gli altri
  escono e basta. Un post LinkedIn non è un annuncio automatico per ogni URL.
- Il post è **in inglese, autonomo**: si legge senza aprire il link e porta un
  valore che l'articolo non ha (un numero, una lezione, il contesto che nel
  pezzo sta in una nota). Non è il titolo più il link.
- Nel post c'è **un solo link**, e punta all'articolo **verificato dal vivo** —
  la pagina esiste, il titolo è quello, l'anteprima si vede — non a una bozza e
  non a un indirizzo previsto. Il link porta gli UTM che il sito già legge
  (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`,
  `utm_id`: vedi [`TRACKING-SPEC.md`](./TRACKING-SPEC.md) e
  `lib/attribution.ts`), così il traffico si attribuisce da sé.
- **Niente video, niente Reels, niente Instagram, niente TikTok, niente
  YouTube.** Non c'è codice per farlo, e non va aggiunto: quelle superfici
  chiedono una produzione che non esiste.
- Lo stato si dichiara nel campo `linkedin` del payload: `posted` (con
  `linkedinUrl`), `pending`, `skipped`. Un valore che non è in questa lista
  viene letto come `pending`, perché uno stato che non sappiamo leggere non
  deve diventare un'affermazione.

---

## 5 · La prova a vuoto

Senza credenziali l'unica cosa onesta che si può fare è una prova a vuoto — e
deve essere una prova vera, non una simulazione scritta a mano.

```bash
# gli orari: le quattro corsie, i due cambi d'ora del 2026, il tetto, e il
# confronto fra la copia TypeScript e la copia JavaScript della regola
node scripts/test-publication-schedule.mjs

# dovuto oggi? (con --at si fissa l'istante, con --since il marcatore)
node scripts/is-anything-due-today.mjs --at 2027-01-05T08:00:00Z --since 2027-01-05T00:00:00Z

# la notifica: il payload che partirebbe, e la Function chiamata per davvero
# con un fetch finto e un KV in memoria
node scripts/telegram-dry-run.mjs --at 2026-12-29T11:00:00Z --limit 2
```

`telegram-dry-run.mjs` importa `buildReleaseMessage` da
`functions/api/telegram.ts`: il messaggio stampato **è** quello che partirebbe,
perché è costruito dalla stessa funzione. Poi chiama davvero `onRequestPost` con
un `fetch` sostitutivo e un KV in memoria, e verifica che senza token la
Function rifiuti e non scriva, che una seconda chiamata della stessa uscita non
rinoti, che `/pause` fermi senza consumare la chiave, che `/resume` riapra, e
che un link che non è un pezzo venga rifiutato.

Cosa questa prova **non** dimostra: che il messaggio arrivi. Nessun token è
stato configurato e nessun messaggio è stato inviato. Lo dirà la prima uscita
con il bot acceso.

---

## 6 · Cosa resta bloccato

Detto senza giri: questa parte è codice provato a vuoto, non un canale in
funzione.

1. **Credenziali Telegram.** `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` e
   `TELEGRAM_WEBHOOK_SECRET` non esistono ancora da nessuna parte. Senza, la
   Function risponde 503 `not_configured` e non manda nulla. Servono tre valori
   veri, in `.dev.vars` per provare e fra le variabili del progetto Cloudflare
   per funzionare.
2. **Webhook.** Nessun `setWebhook` è stato chiamato: i comandi (`/today`,
   `/queue`, `/stats`, `/next`, `/pause`, `/resume`, `/status`) funzionano solo
   dopo che Telegram sa dove mandarli.
3. **La fotografia della coda (`tg:queue`).** Lo snapshot lo stampa il dry run
   ma nessuno lo scrive nel KV: fino a quel momento i comandi che leggono la
   coda rispondono che la fotografia manca.
4. **Chi chiama l'endpoint all'uscita.** Oggi nessuno lo fa. Il workflow spinge
   il commit e la build esporta: la notifica andrebbe chiamata dopo, quando la
   pagina esiste online — verificata, non prevista. Non è cablata in questa
   modifica.
5. **Il cron orario.** Il workflow gira una volta al giorno (vedi §2): le due
   cose vanno messe d'accordo prima che le ore significhino qualcosa.

Nell'ordine in cui conviene affrontarli: il cron (una riga, rende vero il
calendario), poi le tre variabili (rende possibile il canale), poi il webhook e
la fotografia (rende utili i comandi), infine la chiamata all'uscita.
