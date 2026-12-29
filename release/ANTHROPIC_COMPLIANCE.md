# Anthropic / Claude MCP Connector Compliance

Date: 2026-12-29. Applies to using the same remote MCP server (`https://mattiaciuni.com/mcp`) with Claude and Anthropic-compatible MCP clients. This is a local readiness document, not an Anthropic approval.

| Requirement / expectation | Status | Evidence |
| --- | --- | --- |
| Remote MCP over Streamable HTTP | PASS | `functions/mcp.ts` stateless POST JSON-RPC; 209 protocol tests |
| Standard MCP initialization and protocol versions | PASS | 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05 negotiated |
| Tool discovery with strict schemas and annotations | PASS | 12 tools, `readOnlyHint: true`, `destructiveHint: false`, `openWorldHint: false` |
| Resources and prompts | PASS | 5 resources, 2 templates, 4 prompts verified |
| No hidden side effects / read-only | PASS | no outbound or write tools; no user data storage |
| HTTPS and no auth requirement | PASS | anonymous read-only by design; no OAuth server claimed |
| Privacy and data policy publicly accessible | PASS locally, deployment required | `/privacy/`, `/terms/`, `/support/` |
| Safe errors and bounded inputs | PASS | 64 KiB body cap, rate limit, strict validation, safe errors |
| OpenAI/Anthropic impersonation or endorsement | PASS | no endorsement claims; plugin is a personal publisher integration |
| Claude client connectivity | Configuration required | Add custom connector URL `https://mattiaciuni.com/mcp` in Claude settings (if available on the account), or use `node scripts/mcp-stdio.mjs` |
| Official Anthropic directory submission | NOT STARTED | Requires Anthropic account/directory access and human submission |

## Notes

- No Anthropic-specific authentication or API keys are required because the server is public read-only.
- End-to-end Claude testing was not executed in this session (no Claude client available here). Protocol-level compatibility is covered by the official MCP TypeScript SDK and raw conformance suite.
- Do not submit to any directory on Mattia's behalf; the human publisher must complete identity and directory steps.
