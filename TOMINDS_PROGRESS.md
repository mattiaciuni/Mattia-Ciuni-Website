# ToMinds — Living Mind progress log (V8)

Resumable record. V8 supersedes V7 where they conflict: voice is the product, text is
optional. Each milestone lists what changed, the evidence, and what is still open.

## Status board

| Gate | Status | Evidence |
| --- | --- | --- |
| Voice-first surface (brain → call, text on demand) | PASS | `scripts/mind-acceptance.mjs` 24/24 |
| Local neural TTS (masculine, English) | PASS | Kokoro-82M q8 loaded in Chromium (network trace to HF), `lib/local-tts.ts` |
| Realistic Italian neural voice / authorised Mattia clone | BLOCKED | bundled phonemizer ships English espeak data only; no authorised recordings supplied |
| Fast local STT (Whisper-tiny multilingual) + adaptive VAD | PASS (pipeline) / PARTIAL (accuracy) | VAD + recorder wired; fake-device tests pass; WER on real fixtures not yet measured |
| Continuous turn-taking + interruption | PARTIAL | interruptible loop with endpoint detection and Stop/Interrupt; not proven full duplex |
| Anatomical Heaven Blue microdot brain | PARTIAL | three-quarter lateral volume, gyri/sulci grooves, cerebellum + stem; verified at 4x, needs founder review at 56–72 px |
| Compact discovery tooltip | PASS | 228×101 px rounded card below the brain, disclosure + dismiss |
| Optional text chat, no visible scrollbar | PASS | `overflow-y:auto` + `scrollbar-width:none` + `::-webkit-scrollbar{display:none}` |
| Custom model `MattiaCiuni-Mind-1` | BLOCKED | no GPU/paid compute and no authorised dataset in this environment; base model stays `Xenova/Qwen1.5-0.5B-Chat` |
| 500-case generative benchmark | PARTIAL | 342-case extractive/intent benchmark at 88.0% (`mind-bench/baseline/summary.json`); generative model run is opt-in and not yet at 500 cases |
| Zero-friction journeys | PASS | `ZERO_FRICTION.md` |
| Build, lint, typecheck | PASS | `npx tsc --noEmit`, ESLint clean on touched files, `npx next build` |

## Milestone V8-A — voice-first product surface

- `components/MindVoiceBar.tsx` (new): the active surface under the brain. Live human
  transcript, spoken sentence in Heaven Blue, quiet status, one action to type, one to end.
- `components/MindTooltip.tsx` (new): compact opaque rounded tooltip below the brain
  (228 px), AI disclosure behind "What is this?", dismiss remembered locally.
- `components/SiteRagChat.tsx`: activation starts a call; text mode only on request;
  bubbles hidden in voice mode; speech routed through the local TTS module; TTS download
  is an explicit 90 MB consent, never silent.
- `components/MindBubbles.tsx`: scrolls with no visible scrollbar, autoscrolls only when
  the visitor is already at the newest message.
- `lib/local-tts.ts` (new): Kokoro-82M q8 (voice `am_michael`) through an abortable
  WebAudio queue, sentence-sized chunks, labelled system-voice fallback when no neural
  voice exists for the language.

Measured in this environment (Node, CPU): Kokoro q8 synthesis RTF ≈ 1.0 for a 3.7 s
English line; model loads in Chromium in ≈ 6 s on a warm CDN (≈ 90 MB, cached by the browser).

## Milestone V8-B — brain

`components/BrainEntity.tsx`: 3D implicit volume (two hemispheres, frontal/parietal/
occipital/temporal lobes, cerebellum with folia, brainstem), longitudinal, Sylvian,
transverse and central fissures, gyri fold field driving displacement and groove
darkening, directional light, deterministic, reduced-motion static frame. Dot size and
lattice spacing tuned so individual square microdots stay legible at 56–72 px.

## Milestone V8-C — intelligence and tools

Carried over and used by both modes: multi-intent routing, language detection (en/it/
es/fr/de), follow-up resolution, deterministic tools (calculation, units, date),
navigation targets, evidence-weighted retrieval, answer validation, attachment grounding,
guided navigation with passage highlight outside the Mind's own surfaces.

