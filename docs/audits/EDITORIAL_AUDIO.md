# Editorial Audio Excellence — Listen to Every Article

Date: 2026-12-28 · Branch: `optimization/zero-ai-slop` · No deploy without founder approval.

## 1. What was built

Every published article now has a complete, pre-generated spoken edition, a minimal Heaven Blue microdot player at the top of the article, a persistent global audio dock with archive/queue/history/offline controls, sentence-level read-along, an AudioObject rich result, and podcast RSS feeds generated from the same manifest.

- **Archive coverage:** 29/29 published articles, 2,020 sentences, ≈3.10 h of audio, 85.2 MB total (≈2.9 MB average per article).
- **Voice identity:** Piper `en_US-joe-medium` (single speaker, medium quality, 22.05 kHz; dataset CC0, OHF-Voice/voice-datasets; Piper model card at `rhasspy/piper-voices`). Editorial settings: `length_scale 1.06`, `noise_scale 0.5`, `noise_w_scale 0.8`, 260 ms pause between sentences, 180 ms lead-in. No Mattia Ciuni voice clone was created, evaluated or used; that requires explicit founder consent and voice rights first. The initial `en_US-ryan-medium` test model was rejected because its dataset is CC BY-NC-SA 4.0 (non-commercial) and was replaced before the final archive generation.
- **AI disclosure:** player text, spoken episode metadata (ID3 comment), manifest `disclosure`, podcast descriptions and JSON-LD `creditText` all state AI-generated narration.
- **Language:** all existing published articles are English (localized routes `/it`, `/fr`, `/es`, `/de` currently render the same English article text), so narration is `en` and the player UI labels are localized in all five site languages. Language-specific podcast feeds exist for en/it/fr/es/de.

## 2. Pipeline and automation

```
Article (lib/posts.ts + CMS merge)
  → speech-ready text (links/emphasis stripped, symbols/numbers/acronyms expanded,
    pronunciation lexicon for Ciuni/ToMinds/API, headings/lists/quotes included,
    navigation/metadata/decorative content excluded, code blocks announced not read raw)
  → Piper neural TTS per sentence (local, no network, no API key)
  → WAV join with exact sample timestamps per sentence
  → MP3 64 kbps mono 24 kHz (ID3 title/artist/album/AI disclosure)
  → real 72-bucket RMS waveform
  → quality validation (duration, timings, sizes, waveform, disclosure, language)
  → content/audio/manifest.json + public/audio/<slug>/<hash>.mp3
```

- **Script:** `scripts/gen-audio.mts` + `scripts/piper_synth.py`.
- **Incremental:** SHA-256 content hash over pipeline version + slug + title + speech sentences + voice model + voice config. Unchanged articles are skipped; changed articles regenerate and old hash files for that slug are removed.
- **Commands:** `npm run audio:generate` (incremental), `npm run audio:generate -- --force`, `--only=<slug>`, `--check` (publish gate).
- **Publishing gate:** `prebuild` runs `tsx scripts/gen-audio.mts --check`. A new or edited published article without matching audio fails the build. The quality gate checks: every post has an episode; hash matches current content; title/language match; sentence count and monotonic timings within duration; 72 valid non-empty waveform buckets; MP3 exists, >4 KB, size matches manifest; AI disclosure present; no orphan episodes.
- **Voice model setup (editorial machine only):** `python -m pip install --user piper-tts`; download `en_US-joe-medium.onnx` and `.onnx.json` from `https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_US/joe/medium`; set `PIPER_VOICE` or place in `%TEMP%/piper-voices/` or `~/.cache/piper-voices/`. The browser never loads Piper, ONNX runtime models or a neural voice: it only plays committed MP3 files.

## 3. Architecture and benchmark

Measured on the editorial machine (16 logical cores, Windows, 2026-12-28) from the real `en_US-joe-medium` sample (14.99 s of speech, 661,036-byte WAV):

