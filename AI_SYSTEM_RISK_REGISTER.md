# AI System Risk Register

## System: Personal Mind (SiteRagChat)
- Type: RAG-based Q&A over published site content
- Risk level: Low (informational only)
- Risks:
  - Hallucination: mitigated by RAG grounding in published content
  - Misrepresentation: mitigated by AI disclosure
  - Data leakage: conversations stored locally only
  - Prompt injection: input sanitized, no tool execution
- Controls: AI disclosure, local storage, input validation, no external data transfer

## System: Generated illustrations
- Type: Deterministic dot-field rendering
- Risk level: Very low
- No personal data involved

## Prohibited uses (not implemented)
- Employment candidate ranking
- Credit scoring
- Automated decision-making
- Emotional dependency mechanisms
