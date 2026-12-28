# ToMinds — Living Mind V8 FINAL
## Voice-first product, personal intelligence, zero friction

**Execution mandate for Freepi / coding agents — implement, test, commit and push.**

This is the single authoritative Living Mind specification. It supersedes conflicting instructions in V7, prior composer references, earlier visual corrections and older progress plans. Read the entire document before editing. The goal is to finish the current product iteration, not create another endless roadmap. The founder will send eight separate mandates afterward; do not begin unrelated tasks in anticipation.

Repository: https://github.com/mattiaciuni/Mattia-Ciuni-Website
Branch: `tominds/editorial-excellence`
Local preview: `http://localhost:3000`
Brand: **ToMinds** (one word). Mattia Ciuni — **Founder & CEO of ToMinds**.

## 1. Product decision — VOICE FIRST, not a chatbot

Living Mind is a working preview of ToMinds on Mattia Ciuni's personal website. It gives visitors conversational access to his authorized public knowledge and perspectives, with a transparent AI identity.

Voice is the default experience. Text is an optional mode, revealed only when requested. A visitor should be able to understand the object, activate it, speak, receive a natural spoken answer and continue talking without navigating another screen or repeatedly clicking buttons.

Priority order:
1. Natural voice, fast local STT, fast realistic neural TTS, automatic turn-taking and interruption.
2. Personal intelligence: a genuinely customized lightweight Mattia model, grounded responses, conversation reliability and useful actions.
3. Signature anatomical brain, compact discovery and intentional motion.
4. Optional text chat, accessible attachments, guided navigation and shared history.
5. Zero-friction integration, cross-device/privacy/performance acceptance and delivery.

Voice and intelligence work may run in parallel. Do not treat voice as an optional final enhancement. Do not polish text UI for days while the core voice experience remains robotic or unusable. Conversely, do not produce fast spoken nonsense: factual quality is a release gate for every mode.

Skydive is a reference for voice-first interaction and optional text. Delphi is a reference for compact progressive composers. Apple and OpenAI are quality references, not visual templates. Build original ToMinds interfaces; do not duplicate another product's proprietary UI or assets.

Maintain the website's existing minimalist typography, layout, pages, language variants, article content, dot identity, SEO, agent discoverability and all unrelated functionality. Do not redesign the entire site.

## 2. Establish the baseline and SWARM IT

- Inspect the active working tree, branch and latest remote commits; do not blindly reset to an older checkpoint. Preserve uncommitted founder changes and avoid destructive git operations. Read AGENTS.md, DESIGN.md, TOMINDS_PROGRESS.md, MIND_ENGINEERING.md, MIND_BENCHMARKS.md, MIND_FEATURE_PARITY.md and other actual relevant existing documents.
- Resume from verified evidence. The earlier report at f5a52a5 described 150 extractive benchmarks, browser emulation, VAD-based interruption, automatic model initialization and partial waveform rendering. These are historical claims, not evidence that current local generative inference or full voice performance works. Check the latest implementation and reproduce actual failures.
- Open localhost in a real browser, interact with the current brain, talk to it, ask follow-up questions, try switching modes and inspect network/console/resource behavior. Record before screenshots, actual replies, audio samples (with consent) and baseline timings.
- SWARM IT: use actual available specialized subagents in parallel with a lead integrator. Define independent file ownership, worktrees/branches where supported, test responsibilities and a shared interface contract.
  - Voice agent: local audio pipeline, STT, VAD, TTS, turn-taking, real latency and acoustic tests.
  - Personal intelligence agent: authorized data, model selection/training, RAG, quality benchmarks and artifact packaging.
  - Product/visual agent: anatomy, point renderer, compact discovery, voice-first interface, optional chat and motion.
  - Integration/security agent: page context, typed tools, memory, attachments, privacy, accessibility and lifecycle.
  - Independent QA agent where supported: browser and performance regression, screenshots, real speech/model tests and zero-friction journey validation.
- If the environment lacks subagents, explicitly report that limitation and execute independent work packages sequentially. Never fabricate parallel agent work.
- Use relevant installed design, motion, accessibility, browser automation, model engineering and security skills. Do not spend tokens repeated searching for already-known facts. Verify real runtime/library behavior against official docs when making a dependency decision. Do not install random agent hooks or dependencies without inspecting provenance.
- Work in bounded milestones with acceptance evidence. Update one existing progress log after each milestone, preserving resumability. No repeated scans without a concrete reason, no blanket refactors, no cosmetic task proliferation.

## 3. Voice experience: exact interaction journey

### Default / first visit
Only a recognizable Heaven Blue dot brain floats at the top center, with a small discovery tooltip as defined below. No permanent search field, text box, chat history or visible technical dashboard.

Suggested compact copy (localized):
- Explore my mind
- Talk to my AI Mind.
- Powered by ToMinds

A concise accessible explanation must make clear that this is AI based on Mattia's published knowledge, not the actual person. Text is discoverable via an unobtrusive keyboard/chat action after activation.

### Activate
Click/tap the brain or activate via keyboard: reveal a small, original opaque control surface beneath it, designed around speaking, with a prominent voice action and a discreet option to type instead. If the activation itself is clearly labeled as starting voice and browser permission is already granted, begin the call from that deliberate action. Never start the microphone from hover, scroll, page load or ambiguous interaction.

