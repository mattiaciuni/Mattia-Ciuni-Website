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
