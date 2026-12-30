import { classifyVisitor } from "../lib/visitor";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Accept, Content-Type, X-Agent-Id, X-Agent-Name, X-AI-Agent, X-Agent-Intent",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export const onRequest = async (context: { request: Request }): Promise<Response> => {
  const method = context.request.method.toUpperCase();
  if (method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (method !== "GET" && method !== "HEAD") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json; charset=utf-8", Allow: "GET, HEAD, OPTIONS" },
    });
  }

  const classification = classifyVisitor(context.request);
  const body = JSON.stringify(
    {
      visitor: classification,
      howToDeclare: "Send X-Agent-Id: <name> on the request, or declare identity through a signed agent attestation.",
      note: "A normal browser is reported as unattested, never as human. Stealth agents such as Skydive are indistinguishable by passive fingerprint.",
    },
    null,
    2,
  );
  return new Response(method === "HEAD" ? null : body, {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
};
