# ToMinds — Living Mind

Design and interaction contract for the site's intelligence layer. This file is the
source of truth for how the Living Mind looks, moves, and behaves. Everything here is
implemented in `components/SiteRagChat.tsx`, `components/BrainEntity.tsx`,
`components/MindCursor.tsx` and `lib/guided-navigation.ts`.

## 1. Principle: no box, just intelligence

There is no chatbot panel, no permanent composer, no floating toolbar, no badge, no
bubble. At rest the interface is **one thing**: a small brain of square microdots
floating at the top center of the viewport, on a fully transparent background.

Everything else — the composer, suggestions, attachments, the conversation, sources,
privacy controls — is disclosed only after the visitor intentionally activates the
brain, and every part of it collapses again.

## 2. The brain

- **Geometry**: a deterministic 3D lattice clipped to an implicit brain volume
  (two hemispheres with a longitudinal fissure, temporal lobes, a cerebellum and a
  brainstem). A folding field displaces each dot so the surface reads as gyri with
  darker sulci between them.
- **Material**: square dots only. No lines, no spheres, no meshes, no solid surfaces,
  no glow, no neon.
- **Palette** (Heaven Blue, light to deep):
  `#E6F5FF` · `#8FCDF4` · `#69B8ED` · `#398ED5` · `#0877D8`.
  Colour is chosen per dot from directional lighting, depth and live audio level.
- **Scale**: 60–64 px at rest, 48 px while the interface is open.
- **Rendering**: one `<canvas>`, 2D context, `fillRect` squares, depth bucketing for
  painter order. It runs at ~30 fps at rest and up to 60 fps when active, pauses when
  off-screen or when the tab is hidden, and draws a single still frame when
  `prefers-reduced-motion: reduce` is set.
- **Lighting**: one fixed directional light (upper left, slightly forward). No
  external light source, no bloom, no shadow.

## 3. The twelve states

| State | What the visitor sees |
| --- | --- |
| **Idle** | The brain alone, 60 px, breathing slowly. No text, no container. |
| **Hover** | The brain scales to 1.06 and a single line — *Ask Mattia anything* — fades in under it. |
| **Activation** | One click opens the composer. The microphone is **never** started automatically. |
| **Chat** | The conversation expands downward from the brain, capped at `min(46vh, 380px)`, with answers, citations, copy and speak controls. |
| **Listening** | The brain pulses with the real input level; a *Listening…* row offers **Stop**. |
| **Thinking** | A density wave travels through the cloud; a *Thinking…* row offers **Stop** (it aborts retrieval). |
| **Speaking** | The cloud pulses with the synthesized voice; **Interrupt** stops it, and speaking over it (VAD) barges in. |
| **Guided navigation** | The Mind leaves the brain: an independent Heaven Blue cursor points at the supporting passage, which is underlined dot by dot. The visitor's real pointer is untouched. |
| **Attachments** | Files are read locally, shown as a name plus *Reading… / ready* and a size, and temporarily thin the cloud while they are processed. |
| **Mobile** | The same brain, 60 px, inside a `calc(100vw - 1.5rem)` column with safe-area padding. |
| **Dark mode** | The same palette; the interface follows the site's `--tc-*` tokens so text and panels adapt. |
| **Scrolling** | The brain stays fixed, full opacity and sharp: no blur, no fade, no resize, no hide. |

## 4. Motion rules

- Every transition is deliberate: 200–300 ms, `ease-out` or linear, never springy.
- No scroll-triggered blur, no velocity-driven opacity, no automatic hide / reveal /
  resize. Scrolling never changes the interface.
- The interface is a fixed overlay: opening and closing it never changes document
  height, so there is no layout shift.
- `prefers-reduced-motion: reduce` freezes the rotation, the breathing and the
  travelling wave; the brain is still drawn, just still.

## 5. Behaviour and intelligence (unchanged engine)

Everything runs on the visitor's device:

- **Retrieval**: hybrid local retrieval over the knowledge index, with extractive
  answers when no model is needed.
- **Local LLM**: optional, downloaded into the browser only after explicit consent,
  removable from the privacy panel.
- **Voice**: local speech recognition, local speech synthesis, and energy-based voice
  activity detection for barge-in.
- **Attachments**: parsed in the browser and discarded with the message.
- **Memory**: conversations live in local storage; the visitor can clear or export
  them at any time.
- **Page context**: the brain knows which page it is on and answers about it.
- **Offline**: once cached, the interface works with no network.
- **Privacy**: no audio, file or conversation leaves the device. The privacy panel
  links to `/privacy/` and `/ai-transparency/`.
- **Accessibility**: the brain is a real `<button>` with an `aria-label` and
  `aria-expanded`, reachable by keyboard; `Enter` opens it, `Escape` closes it; focus
  is visible; the Mind cursor and the underline overlay are `aria-hidden`.

## 6. Guided navigation contract

- The Mind only navigates to same-origin paths present in the local knowledge index.
- It refuses `/admin`, `/api`, `/nda`, `/link`, `javascript:` and `data:` targets.
- The passage it underlines must actually exist in the document; a passage that
  cannot be found on the page is not faked. Matching falls back from the full passage
  to shorter segments, and never targets navigation furniture.
- Guided navigation is temporary: **Done** dismisses the cursor and the underline.

The app keeps this guidance visible and underlines it, while the visitor's own cursor remains unchanged.

## 7. Verification

`node scripts/mind-acceptance.mjs` is the visual acceptance gate. It drives a real
Chromium at 1440×900 and 390×844 against `http://localhost:3000` and checks the twelve
states plus keyboard, reduced motion, layout stability, dark mode, scrolling and
cross-page persistence. Screenshots and an interaction recording are written to
`.mind-acceptance/` (ignored by git).

## 8. Known limitations

- The small dot lattice is tuned for a 60 px canvas; at ≥ 3× device pixel ratio the
  gyri read as texture rather than as individual dots.
- Passage matching is exact-text based, so a knowledge entry whose wording differs
  from the rendered page will guide to the page but underline nothing.
- Voice barge-in depends on the browser's speech synthesis; where speech events are
  unavailable the *Speaking* state ends immediately.
- The Mind is rendered with Canvas 2D rather than the shared WebGPU point-cloud
  renderer, because it must work without WebGPU and stay under a few kilobytes.
