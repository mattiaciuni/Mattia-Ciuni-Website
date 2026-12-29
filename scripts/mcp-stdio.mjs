#!/usr/bin/env node
// Optional stdio bridge for MCP clients that cannot connect directly to a
// remote Streamable HTTP server.
//
//   node scripts/mcp-stdio.mjs
//   MCP_REMOTE_URL=https://mattiaciuni.com/mcp node scripts/mcp-stdio.mjs
//
// Requires the repository's dev dependencies (official MCP TypeScript SDK).
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const remoteUrl = process.env.MCP_REMOTE_URL || "https://mattiaciuni.com/mcp";

const client = new Client(
  { name: "mattiaciuni-stdio-bridge", version: "1.0.0" },
  { capabilities: {} },
);
await client.connect(new StreamableHTTPClientTransport(new URL(remoteUrl)));

const server = new Server(
  { name: "mattiaciuni-public-knowledge-bridge", version: "1.0.0" },
  { capabilities: { tools: {}, resources: {}, prompts: {} } },
);

server.setRequestHandler(ListToolsRequestSchema, async (request) => client.listTools(request.params));
server.setRequestHandler(CallToolRequestSchema, async (request) => client.callTool(request.params));
server.setRequestHandler(ListResourcesRequestSchema, async (request) => client.listResources(request.params));
server.setRequestHandler(ListResourceTemplatesRequestSchema, async (request) => client.listResourceTemplates(request.params));
server.setRequestHandler(ReadResourceRequestSchema, async (request) => client.readResource(request.params));
server.setRequestHandler(ListPromptsRequestSchema, async (request) => client.listPrompts(request.params));
server.setRequestHandler(GetPromptRequestSchema, async (request) => client.getPrompt(request.params));

await server.connect(new StdioServerTransport());
console.error(`[mcp-stdio] bridging stdio -> ${remoteUrl}`);