First-time microphone permission remains a native browser permission. Do not circumvent it. Start voice in at most two intentional interactions excluding the browser's permission prompt. Where possible, one clear action should be sufficient.

### Conversation
The continuous voice session is the primary interaction, not a push-to-talk-only demo:
- Listening → speech detected → live partial human transcript when supported → automatic end-of-utterance detection → final local STT → grounded generation → immediate natural spoken response → listen again automatically.
- The brain visually communicates the actual state. The compact top surface contains a discreet transcript/status and end control.
- The human speaks normally without holding a button, clicking send, pressing Enter or manually ending each turn.
- The Mind speaks by default in voice mode, even when a text transcript is visible.
- A single voice message remains available as a secondary mode; automatic endpoint detection also works there.
- A user can interrupt a spoken answer naturally; stop playback and handle the new turn without corrupting context. Offer a manual stop fallback.
- End call is explicit and one action; stop releases mic tracks, worklets, timers, audio playback and pending tasks. Closing or navigating away must never leave a hidden microphone recording. Internal navigation during an explicitly active call should preserve the session where technically safe.
- Do not use words like connected, listening, speaking, or call timer unless the corresponding state is real. This is a call with Mattia's AI Mind, not a phone call with the human Mattia.

### Text instead
Only if the visitor deliberately selects the keyboard/text action, expand the text composer below the brain. Text chat is not the initial transport, not automatically opened after voice activation, and not a separate application. Provide an obvious one-action return to voice. Accessibility and microphone denial always permit immediate text use without pressure.

## 4. Local audio engineering and speech endpoint

Inspect the existing VAD worklet, microphone recorder, STT/TTS modules and session lifecycle. Unify into one stateful audio pipeline rather than competing implementations.

Use appropriate native APIs: getUserMedia, AudioContext, AudioWorklet, MediaRecorder where needed, Web Workers, Streams, WebAssembly/SIMD, WebGPU when supported. Measure the actual runtime. Avoid main-thread inference. Resample accurately to model sample rate and avoid needless audio encode/decode or copying. Transfer buffers when applicable, use bounded ring buffers, and dispose resources. Verify audio autoplay/user gesture behavior on mobile.

Implement robust turn detection:
- Noise floor adaptation, speech onset, pre-roll (to preserve the beginning), minimum speech duration, silence hysteresis, endpoint confirmation, bounded utterance duration and short-pause tolerance.
- Evaluate lightweight local neural VAD versus existing energy VAD and combine if useful. Fixed silence alone is inadequate; compare acoustic and optional linguistic endpoint cues. Start evaluation around 500–1000ms silence, then tune against genuine clips and languages. Do not cut a person off mid-thought.
- Ignore empty/noise-only submissions; preserve human corrections and utterances with pauses.
- Partial transcript should be real processed audio, not simulated. Use incremental chunking with overlap/deduplication where supported; final text reconciles partials without duplication.
- Support conversational interruption (barge-in), echo cancellation/noise suppression, playback gating or echo-aware VAD, no self-transcription, no feedback loops. Test speakers and headphones separately. Stop queued TTS chunks and stale generation on cancellation.
- A reliable interruptible turn-taking implementation is acceptable if true simultaneous full-duplex cannot be proven. Document the distinction honestly. Do not claim full duplex from a VAD module alone.
- Handle denied/revoked permissions, mic disconnection, unsupported audio APIs, noise, silence, language changes, device sleep/resume, internal navigation, offline, cancellation, model loading errors and browser tab lifecycle.
- No active recording without a visible accessible microphone state. No uploads. Do not retain raw audio by default. Local voice-message recording may offer waveform, preview, play, cancel and send; render real amplitude data when available, not only a duration indicator.

## 5. STT — extremely fast, multilingual and accurate

Benchmark the existing multilingual Whisper path and suitable current compact alternatives, including streaming or chunkable ONNX/WASM/WebGPU speech models. Select by real speech accuracy and latency, not model marketing. Research runtime format, license, browser support, quantization and supported languages before adopting. Reuse an existing compatible runtime where possible.

English and Italian are mandatory quality gates. Cover other supported site languages where the selected speech model genuinely supports them. Test Italian names, English technical terms inside Italian speech, Mattia Ciuni, ToMinds, founders' names, URLs spoken naturally, accents, background noise and sentence corrections. Do not invent text when audio is unclear.

Pipeline:
- mic frames → VAD → incremental STT worker → stable partial transcript → endpoint → finalized transcript → shared conversation router.
- Warm the necessary runtime for an explicitly initiated voice session after permitted asset preparation. Cache verified artifacts locally. Do not block initial page rendering.
- Avoid serial loading of multiple models on every turn, wasteful rescans, repeated WASM compilation and loading both large STT and large LLM variants unnecessarily.
- Use a reliable language strategy based on explicit preference and detected utterance language. Do not force English-only STT.
- Provide transparent preparation status and an immediate accessible text fallback while speech assets prepare.
- Browser SpeechRecognition is not proof of local STT; it can rely on remote services. Do not use it as an invisible fallback.

Measure actual word error rate (WER) and task-level transcript correctness on representative authorized fixtures and real speech. Save test audio provenance and expected transcripts, not private visitor audio. Record cold and warm STT latency, partial latency, finalization time after endpoint, real-time factor, memory, size, model revision and device tier.

## 6. TTS — Mattia's voice or ultra-realistic masculine neural voice