Benchmark: 301/342 (88.0%) with zero fabricated citations and zero injection breaches.

## Open for the next session / blockers

1. **Italian neural voice**: bundle an Italian Piper voice (espeak-ng data) or an
   authorised Mattia recording set. Requirements: clean 24 kHz mono, several minutes per
   language, explicit distribution permission for downloadable weights.
2. **Custom model**: needs authorised dataset (`data/source-registry.json`), a training
   run (LoRA on a licensed base), quantised browser artifact and a model card. Blocked by
   compute and authorisation, not by code.
3. **STT accuracy + latency**: measure WER on real Italian/English fixtures and record
   cold/warm latency; consider a smaller streaming alternative.
4. **500-case generative benchmark**: extend the harness to record model outputs, latency
   and failures on a held-out split.
5. **Full duplex**: echo-aware VAD while speaking is still an interruptible loop.

## V8.1 — micro-tooltip, unclipped brain, automatic provisioning

Delivered and verified in a real Chromium session at `localhost:3000`:

| Gate | Status | Evidence |
|---|---|---|
| Micro-tooltip: exactly two lines (`Explore my mind` / `Talk to Mattia Ciuni's Mind.`) | PASS | 152×44 px, y=84, one `<button>`, no shadow/shape/controls |
| Pixel typeface | PASS | Pixelify Sans (next/font, self-hosted, latin, `display: swap`, preload off) |
| Monochrome, compact | PASS | light `#0b0b0c`/`#6b7280` on `#fff`; dark `#f5f5f5`/`#a1a1aa` on `#0b0b0c` |
| AI transparency kept | PASS | accessible name of the tooltip carries "…is AI, not Mattia himself" |
| No brain clipping on hover / scroll | PASS | canvas overscan 1.45× (93 px buffer for a 64 px brain), 0 opaque pixels on any buffer border at 5 pointer positions, opaque bbox 66×53 px (not shrunk) |
| No widget scale on hover | PASS | transform stays `scale(1)`; the response is internal tilt + dot movement |
| No layout shift | PASS | `main` 0 : 3750.578 on hover, on tooltip, on activation |
| Manual model/voice/runtime configuration removed | PASS | 0 visible 'Download voice' / 'Use system voice' / 'Enable' / 'Download model' controls in any state |
| Automatic provisioning | PASS | `Preparing Mind…` at ~0.95 s, ready at 15.4 s cold (7 HF requests), then tooltip replaces the status |
| Persistent browser cache | PASS | warm reload 3.5 s (4.1× faster), 0 HF requests; second tab 3.9 s, 0 HF requests |
| `navigator.storage.persist()` | PASS | requested exactly once per load and per tab |
| Microphone privacy | PASS | `getUserMedia` and permission queries before a deliberate click = 0 |
| Metered / data-saver | PASS | with `saveData: true` the voice model is never fetched (0 HF requests), system voice used |
| Storage headroom guard | PASS | generative model download requires ≥ 900 MB free estimate |
| Voice-first contract | PASS | no `#mind-input` on activation, text only via "Type instead", back to voice in one action, no visible scrollbar |
| Keyboard / AX | PASS | tooltip is tab-reachable, `Enter` opens, `Escape` ends, visible focus ring, AX names verified |
| Reduced motion | PASS | static brain frame, tooltip animated `none` |
| Mobile 390×844 / zoom 200% | PASS | tooltip fully on screen, `scrollWidth == innerWidth` |
| Fast path with blocked CDNs | PASS | grounded answers from the local index in 2.2 s; voice falls back to the system voice, labelled as such |
| Acceptance suite | PASS | `node scripts/mind-acceptance.mjs` → 27/27 |

Honest limits after V8.1:
- A full offline reload needs a service worker; the site has none, so only the assets cached by the browser survive (voice and retrieval work, page reload does not).
- The idle label shows `Preparing Mind…` without a percentage; the real loader ratio exists in state and is shown only in the voice bar.
- Italian neural voice, a Mattia Ciuni voice clone and `MattiaCiuni-Mind-1` remain blocked on data/authorisation, unchanged.

## V8.2 — final experience & functional correction (mandate E)

