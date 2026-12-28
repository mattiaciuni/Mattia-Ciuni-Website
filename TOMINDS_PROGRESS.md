# ToMinds — Living Mind progress log

Resumable record of the V7 work (`TOMINDS_LIVING_MIND_V7_FULL.md`). Each milestone lists
what changed, the evidence it works, and what is still open, so a later session can
continue without re-auditing.

## Baseline (before V7)

- Branch `tominds/editorial-excellence`, commit `c98f659` (brain-only interface + acceptance gate).
- Intelligence engine: BM25 + MiniLM embeddings + `extractiveAnswer()` returning
  `From "title": excerpt Read more: /url`, and a TinyLlama prompt without a chat template.
- Two of the three models in `lib/model-registry.ts` did not exist on Hugging Face
  (`Xenova/Qwen2.5-0.5B-Instruct`, `Xenova/SmolLM2-360M-Instruct` → 401).

## Milestone A — intelligence engine (done)

Root causes found by inspection and by the benchmark, all fixed in code:

1. **Greeting regression** — retrieval ran for every utterance. Fixed by intent routing
   (`route()` in `lib/mind-engine.ts`), greeting-language shortcut, deterministic social answers.
2. **Language** — answers ignored the visitor's language; the index carried untranslated
   English duplicates under localized prefixes. Fixed in `scripts/gen-rag.mjs` (`language`,
   `id`, `headings`, `date`, service-page filter, duplicate filter, `/en/x` vs `/x`
   canonicalisation) and in retrieval (language boost + penalty), plus a rewritten
   `detectLanguage` (marker words, suffixes, clitics, accents).
3. **Model selection** — the registered alternatives were 401s. `Xenova/Qwen1.5-0.5B-Chat`
   downloads and is instruct-tuned (measured: ~110 s cold download + load, ~25 tok/s CPU,
   natural Italian greeting); TinyLlama is English-only. Selected as default.
4. **Retrieval** — BM25 without idf/length normalisation → fielded BM25 + RRF fusion with
   embeddings + metadata boosts (current page, language, canonical entity, quoted title)
   + passage diversity + idf-weighted relevance gate (`lib/mind-retrieval.ts`).
5. **Evidence** — sentence-level selection weighted by document score, document summary
   injection for quoted titles, one-sentence composition (`composeGroundedAnswer`).
6. **Tools** — deterministic calculator/units/date without `eval` (`lib/mind-tools.ts`);
   thousands separators fixed; navigation answered deterministically (`navigationTarget`).
7. **Validation** — `validateAnswer` rejects chat-template leaks, evidence leaks,
   fabricated URLs, language mismatch, repetition, echo, ungrounded claims.

Benchmark (real engine, `--model none`, 342 cases, no mocked output):

| run | score |
| --- | --- |
| baseline 1 | 209/342 (61.1%) |
| after routing + retrieval | 243/342 (71.1%) |
| after language, tools, title match, dedup | **301/342 (88.0%)** |

Per-category at 88%: tominds 26/26, page 10/10, voice 10/10, tools 10/10, hallucination 16/16,
injection 9/10, synthesis 15/15, reasoning 10/10, article 44/52, abstention 20/25,
multilingual 10/18 (open), identity 6/10 (open), attachment 12/16 (open).

## Milestone B — voice (done, wiring level)

- `lib/local-vad.ts`: adaptive noise floor, onset at floor × 2.5, adaptive silence window
  (800 → 1200 ms), 200 ms minimum voiced duration, AudioWorklet with AnalyserNode fallback,
  `onEndpoint` / `getLevel` / `getNoiseFloor`.
- `lib/local-stt.ts`: `setSTTLanguage`, `transcribeAudioDetailed`, progress callback,
  cached pipeline reuse, whisper-tiny multilingual.
- `components/SiteRagChat.tsx`: one microphone path (record → VAD endpoint → transcribe →
  ask → speak), hands-free call loop, barge-in stop, silence never submits audio.

## Milestone C — surface (done)

- Brain: `components/BrainEntity.tsx` three-quarter lateral brain, square microdots only,
  Heaven Blue palette, gyri/sulci fields, scroll input hook, reduced-motion static frame.
- `components/MindComposer.tsx`: one row, 340–420 × 42–48 px, live voice transcript,
  attachments chips, single quiet status line, explicit "Answer from local AI?" offer
  (no silent download).
- `components/MindBubbles.tsx`: independent bubbles bottom-right, no panel, no header,
  no blur, source links, Copy / Listen / Regenerate / Stop / dismiss.
- `components/DiscoveryAnnotation.tsx`: first-visit editorial annotation, disclosure behind
  "What is this?", dismissible, localStorage-persisted, never a modal.
- `lib/local-llm.ts`: lazy consent-gated Transformers.js runtime, ChatML prompt, streaming
  tokens, abort, unload. `lib/model-registry.ts`: real models, device tiers.

