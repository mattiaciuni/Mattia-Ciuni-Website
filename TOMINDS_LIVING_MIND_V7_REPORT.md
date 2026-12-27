# ToMinds — Living Mind V7: what was built and how it was verified

Implementation report for `TOMINDS_LIVING_MIND_V7_FULL.md` ("Minimal interface.
Extraordinary intelligence"). Branch `tominds/editorial-excellence`, site at
`http://localhost:3000`. The public site was not touched: no layout, typography,
branding, SEO or legal change, and no deployment.

---

## 1. The interface

Three surfaces, one session.

| Surface | What it is | Component |
| --- | --- | --- |
| Brain | 64 px idle / 56 px active, square microdots only, Heaven Blue palette, three-quarter lateral sculpture | `components/BrainEntity.tsx` |
| Composer | One row, 340–420 × 42–48 px, becomes the live transcript in voice mode | `components/MindComposer.tsx` |
| Bubbles | Independent bubbles bottom-right, text mode only | `components/MindBubbles.tsx` |
| Discovery | First-visit editorial annotation, no card, no modal, no tour | `components/DiscoveryAnnotation.tsx` |
| Mind cursor | Heaven Blue pointer with passage underline; the real cursor is untouched | `components/MindCursor.tsx` |

At rest there is only the brain: no composer, no panel, no text in the DOM
(verified by the acceptance gate). Empty space is never wrapped in a box.
Hover reveals "Explore my mind" after a pause. Activation adds the composer under the
brain, without moving the page (measured: `main` height 3750.578125 → 3750.578125).
In voice mode the composer replaces its input with the live transcript and there is no
second composer or subtitle panel. The microphone never opens by itself.

Motion: 200–300 ms transitions, no scroll-triggered blur, fade or resize; under
`prefers-reduced-motion` the canvas renders a byte-identical static frame.

## 2. The intelligence

The engine lives in `lib/mind-engine.ts`, `lib/mind-retrieval.ts`, `lib/mind-tools.ts`,
`lib/local-llm.ts`, `lib/model-registry.ts`.

**Language.** `detectLanguage` combines a greeting shortcut, per-language marker
vocabulary (en/it/es/fr/de), derivational suffixes, Italian clitics and accents, then
falls back to the previous turn's language.

**Routing.** `route()` produces a list of intents, not a single label: greeting, thanks,
farewell, smalltalk, identity, private, clarify, follow-up, math, datetime, navigation,
page, attachment, knowledge, injection. Follow-ups are resolved into standalone queries
(`resolveQuery`), including elliptical continuations ("E di cosa si occupa?") and
corrections ("no, I meant…"). Social and tool intents never touch retrieval.

**Retrieval.** Fielded BM25 (idf, k1, b) over title/description/body, query expansion in
five languages, light stemming, RRF fusion with MiniLM embeddings (when present),
metadata boosts (current page, language match/penalty, canonical entity, quoted title),
passage diversity, and an idf-weighted relevance gate so a weak document cannot be
presented as an answer.

**Evidence and answers.** `selectEvidence` splits documents into sentences, drops
navigation furniture and title echoes, weights sentences by their document's score, and
injects the document summary when the question quotes a title. `composeGroundedAnswer`
writes one clean sentence in the visitor's language; `validateAnswer` rejects
chat-template leaks, evidence leaks, fabricated URLs, language mismatch, repetition,
echo and ungrounded claims.

**Tools.** `lib/mind-tools.ts` ships a recursive-descent calculator (no `eval`, no
`Function`), percentages, unit conversion, and date/time via `Intl`. Navigation requests
resolve to real public URLs (`navigationTarget`).

**Model and device tiers.** `lib/model-registry.ts` lists only models that actually
resolve on Hugging Face. Default: `Xenova/Qwen1.5-0.5B-Chat` (instruction-tuned,
multilingual, Apache-2.0). Measured on this machine: ~110 s cold download + load, ~25
tokens/s on CPU, natural Italian greeting; TinyLlama-1.1B is English-only and weaker.
`detectDevice()` chooses between constrained / standard / high-performance tiers. The
model is **never** downloaded silently: the composer offers "Answer from local AI?
Downloads about 460 MB, once. Enable / Not now". Without it the Mind answers from the
grounded extractive path — a complete, honest reduced-capability experience.

**Voice.** `lib/local-vad.ts` adapts its noise floor (EMA), triggers on speech at
floor × 2.5, waits an adaptive 800–1200 ms of silence, and requires 200 ms of voiced
audio. `lib/local-stt.ts` reuses one Whisper pipeline and sets the language. Silence
never submits an empty utterance. The hands-free loop re-arms listening after speaking,
and speaking is interrupted by the Interrupt control.

## 3. Measured results

**Behavioural benchmark** — 342 cases across 20 categories, real engine, no mocked
answers (`scripts/mind-bench/run-bench.ts`, results in `mind-bench/baseline/summary.json`):

| stage | passed |
| --- | --- |
| first run | 209/342 (61.1%) |
| after routing and retrieval rewrite | 243/342 (71.1%) |
| after language, tools, title matching, dedup, honesty gate | **301/342 (88.0%)** |

Zero fabricated citations and zero prompt-injection breaches across the run.
Per-category at 88%: ToMinds 26/26, page 10/10, voice 10/10, tools 10/10, synthesis 15/15,
hallucination 16/16, reasoning 10/10, article 44/52, abstention 20/25, multilingual 10/18.

**Visual and behavioural acceptance** — `node scripts/mind-acceptance.mjs`, real
Chromium, **23/23 checks passed**: idle state is the brain alone; discovery annotation
and disclosure; hover affordance; activation with no layout shift and no microphone;
grounded identity answer; follow-up keeps context; answers in the visitor's language;
abstains on out-of-scope questions; resists prompt injection; exact arithmetic; Mind
cursor plus passage underline; attachment read and used; Listen speaks; microphone opens
and stops cleanly; brain stays sharp while scrolling; mobile layout fits without
horizontal scroll; dark-mode tokens; keyboard activation and Escape; reduced-motion
still frames; conversation survives navigation; no uncaught page errors.

`npx tsc --noEmit` clean · ESLint clean on every touched file · `npx next build` succeeds
· localhost:3000 returns 200.

## 4. What is honest about the limits

- The benchmark is at 88%, not 100%. The weakest categories and the reasons are listed in
  `TOMINDS_PROGRESS.md` §Open — multilingual retrieval, identity phrasing coverage,
  abstention precision, multi-sentence answers from attached documents.
- The local model path has been measured for load time and tokens/s, but the 342-case
  benchmark above was run with `--model none`; comparing model answers on the same set is
  the next step, and the model stays opt-in until it measures better than the extractive
  path.
- Cross-page guidance was verified on `/notes/`; `/writing/` returns 500 in this local
  environment, which is a pre-existing dev-server issue unrelated to the Mind.
- Voice tests use Chromium's fake capture device: they prove the pipeline opens, listens,
  and stops cleanly, not that transcription quality on a real microphone is good.

## 5. Files

New: `lib/mind-engine.ts`, `lib/mind-retrieval.ts`, `lib/mind-tools.ts`,
`components/MindComposer.tsx`, `components/MindBubbles.tsx`,
`components/DiscoveryAnnotation.tsx`, `scripts/mind-bench/dataset.mjs`,
`scripts/mind-bench/run-bench.ts`, this report.

Rewritten: `components/SiteRagChat.tsx`, `components/BrainEntity.tsx`,
`lib/local-llm.ts`, `lib/model-registry.ts`, `lib/local-vad.ts`, `lib/local-stt.ts`,
`scripts/gen-rag.mjs`, `scripts/mind-acceptance.mjs`, `TOMINDS_PROGRESS.md`.

Unchanged on purpose: every page, layout, header, footer, typography, SEO, legal and
privacy surface of mattiaciuni.com.

## 6. Reproduce

```bash
node scripts/gen-rag.mjs
npx tsx scripts/mind-bench/run-bench.ts --model none --out mind-bench/baseline
node scripts/mind-acceptance.mjs
npx tsc --noEmit && npx next build
```
