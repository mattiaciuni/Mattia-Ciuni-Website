# Personal Mind Benchmarks

## Measured (2026-12-27)
- Knowledge index: 367 entries, ~2MB JSON
- Build: passes (tsc + next build)
- Visual check: 13 pages, no console errors
- Incremental collapsed widget JS: not yet measured

## To measure
- Model download size (TinyLlama 1.1B: ~600MB quantized)
- Whisper tiny.en: ~75MB
- Initialization time
- Time to first token
- Tokens per second
- Retrieval latency (BM25: <10ms expected)
- Speech recognition latency
- Speech synthesis latency
- Peak memory usage
- Browser compatibility

## Not yet benchmarked
- No actual LLM inference tested in browser
- No actual STT tested
- No offline behavior tested
- No network privacy test performed
EOF