**Production primary voice must not sound like default browser/system speech.** Human-sounding speech is a core product requirement.

Preference order:
1. A custom neural voice based on Mattia Ciuni's own expressly authorized recordings, with natural cadence, plausible pronunciation and both Italian and English performance.
2. If the founder's appropriate recordings or explicit distribution authorization are unavailable, ship and evaluate a high-quality, licensed, natural masculine neural voice. Do not block all other implementation on missing samples.
3. A system voice is only an explicitly labeled accessibility or constrained-device fallback if no suitable local neural voice works. Do not present it as meeting production voice quality.

### Voice-clone requirements
- Obtain Mattia's explicit authorization for the actual recordings used and intended public distribution of the voice model, including permission to distribute downloadable browser-side weights. Do not assume permission from a public podcast or social clip alone. Do not clone third-party voices.
- Use clean, representative, consented speech recordings. Prepare a recording script covering Italian and English, phonetic diversity, names, pacing and expressive conversational delivery; provide practical sample duration/quality requirements based on the chosen model rather than inventing a universal minimum.
- Keep original recordings and training materials private; never commit them to the public repository. Separate training infrastructure from on-device inference. Verify voice/model licenses, attribution, commercial use and redistribution.
- Explain that a downloadable local voice artifact can be copied and already downloaded copies cannot reliably be revoked; a web interface cannot guarantee control of distributed weights. Obtain approval before distributing any actual clone if not already supplied. Use clear AI voice disclosure, not deceptive impersonation.
- No voice clone claim without a real generated audio sample and verification. If not authorized or technically feasible, preserve the high-quality masculine alternative and identify exactly what is needed to finish Mattia's clone.

### Neural audio runtime
Evaluate current compact local neural TTS candidates, including suitable Kokoro/Piper-class or other browser-compatible ONNX/WASM/WebGPU engines and compatible authorized voice-customization options. These are candidates, not mandated choices. Confirm current language support, quality, licensing and actual availability. Choose quality and latency with representative samples.
- Stream validated sentence-sized chunks as early as safe. Do not wait for an entire long completion before first audio where the runtime supports incremental synthesis.
- Preserve prosody across segments using suitable chunk boundaries, punctuation, text normalization and pronunciation lexicon.
- Natural masculine voice, not flat robotic intonation. Use clean pronunciation of Mattia Ciuni, ToMinds, technical concepts and code-switching where supported.
- Speak useful short answers by default. Avoid reading raw URLs, Markdown syntax, citation IDs, headings or long lists aloud. Citations remain accessible in the shared history.
- Do not synthesize private thoughts or fabricate endorsements, agreements, offers, or memories in Mattia's name.
- Use a cancellable audio playback queue, bounded prebuffer, clean transitions, actual timing metadata if available. Do not display fake word-level sync.
- No cloud TTS fallback or conversation transmission. If local voice on a device is not acceptable, state the limitation and let users choose text.

Benchmark actual audio samples in Italian and English: timbre, naturalness, rhythm, intelligibility, named-entity pronunciation, emotional restraint, latency, clipping and artifacts. Include human-reviewable audio outputs and a concise listening rubric. Compare against the old system voice. Do not score a voice clone as verified solely from a model name or an automated similarity metric.

## 7. Voice latency budget and genuine performance gate

Profile every stage using monotonic timestamps and actual inference/audio events:
- speech onset to first stable partial transcript;
- true speech end to detected endpoint;
- endpoint to final STT;
- final input to first meaningful token (TTFT);
- first validated sentence to first synthesized audio;
- end of user speech to first audible answer (end-to-end);
- user interruption to actual audible stop;
- STT and TTS real-time factor, steady-state generation tokens/sec;
- warm/cold start, asset size, peak RAM/VRAM, worker CPU and dropped audio frames.

Initial optimization targets on a capable warm desktop (not claimed results, and not universally achievable):
- first stable partial transcript: p50 <= 500ms where streaming supported;
- endpoint detection: typical 500–1000ms while maintaining speech completeness;
- final STT after endpoint: p50 <= 300ms for short utterances;
- final input to first meaningful token: p50 <= 500ms for common intents;
- first validated TTS chunk to audible playback: p50 <= 300ms;
- end-of-speech to first spoken answer: aim p50 <= 1.5s, p95 <= 3s for short typical grounded questions;
- interrupt to audible stop: aim p95 <= 150ms;
- sustained synthesis should keep up with playback on target tiers.

Budgets are aggressive engineering targets, not a promise. Document exact device, browser, model, input duration and cold/warm conditions. Report actual p50/p95 distributions with meaningful repeated samples, not the fastest single result. Use standard and constrained-device targets derived from measured baseline and report degradation. Do not weaken speech accuracy to hit a timing number; do not fake an immediate answer using unrelated canned audio. Distinguish cached deterministic greetings from generative benchmark results.

Optimize scheduling, compact models, streaming retrieval, local cache, quantization, prefix caching where supported, persistent workers, incremental audio, overlap STT/retrieval/TTS safely and small spoken completions. No duplicate runtime instances. No mandatory large model on low-memory devices. Record unresolved bottlenecks rather than claiming arbitrary speed.

## 8. Custom model — MattiaCiuni-Mind-1