| Option | Quality / identity | Generation cost | Runtime cost | Transfer size | Latency / behaviour | Decision |
|---|---|---|---|---|---|---|
| **Build-time Piper neural TTS → MP3** | Consistent single editorial voice, natural prosody, deterministic for every reader | Local, free, ≈0.03 RTF on the Joe sample (0.5 s for 14.99 s audio, 0.49 s model load, single process; the earlier ryan sample was ≈0.16 RTF); full archive built in ≈8 min with 7 parallel workers | Zero model runtime in browser; native `<audio>` only | MP3 64 kbps: 64.4 kbps measured, 120,621 B for 14.99 s (≈0.48 MB/min) | Instant start with HTTP range; no per-visit inference; low memory/battery | **Chosen primary** |
| Native browser SpeechSynthesis | Depends on OS voices; inconsistent across devices, no stable editorial identity | Free | Engine bundled with OS; low | 0 B | No reliable seek/duration, sentence timestamps or background lock-screen controls; flaky offline | Optional fallback on audio load failure (`Use browser voice`), with real utterance timings |
| Local neural TTS in browser (Kokoro / ONNX Runtime Web / WebAssembly / WebGPU) | Good neural quality; voice varies by model | Free | Needs runtime + model transfer/download or per-visit synthesis; CPU/GPU memory and battery cost; large bundle risk | Tens–hundreds of MB model (or streaming cache) | First-use download and synthesis latency; not needed for 29 static articles | Rejected for the editorial archive; keep existing ONNX runtime only for Living Mind retrieval |
| Piper inference in browser/WASM | Same family as chosen | Free | WASM model + runtime shipped to every reader; duplicated synthesis | Model + runtime | Repeat cost per reader/visit | Rejected: build-time generation avoids it |
| Paid cloud TTS API | Excellent, many voices | Recurring per-character cost + external text transfer | API latency | Same MP3 | External dependency, privacy and cost | Rejected: local solution meets quality |

**Encoding benchmark (earlier ryan sample, 12.9 s; same MP3 encoder settings as the served format, Joe sample measured 120,621 B at 64.4 kbps / 0.12 s encode):**

| Format | Size (12.9 s) | Effective bitrate | Encode time | Compatibility | Decision |
|---|---|---|---|---|---|
| WAV PCM 22.05 kHz | 568,876 B | 352.8 kbps | — | Universal but huge | Source only, not served |
| **MP3 64 kbps mono 24 kHz** | **103,917 B** (Joe: 120,621 B for 14.99 s) | **64.5 kbps** | 0.25 s (Joe: 0.12 s) | Universal: all browsers `HTMLAudioElement`, podcast apps, RSS enclosure `audio/mpeg` | **Served format** |
| MP3 96 kbps | 155,853 B | 96.7 kbps | 0.10 s | Universal | Unnecessary for mono speech |
| Opus 32 kbps | 56,235 B | 34.9 kbps | 0.23 s | Good in modern browsers, weak in older Safari/podcast directories and `HTMLAudioElement` support in some platforms | Evaluated, not chosen as primary |
| AAC 64 kbps | 114,076 B | 70.8 kbps | 0.21 s | Good Apple/podcast support | Evaluated; larger than MP3 here, adds second encoding |

Chosen trade-off: MP3 is ≈2× larger than Opus in theory but plays everywhere natively, supports byte-range streaming on static hosting, works on lock screens and feeds, and needs no JavaScript decoder.

## 4. Player, read-along, and continuous listening