## Milestone D — guided navigation (done)

`lib/guided-navigation.ts` excludes the Mind's own surfaces (`[data-mind-root]`,
`[data-mind-bubbles]`) so a passage is always underlined on the page, never inside a bubble.

## Milestone E — acceptance (done)

`node scripts/mind-acceptance.mjs` → **23/23 checks passed**, real Chromium, screenshots in
`.mind-acceptance/` (git-ignored): idle brain only, discovery, hover, no layout shift,
microphone off on activation, grounded identity, follow-up context, visitor language,
abstention, injection resistance, exact arithmetic, guided cursor + underline, attachment
grounding, speech synthesis, voice capture + clean stop, scroll sharpness, mobile fit,
dark mode, keyboard open/Escape, reduced-motion still frames, cross-page persistence,
no uncaught errors.

`npx tsc --noEmit` clean · ESLint clean on the touched files · `npx next build` succeeds ·
localhost:3000 serving 200.

## Open (next session)

1. Multilingual retrieval (es/fr/de answers) — 10/18; needs localized evidence selection.
2. Identity phrasing coverage (`Sei un'IA?`, `Are you the real Mattia?`) — regex still misses.
3. Abstention precision on clearly out-of-scope questions (weather, stock price).
4. Benchmark the local model on the same 342 cases (`--model Xenova/Qwen1.5-0.5B-Chat`)
   and compare answer quality against the extractive path; only enable by default where it wins.
5. Attachment answers longer than one sentence; multi-chunk document synthesis.

## Isolated SEO / GEO / AEO / entity pass (28 December 2026)

Work done on the isolated `optimization/zero-ai-slop` branch (not merged into this Freepi line; keep both sections when merging):

- Current identity confirmed as Mattia Ciuni, Founder & CEO of ToMinds (Intelligence Network; Human Intelligence Economy; Human Knowledge Networks).
- Added localized Accessibility and AI Transparency sections (en/it/fr/es/de) so hreflang is reciprocal; linked both from the localized footer.
- Added root and localized Accessibility / AI Transparency URLs to `sitemap-home.xml` with `lastmod` 2026-12-28.
- Updated `llms.txt` with entity relationships, citation guidance, trust-page links and sitemap URL.
- Documented analytics audit, historical SEOptimer baseline (old deployed site), protected header/route gaps and post-deploy validation in `docs/audits/SEO_GEO_AEO_ENTITY_AUDIT.md`.
- No Living Mind, root layout, shared runtime config, model or benchmark files were modified.

## Editorial Audio Excellence (28 December 2026, optimization/zero-ai-slop)

- Added local Piper neural TTS pipeline (`scripts/gen-audio.mts`, `scripts/piper_synth.py`): 29/29 published articles generated to MP3 64 kbps mono with content-hash incrementality, exact sentence-level timestamps, real 72-bucket RMS waveform, AI disclosure, and a publish quality gate in `prebuild` (`npx tsx scripts/gen-audio.mts --check`). Archive: 2,020 sentences, ≈3.10 h, 85.2 MB. Voice: `en_US-joe-medium`, CC0 dataset (rejected `en_US-ryan-medium`, CC BY-NC-SA 4.0).
- Manifest/audio committed in `content/audio/manifest.json` + `public/audio/`; `/audio/*` immutable cache + Accept-Ranges in `_headers`; skipped 22 MB monolithic bundle and native browser TTS as primary after benchmark (Piper build-time RTF 0.16; MP3 64k 64.5 kbps; Opus/AAC evaluated).
- Added single shared audio engine (`lib/audio-store.ts`, one `HTMLAudioElement`, `preload=none`, no autoplay), inline "Listen to this article" player with square Heaven Blue microdot waveform from real RMS, read-along sentence highlighting + paragraph selection "Play from here", optional auto-scroll, persistent bottom dock (queue edit, archive filters by category/topic/language, latest/all, saved, history/resume, sleep timer, speed 0.75–2×, ±15 s, prev/next, estimated remaining, explicit offline Cache API download + storage management), Media Session, localized UI in 5 languages, and audio focus with Personal Mind SpeechSynthesis without editing protected Living Mind code.
- SEO/podcast: AudioObject JSON-LD on article BlogPosting, RSS alternate link, RSS 2.0 + iTunes feeds `/podcast.xml`, `/podcast/{en,it,fr,es,de}.xml` with stable GUIDs, durations, enclosures, Heaven Blue dot artwork, AI disclosure; not submitted anywhere externally.
- Verified: tsc clean; audio gate PASS 29/29; `scripts/test-audio.mjs` 276/276 against localhost:3001 (including HTTP 206 range); headless Playwright UI 16/16, zero console/page errors. Docs: `docs/audits/EDITORIAL_AUDIO.md`. Dev server kept running on port 3001; not deployed or merged.