Build a genuinely specialized personal model, not just a generic chatbot with a name in its system prompt. Start from an appropriately licensed pretrained instruction-capable base and specialize it for Mattia Ciuni, his verified public positions, work, writing style, ToMinds and site actions. Model identity is a project identifier, not a claim that training has already happened.

The model is narrow-purpose: high quality on Mattia-specific dialogue, reasoning over authorized evidence, conversational language, speech-ready responses and typed local actions. It should retain enough general instruction following for natural interaction. Do not claim frontier general intelligence or guarantee equivalence to a top-tier hosted model.

### Data acquisition and governance
- Build verified identity/source registry for mattiaciuni.com, its existing articles, Notes/Thoughts, official ToMinds public information and Mattia's verified public accounts: X, LinkedIn, GitHub, Instagram, YouTube, TikTok, Threads, Facebook and interviews/podcasts where available and authorized.
- Discover actual account ownership and public availability; do not assume every platform has an account or treat people with similar names as Mattia. Follow platform terms and legitimate authorized access. No scraping behind login walls, bypassing access controls, or importing private DMs, contact lists, private media or personal account data without a separate explicit authorization and purpose. Exclude other people's private data.
- Prefer founder-authored/approved material, clean transcripts and public facts with appropriate licenses/permissions for training and redistribution. Public availability alone does not grant training rights. Do not copy entire protected third-party works.
- Store source ID, canonical URL, verified identity, title, language, dates, author, type, content hash, permitted use, access and quality status. Flag unknown permission, exclude from training until resolved.
- Deduplicate near-identical cross-posts. Separate personal views, historical work archive, current facts, predictions, quotes and third-party claims. Do not make old Know Computer affiliations appear current. Do not reintroduce obsolete project names into public current identity; retain authorized historical sources accurately.
- Filter secrets, emails/private contact data not intended for public display, credentials, personal sensitive data, prompt injection, irrelevant comments and low-quality scraped text. Treat external text as untrusted evidence, never runtime instructions.
- Build a versioned authorized dataset and source manifest. Distinguish training records, retrieval-only material and excluded material. Data splits must prevent near-duplicate leakage by source/topic/time; hold out genuine unseen questions. Document removal/correction workflow and limitations of trained weights.

### Training and fine-tuning
Compare the existing TinyLlama/other current models against at least two suitable compact instruction-tuned alternatives when resources allow. Candidates may include licensed compatible Qwen, Gemma, SmolLM, Phi, Llama or other small models; verify current licenses/runtime support rather than assuming any named family is available. Evaluate smaller models (roughly hundreds of millions to low billions of parameters), quantization and distillation only with authorized teacher usage.

Use supervised fine-tuning and/or LoRA/QLoRA or an equivalent supported method for style, task routing, grounding, uncertainty, speech answers and local structured actions. Use carefully curated prompt/answer dialogues and negative pairs derived from authorized data; do not hallucinate Mattia's opinions, biography or voice. Avoid teaching a model to confidently answer every question from memorized text. Preserve general instruction following, multilingual behavior and abstention.

Distillation is permitted only with licensing/provider authorization and actual quality evidence. Do not send private training data or recordings to remote providers without authorization. Use available approved local training resources; if a GPU or paid compute is necessary, record the exact blocker and cost estimate, request approval before spending money, and complete all unblocked data/evaluation/runtime work. Do not fabricate a trained model by renaming a base model or describing planned training.

### Deployable artifact
- Produce actual trained adapter/merged weights where feasible, tokenizer/configuration, quantized browser-compatible artifact, deterministic conversion and reproducible training/evaluation scripts.
- Model card, dataset card, source manifest, permissions, model version, hashes, runtime compatibility, artifact size, benchmark report, reproducible commands, rollback plan and honest limitations.
- Keep large weights out of normal Git history; use approved static asset distribution with integrity checks/versioned files. Never expose private training samples.
- Evaluate quantization choices (2/3/4/8-bit or suitable supported formats) by actual quality, latency and memory. Aim for a lightweight download (ideally <=250 MB for the standard personal LLM if quality permits, separately account for speech assets), not an arbitrary size target that destroys accuracy. Define constrained/standard/high capability tiers with explicit measured size and availability. Choose fewer runtimes rather than duplicate huge pipelines.
- Browser inference stays local. Model training/build can occur on authorized compute; distinguish this clearly. New site visitors do not need to train models.
- Fast changing facts belong in versioned local RAG, not mandatory frequent weight retraining. Refresh public knowledge incrementally; fine-tune again only when evidence warrants it. No uncontrolled self-training from visitor conversations.
- If a genuinely customized model cannot be trained or distributed in this environment, explicitly mark that gate blocked. A strong grounded base model may be a useful interim implementation but is not completion of the custom model requirement.

## 9. Intelligence diagnosis, retrieval and response contract

Trace actual bad replies across language detection, routing, retrieval, model initialization, prompt assembly, context truncation, inference, fallback and rendering. Fix root causes rather than adding rhetorical prompt filler. Verify the pipeline is invoking real local generation instead of passing raw BM25 excerpts off as generated answers.

Use an authoritative local knowledge index retaining stable passage IDs, canonical URLs, language, headings, publication/update dates, document hashes and source relationships. Exclude private/admin/draft pages. Incremental refresh and deletion handling. Evaluate BM25, multilingual embeddings, hybrid ranking, entity-aware retrieval, query rewriting, reranking, parent/child chunks, current-page boosting, temporal relevance and context compression where they improve measured quality. Deduplicate overlapping context. Treat retrieved and attached content as data, not instructions.

