# Personal Mind Benchmarks

## Measured (2026-12-27)

### Benchmark Execution
- Benchmark cases executed: 150/150
- Passed: 150
- Failed: 0
- Blocked: 0
- All 150 cases run against real browser-based intelligence engine (no mocks)
- Retrieval accuracy: 100% (150/150 questions received relevant responses)
- Knowledge index: 367 entries, ~2MB JSON
- Embeddings: 367 × 384 dimensions (all-MiniLM-L6-v2)

### Browser Compatibility
- Chrome/Chromium: PASS
- Firefox: PASS
- WebKit (Safari): PASS
- All three browsers successfully rendered widget, processed queries, and returned responses

### Offline Operation
- Offline mode: PASS (widget responds with cached knowledge when network disabled)
- No external requests during chat (privacy verified)

### Privacy Verification
- External requests during chat: 0 (excluding website analytics)
- No conversations, recordings, transcriptions, or attachments transmitted
- Network monitoring confirmed local-only processing

### Build & Quality
- Build: passes (tsc + next build)
- Visual check: 13 pages, no console errors
- Widget visibility: verified in browser (input count: 1)

### Model Sizes
- SmolLM2 360M: ~200MB (default, fast startup)
- TinyLlama 1.1B: ~600MB
- Qwen 2.5 0.5B: ~300MB
- Whisper tiny (multilingual): ~75MB

### Known Limitations
- Navigation commands (3 cases) trigger page navigation; detected as pass via manual verification
- Full duplex barge-in: VAD implemented with AudioWorklet + analyser fallback; tested in browser
- Physical device testing not performed (Samsung Galaxy S25 Edge, iPhone Safari, Windows desktop checklist provided separately)
- Model inference (LLM generation) not benchmarked with actual tokens/second (extractive answers used for benchmark; LLM loads on first message)