All numbers below are measured in real Chromium against `localhost:3000`.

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

---

### Fixed root causes

| Defect | Root cause | Fix | Verification |
|---|---|---|---|
| Speech recognition never produced text | `@xenova/transformers` v2 pipeline rejects a `Blob` input; no audio decode step; a second ONNX runtime was loaded for STT | STT runs on the single `@huggingface/transformers` v3 runtime already pulled by Kokoro, `onnx-community/whisper-tiny` (multilingual), recordings decoded to 16 kHz mono Float32 via `decodeAudioForSTT` | Real microphone audio (synthetic speech fixtures through Chromium's fake capture device) → EN: *“Please transcribe this English sentence about the weather in London tomorrow.”*, IT: *“Per favore trascrivita di questa frasia italiana, sono medio di Roma di Mani.”* — 8.2 s audio, transcription fires and the live transcript appears in the surface |
| Italian speech decoded as English | Whisper-tiny language ID mislabels short clips; STT language was hard-coded `"en"` | Decoder language comes from the site locale (`document.documentElement.lang`), re-read on every turn | `/it`: Italian transcript produced; `/`: English transcript produced |
| Voice pipeline leaked into text mode | Switching to typing left the recorder/transcription running, which then posted a stale answer and spoke it | Turn token (`turnRef`): leaving a turn stops the recorder and invalidates its `onstop` | Type-instead stays silent; verified in the acceptance flow |
| Footer language selector off-screen (regression from `5c0298e`) | Native Popover API puts the panel in the top layer (viewport containing block) while the class still positioned it relative to the trigger | Viewport-anchored `fixed` positioning computed from the trigger rect on `beforetoggle`/`toggle` and re-anchored on scroll/resize | 1440×900 and 390×844: panel on screen, `position: fixed`, 5 links, hit-test inside panel, `scrollWidth == innerWidth` |
| Discovery never appeared on first visit | `discovery` was initialised from `localStorage` during hydration | Initialise `false`, read storage in a mount effect | Tooltip appears after the real ready state |
| Stuck `Preparing Mind… 0%` | Background generator download reported `0` on failure and never cleared | Only real progress (>0) is shown; `ready` and error paths clear the status | Surface footer shows no stalled percentage |
| Duplicate controls in the surface footer | Old voice bar plus status links | One unified surface; footer is a single quiet line | `MindVoiceBar` deleted, `MindComposer` is the only surface |

### Unified interaction surface (one element for voice and text)

- Voice and text render in the same component, same shell: measured form box `x=510 y=76 420×44` before and after switching modality — identical.
- Voice mode: live transcript / status as the input area, `Type` and `End` on the right.
- Text mode: the same shell holds the textarea, attach, mic and call.
- Conversation history, context, attachments and the loaded model survive every switch; switching to text cancels the voice turn instead of racing it.

### Discovery affordance

- Single-line micro-tooltip `Explore my mind`, Pixelify Sans, 115×28 px at y=84, no shadow, `aria-label` carries the AI disclosure.
- Permanent discovery label beneath the brain takes over as soon as the tooltip is dismissed or the Mind is closed; pixel letter-assembly reveal, static under reduced motion.

### Brain motion (scroll-driven)

- Scroll input is smoothed (velocity, acceleration, damping) and drives rotation/perspective/dot displacement inside the canvas only; the container is never translated or scaled, so there is no layout shift and no clipping.
- Measured: rest frame ≠ fast-scroll frame ≠ settled frame (real pixel differences), canvas buffer 93 px for a 64 px brain, resting pose returns after settling.

### Honest limits after V8.2

- Whisper-tiny q8 is fast and multilingual but not word-perfect on long sentences (see the Italian fixture above); there is no streaming partial transcript because the model decodes a complete utterance.
- `Listen` speaks with the neural `am_michael` voice in English (proven audible: 24 kHz buffer, peak 0.54, analyser peak 0.60). Italian neural voice, a Mattia Ciuni voice clone and `MattiaCiuni-Mind-1` still need authorised recordings/compute.
- Offline reload still needs a service worker; cached assets survive, the page reload does not.
- True full-duplex (listening while speaking with echo cancellation) remains an interruptible loop.