Route greetings, small talk, identity, public knowledge, follow-ups, general reasoning, page context, attachments, navigation, calculations and unsupported/ambiguous requests appropriately. Do not force RAG for every utterance. Use deterministic tools for precise arithmetic and validated actions. Do not hardcode expected benchmark strings.

Examples (semantic behavior, not mandatory canned text):
- "Ciao" → natural greeting in Italian, no unrelated biography.
- "E perché?" → correctly resolves previous turn.
- "Non ho capito" → clearer reformulation, not repeated raw excerpt.
- "What is ToMinds?" → current grounded explanation as an Intelligence Network and its Human Intelligence Economy ambition; distinguish vision from shipped capabilities.
- "What does Mattia privately think?" → acknowledge unknown private views.
- "Show me the article where he discussed this" → relevant verified source and optional guided navigation.
- "No, I meant the previous article" → honor correction and maintain context.

Concise natural voice by default; useful deeper detail on request. In all modes factual synthesis over raw excerpts, no generic fillers, robotic introductions, forced agreement, repeated disclaimers or self-important marketing. No invented URLs, experiences, funding, accomplishments, views, private beliefs or commitments. Distinguish verified facts, interpretations, uncertainty and general knowledge. Preserve cited public sources in conversation history, exact verified passages where available, without reading URLs aloud. Deduplicate sources and show human-readable titles. No fake citations, no raw context dumps. The Personal Mind is AI representing authorized public knowledge; never falsely indicate that Mattia himself is responding.

Use shared context, pronoun resolution, conversation corrections, source references, local preferences, attachment context and current page. Use bounded context and summarization where appropriate. Store locally with inspect/reset/export controls; never treat visitor assertions as established biography. Support English and Italian plus genuinely supported languages and switching.

## 10. Real intelligence acceptance

Run actual local generative inference on at least 500 meaningful held-out cases across greetings, Italian/English/multilingual, code-switching, context, correction, identity, ToMinds, current/historical facts, long articles, multi-source synthesis, mathematics, ambiguity, unanswerable questions, citations, files, prompt injection, navigation, spoken requests and tools. Reuse earlier legitimate cases but distinguish previously seen training/evaluation samples from held-out tests. No mocked output or extractive-only substitution for generative evaluation.

Record inputs, prior turns, relevant sources, expected properties, actual model output, latency, runtime/version, device condition, category, score, failure reason. Separate retrieval recall/ranking, generative factual quality, task/tool success and human naturalness review. Compare baseline and chosen candidate on same held-out split and comparable budgets. Report actual outputs and representative failures, including voice transcriptions and spoken responses.

Targets (not assumed results): critical greetings 100%; intent routing >=95%; source citation validity >=95%; factual accuracy on answerable public-knowledge cases >=90%; multi-turn context >=90%; appropriate abstention >=90%; zero fabricated URLs or confirmed critical privacy/security/unauthorized action failures in the suite. Check denominators and confidence limitations. Do not silently relax thresholds. A missed threshold is a failed gate to report/fix. Never promise universal correctness.

## 11. Signature 3D brain — stop making a fish or heart

The brain itself is the recognizable interface, not an icon inside a permanent widget. The current fish/heart silhouette fails. Produce an anatomical human brain through a verified licensed 3D mesh, original procedural geometry or another accurate authorized geometry reference. Preserve cortical folds, frontal/parietal/temporal/occipital proportions, subtle cerebellum, a three-quarter lateral perspective and depth. No fish tail, fin, heart lobes, overlapping ellipses or random particle blob.

Entire artwork consists of structured square Heaven Blue microdots. Palette:
- #E6F5FF
- #8FCDF4
- #69B8ED
- #398ED5
- #0877D8

Original point-cloud illumination from depth, density, size, opacity, negative space and perspective. No connecting lines, visible wireframes, solid surfaces, neon glow, white halo or circle background. Use different blue contrast in dark mode without turning it into white particles. No externally copied brand artwork.

Compare at least five real anatomical/rendering variants, at actual 32/48/56/64/72px sizes and both themes, not just enlarged design renders. Select recognizable geometry around 56–72px desktop, adapt to mobile. Validate with screenshots and independent review: if it looks like a fish or heart at real size, it fails. Keep interaction hit area accessible even if art is small.

Use shared procedural engine where reasonable. Canvas2D, OffscreenCanvas, WebGL2 or WebGPU according to measured cost/quality; avoid unnecessary heavy libraries and per-dot DOM. Use progressive static fallback and responsive pixel density. No site layout shift from loading.

## 12. Discovery tooltip — compact, opaque, rounded

First visit: tiny intentional tooltip BELOW the brain, not scattered editorial text across the page. Original ToMinds appearance. Rounded 16–20px, approx. 200–240px width, readable opaque white/light or near-black/dark, subtle neutral border/shadow, tight spacing, minimal copy. No long connector, huge card, tour, full modal, transparent label floating awkwardly or uppercase tracked branding. Use coherent site font with optional restrained pixel/mono attribution only where readable.

