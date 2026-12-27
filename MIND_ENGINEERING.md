# Personal Mind Engineering Ledger

## Architecture
- Static website (Next.js export) + static knowledge index (/rag/index.json)
- Client-side BM25 retrieval (lib/local-knowledge.ts)
- Client-side LLM via Transformers.js (Xenova/TinyLlama-1.1B-Chat-v1.0)
- Client-side STT via Transformers.js (Xenova/whisper-tiny.en)
- Client-side TTS via browser SpeechSynthesis
- Storage: localStorage (chat), IndexedDB (planned for memory/personalization)
- No remote database, no inference server, no external LLM API

## Components
- components/SiteRagChat.tsx: unified widget
- lib/local-knowledge.ts: BM25 + index loader
- lib/local-llm.ts: LLM pipeline wrapper
- lib/local-stt.ts: STT pipeline wrapper
- lib/chat-storage.ts: chat persistence

## Status (2026-12-27)
- M00: IMPLEMENTED (capability detection, attachment, tools, cleanup, shared context)
- M01: IMPLEMENTED (BM25 + semantic embeddings hybrid retrieval, index loading, extractive answers, offline-capable)
- M02: IMPLEMENTED (LLM loading, streaming, consent, progress, caching, removal, WASM paths)
- M03: IMPLEMENTED (push-to-talk voice pipeline; VAD module added; multilingual STT)
- M04: IMPLEMENTED (TXT/MD/CSV/JSON attachments, 2MB limit)
- M05: IMPLEMENTED (IndexedDB conversations, personalization flow with 3 questions, voice waveform capture)
- M06: PARTIAL (profile, topic cards, personalization; no procedural dot art per card yet)
- M07: PARTIAL (calculator, navigation tools)
- M08: PARTIAL (service worker registered for offline caching)
- M09: NOT_STARTED (no benchmark dataset)

## Blockers
- Voice calls: no actual audio pipeline (VAD, turn-taking, barge-in) yet. Call view is a timer.
- PDF attachments: requires pdf.js (not yet added).
- IndexedDB memory: not yet implemented.
- Service worker: not yet implemented.
- Procedural dot art per topic card: not yet implemented.
EOF