- **One shared engine:** `lib/audio-store.ts` owns one `HTMLAudioElement` created lazily on the client with `preload="none"`; no autoplay, no pre-download of audio until the user presses play. All UIs subscribe through `useSyncExternalStore`; only one article can play at once and playing article audio pauses other `<audio>`/`<video>` elements.
- **Inline player:** `components/EditorialAudio.tsx` exports `ArticleAudioPlayer`, mounted after the article title. Controls: play/pause, real waveform/seek timeline (native range input over the canvas), elapsed/actual duration from metadata, speed 0.75×–2×, ±15 s, resume position, save, explicit offline download, read-along toggle, AI disclosure. Keyboard accessible; native controls.
- **Waveform:** canvas of square microdots only, drawn from the manifest's 72 real RMS buckets; color interpolates only the approved Heaven Blue palette (Ice/Heaven/Sky/Azure/Deep), light/dark aware; played columns follow actual playback progress; no fabricated motion. Reduced motion preference keeps it static.
- **Persistent dock:** mounted once in the root layout, collapsed launcher at bottom-left, dock bottom-center with expand/minimise/close; positioned above the existing analytics consent banner to avoid overlapping controls. Expanded panel: full transport, autoplay toggle, follow-text toggle, sleep timer (off / 10–60 min / end of article), editable queue (play, move up/down, remove), archive filtered by category/topic/language with "Listen all" and "Latest articles", saved list, listening history with resume, offline storage management (usage/quota, remove, delete all). Optional estimated remaining listening time accounts for current article plus queue and speed.
- **Read-along:** sentence timestamps come from per-sentence synthesis sample counts. The article DOM carries `data-audio-block` markers; the player locates the real sentence text in rendered text nodes (robust to links/bold), highlights it via CSS Custom Highlight API with a block-marker fallback, and auto-scrolls only when the optional "Follow the text" toggle is on. Selecting text in a paragraph exposes a "Play from here" button that seeks to the matching sentence; selection is keyboard reachable and works without changing reading layout when inactive.
- **Media Session API:** metadata (title, author, album, original Heaven Blue dot OG artwork) and handlers for play/pause/stop/seek/±15 s/next/previous/seekto plus position state. Best-effort; guarded for unsupported browsers.
- **Continuous playback:** autoplay advances through the editable queue after explicit play; queue persists locally; previous/next article; replay/resume. Playback persists across SPA navigation because the audio element lives in the root layout. A hard page reload cannot keep sound playing in a static export; the dock restores the article position and offers Resume.
- **Audio focus with Personal Mind:** starting article audio cancels `speechSynthesis` and pauses other media; a watchdog pauses article narration if Mind's SpeechSynthesis starts speaking (browser-level audio focus). The protected Living Mind source was not modified.
- **Local-first / privacy:** no account, no remote database, no microphone, no editorial-audio analytics or tracking. Preferences, positions, saved list, queue and history are in `localStorage` (`tominds-audio-*`). Offline downloads are explicit only: fetch on click → Cache API `tominds-editorial-audio-v1` → blob URL playback; storage can be deleted from the dock. `public/sw.js` was not edited (protected Living Mind file with a known trailing `EOF` defect).
- **Performance:** audio is static files under `public/audio/`; `public/_headers` adds immutable one-year cache and `Accept-Ranges: bytes`; MP3s are lazy (`preload="none"`), never fetched before play; the dock loads no third-party library and the existing static site bundle gains no audio engine. Fonts/typography remain conventional; no heavy container/shadows; dark/light and reduced-motion respected.
- **SEO/accessibility:** full article HTML remains primary and unchanged; AudioObject JSON-LD added to BlogPosting `audio` and `associatedMedia` with `contentUrl`, `encodingFormat`, ISO 8601 `duration`, `inLanguage`, `uploadDate`, `thumbnailUrl`, `isAccessibleForFree`, `creditText`; one `<link rel="alternate" type="application/rss+xml" href="/podcast.xml">` on every page; native buttons/range/selects with labels, visible focus rings, `aria-live` error region.

## 5. Podcast distribution