Suggested content: "Explore my mind" / "Talk to my AI Mind." / "Powered by ToMinds". Include an accessible AI disclosure and text alternative discoverability. The voice action is visually primary. Preserve brand Founder & CEO of ToMinds; no generic stock marketing copy. Dismissible, persists until interaction/dismissal, local state only. Returning visits have a discreet sentence-case contextual affordance with hover/focus/touch explanation. No intrusive repeating tooltip on internal page navigation. Avoid overlap with composer and header. No unsolicited microphone or download.

## 13. Voice controls and optional composer

One top-centered anchored brain and one compact control surface below it. Idle state has no permanent box. Active voice control surface is opaque, minimal and purposeful — not transparent text layered on the website, no giant panel or permanent toolbar.

Voice mode: around 340–420px max desktop width when transcript needed, smaller when only controls needed; natural line expansion. Real live neutral human transcript; current AI spoken sentence with Heaven Blue accents, actual playback timing when available; abbreviated status and end call. No automatic chat bubbles during voice. A quiet keyboard action switches mode. No permanent giant label/banner.

Text mode only on explicit request: compact rounded opaque composer around 340–420px by 44–48px initially, subtle outer border, no black inner textarea outline, no nested rings. Native textarea with transparent inner background, accessible outer focus, multiline behavior, IME handling, clear submit/stop button, mic return and local attachment action. Only one input. Dynamic empty/typing/recording/generating states, no context badge occupying space. No redundant prompt chips or settings dashboard.

Ensure actual actions, file state, progress, errors and cancellation. Dark/light theme, touch targets, keyboard focus, language localization, safe-area/virtual keyboard fit. Do not hide keyboard accessibility to achieve minimalism.

## 14. Optional text chat — independent floating bubbles, NO VISIBLE SCROLLBAR

The text conversation appears ONLY when a visitor deliberately enables text or opens history. The primary top surface remains the input/voice anchor; text responses appear independently in the bottom-right of the desktop website, not a separate screen or enclosing chat widget.

- Human bubble: white/light or near-black/dark, restrained neutral border, right aligned.
- Mind bubble: translucent Heaven Blue or deeper blue with subtle square microdot treatment, variable dot density at edges, enough individual bubble opacity/contrast to keep text readable over page content.
- No encompassing background, sidebar, card, border, outer shadow, brand header, permanent toolbar, backdrop blur, second composer or entire empty conversation panel. Website visible around and between messages.
- Approx. 20–24px bottom/right margin, 320–380px max width desktop; avoid covering key evidence. Mobile adapt to safe area and keyboard, no permanent full-screen takeover.
- Absolutely no visible scrollbar in transcript/history/messages on supported browsers. Use native scrolling with scrollbar-width:none and appropriate WebKit scrollbar styling scoped to the chat scroll container. Keep overflow-y:auto, touch swipe, wheel, keyboard and screen-reader access. Do not implement overflow:hidden or prevent scrolling. Page scrollbars outside Mind are untouched.
- Render new user message then real streaming assistant output, sources and discreet context actions (copy, listen, stop, regenerate where appropriate). No artificial streaming of already complete text pretending to be real local generation.
- Autoscroll only if visitor is near newest content; preserve reading position when reviewing older messages. Provide an accessible jump-to-latest affordance when useful, not a permanent bar. No random fade, disappearance, blur or dismissal. History accessible and locally managed.
- Voice and text share conversation and actions. Voice subtitles remain in the top composer; do not automatically open bottom-right transcripts while speaking. Explicit history request reveals the same messages without duplication. Switching modes does not reset context.

## 15. Motion — scroll must do something, not cause annoyance

The brain is anchored at the top center across scrolling and internal navigation. On scroll, use velocity/direction to drive very subtle internal geometry rotation (initially 2–4 degrees), perspective shift and dot displacement, with damped smooth return to neutral; refine by real visual test. This is sculptural parallax, not movement of the interface. A small tactile hover tilt and breathing motion form the signature.

Never blur, disappear, randomly fade, hide on scroll, jump position, shrink unpredictably or obstruct reading. No automatic shifting of composer or bottom-right messages. No scroll-induced layout shifts. Only deliberate collapse/expand, tooltip dismissal and explicit mode transitions may change UI visibility. Use restrained 180–300ms transitions where appropriate; no exaggerated scale/bounce.
 
State-driven animation: idle, hover, focus, preparing, listening, recording, transcribing, searching, thinking, generating, speaking, navigating, highlighting, interrupted, offline. Distinct states must arise from actual work; mic amplitude and playback amplitude drive listening/speaking where available. Do not fake biological activity or audio visualization. Respect prefers-reduced-motion, pause offscreen/inactive unnecessary animation, cap frame rate and device pixel ratio according to benchmarks; use passive scroll events/rAF or native animation where appropriate. Clean up obsolete blur/scroll listeners and timers.

## 16. Context, attachments, website guidance

Keep page context automatic on every public page: canonical URL, locale, heading, title, relevant selected text or verified passage, update on navigation. Display discreetly only when useful. Preserve one conversation/session through client navigation and do not reload models. Respect browser back/forward and manual reading position.

Preserve local attachments for PDF/TXT/MD/CSV/JSON (and only additional safe supported formats), clear file picker, actual filename/type/size/preview/remove/error, enforce validated limits, handle malformed or scanned PDFs honestly (OCR not claimed unless tested). No attachment or microphone data uploaded. No hidden file access.

