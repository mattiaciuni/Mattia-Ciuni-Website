# Protocol Compatibility Matrix

| Client / protocol | Status | Evidence / notes |
| --- | --- | --- |
| Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`) | Verified locally | `official-sdk` suite: initialize, tools/list, callTool, resources, prompts, errors |
| Raw HTTP / JSON-RPC 2.0 client (curl/fetch) | Verified locally | 209 protocol cases: negotiation, notifications 202, 405 GET SSE/DELETE, CORS, 406/413/415/429, errors |
| MCP Inspector | Verified at protocol level; UI not run in this session | Endpoint is Streamable HTTP, stateless, no SSE stream |
| REST API `/api/v1` | Verified locally | 27 REST cases, OpenAPI 3.1 contract, ETags, pagination, errors |
| A2A `/a2a` + agent card | Verified locally | 15 cases, v0.3.0, honest capabilities (`streaming: false`) |
| SPARQL `/sparql` | Verified locally | 20 cases (ASK, SELECT, CONSTRUCT, JSON/CSV/TSV/Turtle/N-Triples) |
| WebFinger | Verified locally | 9 cases, dynamic descriptor, rel filtering, 404/400/405 |
| MCP Python SDK | Not tested | Not installed in this workspace |
| ChatGPT | Blocked | Requires deployment + domain verification + connection; not executed in this session |
| Codex | Configuration required | Remote HTTP or `node scripts/mcp-stdio.mjs` stdio bridge |
| Claude Code | Configuration required | `claude mcp add --transport http mattia-ciuni https://mattiaciuni.com/mcp` |
| Cursor | Configuration required | `mcpServers` URL entry |
| VS Code | Configuration required | `.vscode/mcp.json` HTTP server entry |
| OpenCode / Freebuff | Not tested | Use remote HTTP or stdio bridge if supported |
| Generic HTTP/JSON-RPC | Verified locally | Same conformance cases as raw client |

Status vocabulary: Verified locally = exercised against the local Cloudflare Pages runtime in this session. Configuration required = endpoint/protocol is compatible, client-side setup is needed. Blocked = depends on deployment or external portal. Not tested = no client available in this environment.