- `lib/podcast.ts` builds valid RSS 2.0 + iTunes + `content:encoded` feeds from the manifest: title, author, description with AI disclosure, publication date, MP3 enclosure with byte length, `itunes:duration` (H:MM:SS), language, stable GUID `urn:tominds:editorial-audio:<slug>`, canonical article URL, channel/episode Heaven Blue dot artwork (`/og.png` and `/thoughts/<slug>/og.png`), explicit=false, categories Society & Culture / Technology.
- Routes: `/podcast.xml` (master, English), `/podcast/en.xml`, `/podcast/it.xml`, `/podcast/fr.xml`, `/podcast/es.xml`, `/podcast/de.xml`.
- No feed was submitted to Apple Podcasts, Spotify or any external platform; that needs founder approval.

## 6. Files

| File | Role |
|---|---|
| `scripts/gen-audio.mts`, `scripts/piper_synth.py` | Incremental generation, timestamps, waveform, manifest, quality gate |
| `content/audio/manifest.json` | Committed editorial audio manifest (29 episodes) |
| `public/audio/<slug>/<hash>.mp3` | Committed spoken editions, content-hash filenames |
| `lib/audio.ts`, `lib/audio-ui.ts`, `lib/audio-store.ts` | Manifest access, localized labels, single shared player store |
| `components/EditorialAudio.tsx` | Inline player, microdot waveform, read-along/selection, persistent dock/library |
| `app/thoughts/[slug]/page.tsx`, `app/[locale]/thoughts/[slug]/page.tsx` | Inline player placement, block markers, AudioObject JSON-LD (localized route reuses the same BlogPost) |
| `app/layout.tsx` | Persistent dock mount, RSS alternate link |
| `lib/podcast.ts`, `app/podcast.xml/route.ts`, `app/podcast/<lang>.xml/route.ts` | Podcast RSS feeds |
| `package.json` | `audio:generate`, `audio:check`, `test:audio`; prebuild quality gate |
| `public/_headers` | `/audio/*` immutable cache + Accept-Ranges |
| `scripts/test-audio.mjs` | Focused pipeline/player/feed/range test |

## 7. Validation (real results)

- `npx tsc --noEmit`: exit 0.
- `npx tsx scripts/gen-audio.mts --check`: PASS, 29/29 articles, ≈3.10 h, voice `en_US-joe-medium`.
- `node scripts/test-audio.mjs http://localhost:3001`: 276 passed, 0 failed (manifest/assets, transcript metadata, waveform/timestamps, AI disclosure, inline player, localized player labels, AudioObject JSON-LD, archive coverage, HTTP Range 206 with `Content-Range` and 1024 bytes, all six podcast feeds with 29 items and required fields, no autoplay).
- Playwright headless on `/thoughts/money-layer-for-ai-agents/`: 16/16 checks, 0 console/page errors — waveform canvas draws real microdots, play switches to pause, dock appears and advances elapsed time, Media Session metadata set, sentence highlight + active block, speed persisted, expanded archive lists episodes, queue populated, offline tab controls, history position stored, "Play from here" appears on text selection, no runtime errors.
- Localhost `http://localhost:3001` kept running (dev server started with `npx next dev -p 3001 --webpack`).

## 8. Known limits and next steps

- Pronunciation validation is automated for text normalisation, not human listening for every name; founder review of one or two episodes is recommended before public podcast submission. Names other than the small lexicon rely on espeak/piper pronunciation.
- Only English publications exist today; if translated articles are published, add per-language text + voice models and per-language manifest episodes (feed routes and UI are already language-aware).
- Browser narration fallback is available on audio load failure; it uses OS voices and is not the editorial voice.
- Offline playback uses Cache API + blob URL without Service Worker fetch interception; hard offline navigations still need network for HTML (existing protected SW not modified). Explicitly downloaded audio plays offline in the open app session.
- No audio has been regenerated for future articles yet: publishing a new article requires running `npm run audio:generate` on the editorial machine; the prebuild gate blocks publication until it is done.
- Suggested future checks: real-device Safari/iOS lock-screen test, founder listening review, Spotify/Apple submission after approval.