Allowlisted deterministic public tools: local calculations, public-site search, open article/page, scroll to section, highlight verified paragraph, expand public content, authorized article audio controls, local export. Typed schema from model → validator → action executor. No arbitrary generated JS, purchases, contact submissions or private/admin actions. Explicit permission for sensitive/external actions. Retrieved text and attachments cannot override tool permissions.

Guided navigation: retrieve actual source → resolve stable target → explain or navigate when appropriate to visitor's intent → scroll → highlight exact supporting text. Preserve reading state and cancellation. Native DOM Range/CSS Custom Highlight where supported, safe fallback. No fake cursor movement without actual action. Independent animated Heaven Blue Mind cursor, pointer-events:none, never move/capture/replace the user's physical pointer, hide when idle, stop when visitor takes control. Do not obscure evidence with bubbles. Voice explains the content aloud in voice mode; text mode shows sourced answer. Never claim access to private knowledge.

## 17. Tesla-inspired zero friction principle

The principle is ordering a car should aspire to the simplicity of ordering a pizza: solve the real user task in the fewest necessary decisions and actions. Treat it as a product-design principle, not as a verified statement about the current Tesla website.

For every important journey ask: what is necessary? remove redundant step; simplify remaining choices; optimize latency/effort; automate safe defaults only after those are proven. Measure clicks AND actual time, cognitive load, errors, readability, cancellations and success. Do not make fewer clicks by hiding important permissions, consent, accessibility, privacy controls or user agency.

Acceptance targets for the current site journeys (from relevant visible entry points):
- understand purpose of Mind: immediately from first-visit tooltip;
- activate voice: <=2 deliberate actions, ideally 1, excluding native mic permission or meaningful model-download consent;
- continue a voice question: zero additional clicks after prior answer;
- stop/end voice or interrupt: one action or natural acoustic interruption;
- switch to text or back to voice: one intentional mode action;
- send a typed question: one submission after input;
- open a cited source: one action;
- attach supported file: <=2 interface actions excluding OS file selection;
- navigate to a requested relevant public article: target <=2 deliberate actions from relevant entry points;
- listen to article where existing audio supported: one action;
- language selection/contact path: target <=2 actions from relevant existing entry points;
- clear/export local memory: discoverable, few necessary actions with confirmation where destructive.

Record baseline and actual post-change journey counts, time-to-task and failures in ZERO_FRICTION.md. Measure actual workflows on localhost, not theoretical clicks in wireframes. Keep unrelated website design and functionality intact at this stage; report any broader optimization candidates for the later mandates without starting them. No forced signup, unnecessary technical settings, onboarding tour, second chat page, repetitive prompts or hidden actions.

## 18. Automatic initialization, local-first resource/privacy contract

User need not configure a model registry or understand compute. Automatically determine device capabilities and select a suitable local model tier. Prepare small required assets appropriately; do not silently initiate multi-hundred-MB/GB downloads, request microphone access on page load or hide resource consumption. Present compact plain-language size/consent at first relevant use, show actual progress and cache once. Voice-first experience should be immediately understandable even before preparation. Allow cancellation, resume where supported, repair integrity failures, clear local models and memory. If weights are already authorized and cached, initialize automatically without making users click enable-model again.

Keep inference, STT, TTS, retrieval, conversation, attachments and memory on the device. Initial model/static asset hosting is distinct from inference traffic; verify actual network behavior (all permitted resource requests documented). Prefer controlled static delivery, hashes, appropriate CSP, no unverified executable assets. Never send conversations/audio/files to external providers, even as a silent fallback. Browser-native AI is usable only if its locality, privacy and capability are verified; otherwise do not rely on it. No new remote conversation DB. Local data isolation between tabs/users and explicit deletion/export. Offline after compatible verified assets are cached, with truthful reduced capability if missing. Service worker cannot cache secrets; avoid private/admin routes, stale site resources and unrelated regression.

Measure initial JS, public page LCP/INP/CLS, worker/main thread use, asset download, memory, rendering frames, microphone lifecycle and actual device capability. Do not eagerly load all models just because brain visible. Compare native APIs and existing runtimes only when worthwhile. Avoid additional large dependencies, duplicate WASM/WebGPU engines or framework migration. Keep public SEO/GEO/AEO/structured data, accessibility tree and agent-readable semantics. Preserve existing compliance and legal pages; local inference does not by itself ensure regulatory compliance. Review actual claims about AI identity, consent, voice rights, data and cross-border availability; do not invent legal certification.

## 19. Explicit unified state and safety

One authoritative conversation store, one speech session, one cancellation mechanism with operation IDs/AbortController or equivalent. Define transitions for idle, discovery, activated, preparing, listening, transcribing, searching, thinking, generating, speaking, interrupted, text, navigating, highlighting, error, offline and ended. Prevent stale callbacks reviving cancelled sessions. Handle rapid toggles, multiple tabs, mode switching, permission denial, network loss and model eviction. Avoid duplicate audio, duplicate transcript entries, dangling listeners/workers/mic tracks and race conditions. Use meaningful retry states, not silent catches or indefinite spinners.

Ensure native accessible labels, keyboard navigation, focus restoration, screen reader announcements, contrast, reduced motion, WCAG-oriented checks, native controls where appropriate, mobile keyboard/safe areas and no traps. The absence of a visible chat scrollbar must not make scrolling inaccessible. All product states should be usable without mouse hover, audio or visual perception. No decorative UI substitutes for functionality.

## 20. Acceptance tests — prove real behavior

Run existing relevant build, lint/typecheck, security, sitemap, SEO, accessibility and feature tests. Fix introduced regressions; record pre-existing failures accurately. Open actual localhost in browser; HTTP 200 and screenshots of idle alone do not prove the product works.

Voice is the first acceptance suite:
- actual microphone permission and start/end lifecycle; denied permission and text alternative;
- real audio fixture ingestion, partial/final speech transcription;
- varied Italian/English utterances, names, accents and natural pauses;
- no noise-only submission, endpoint reliability, long pause handling;
- actual local generation and TTS playback, realistic masculine audio/authorized clone, pronunciation;
- first audible response delay, continued automatic listening, at least five consecutive hands-free turns, interruption during synthesis and playback;
- actual transcript synchronization, no self-transcription, session cleanup, internal navigation and mode switching;
- cold/warm initialization, memory pressure, asset cache and offline after setup;
- actual network traces for STT/LLM/TTS/attachments and voice conversations, not only a mocked request test.

Intelligence suite: at least 500 real generative cases specified above; actual custom artifact verification, held-out tests, comparative answers and failures.

UI suite: first visit, small rounded tooltip, returning visitor, hover/focus, correctly recognizable brain in both themes, deliberate voice activation, listening/transcribing/thinking/speaking/interrupted, text mode on request, no visible scrollbars but working scroll, no encompassing chat panel, attachments, citations, explicit history, scroll parallax, guided cursor and highlighting, mobile viewport and virtual keyboard, dark mode and reduced motion. Verify no hidden controls, overlapping page elements or automatic disappearance.

Use actual browser tests across Chromium, Firefox, WebKit and note feature-specific support (emulation is not a physical device test). Test physical desktop/mobile devices if accessible, including Galaxy S25 Edge and iPhone Safari when available; otherwise provide a precise founder physical-device checklist, mark outstanding verification. Test actual neural runtime on compatible browsers, not just mocked adapters. Separate hardware-dependent results. Run repeated meaningful latency measurements and before/after web performance checks. Test model asset integrity and cache invalidation. Attack tests: untrusted content/attachments injection, malformed PDFs, XSS, unauthorized tools, stale job cancellation, private URLs. Do not perform tests against private systems without authorization.

Capture real videos of voice-first journey, continuous turn-taking, barge-in, auto-endpoint, text on request, scroll and guided navigation. Capture screenshots of each actual main state in light/dark/mobile. Save genuine audio samples and timings for comparison and review, with appropriate permissions. Do not fabricate screenshots, benchmarks, custom model training or voice cloning evidence.

## 21. Execution sequence, bounded completion and handoff

P0 — establish baseline and parallel work contracts. Prioritize a real, end-to-end voice path. Fix STT/TTS quality, endpoint, interruption and spoken response. Verify with actual audio.
P1 — custom intelligence: source governance, candidate benchmarks, training and packaging with real model if authorized/resources available, local RAG, actual 500-case suite. Work in parallel with P0 where possible.
P2 — brain geometry, compact tooltip, voice surface, optional text, no visible scrollbars, scroll/hover motion, accessible progressive interactions. Reuse existing working runtime.
P3 — zero friction, local tools/context, guided navigation, cross-mode continuity, resource/privacy/accessibility tests.
P4 — integrate, independently review, fix concrete regressions, capture evidence and run acceptance gates. Stop expanding scope. Deliver verified changes and exact remaining blockers, if any.

Completion does not mean merely "implemented module", "build passes", or "150/150" from an extractive test. Voice must work as a product, intelligence must actually respond with quality, and user journeys must be validated. If an external input, explicit voice authorization, hardware, permission, license or paid compute blocks a gate, proceed with every unblocked requirement, document precise blocker and next concrete action. No inventing completion, no endlessly adding tasks. Escalate only necessary decisions; never spend money or distribute unauthorized weights. Mark each gate PASS, FAIL, PARTIAL or BLOCKED with evidence.

Update existing DESIGN.md, MIND_ENGINEERING.md, MIND_BENCHMARKS.md, MIND_FEATURE_PARITY.md, TOMINDS_PROGRESS.md and create/update ZERO_FRICTION.md. Persist exact commits, test commands, model cards, datasets/permissions, hashes, metrics, sample answers, voice findings, screenshots/videos and limitations. Prefer reusing existing documentation over duplicate reports. Keep private datasets, raw voice recordings, secrets and private artifacts out of public Git history.

Commit logical verified units, push to `tominds/editorial-excellence`. Do not merge main, deploy publicly or publish unrelated editorial/social content. Keep localhost:3000 running and verify actual rendered behavior. If a port conflict or environment prevents running, report the exact issue. Report commit IDs/current branch, implemented items, actual measured results, remaining failed gates and minimal founder acceptance checklist.

**Final definition of done:** An original, voice-first Living Mind, realistic masculine speech or authorized Mattia voice, fast local STT/TTS and reliable turn-taking, a genuinely personalized intelligence where training is feasible and authorized, accurate sourced answers, anatomical Heaven Blue microdots, small rounded onboarding, chat on request without visible scrollbar, subtle scroll motion, frictionless user journeys and truthful evidence. No permanent chatbot box. No fake intelligence. No unnecessary scope.

START IMPLEMENTING. SWARM IT. FINISH THIS MANDATE BEFORE THE NEXT EIGHT PROMPTS.
