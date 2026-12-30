export type VisitorKind =
  | "declared-ai-agent"
  | "known-ai-agent"
  | "automation-browser"
  | "unattested-browser";

export interface VisitorClassification {
  kind: VisitorKind;
  label: string;
  signal: string;
  confidence: "high" | "medium" | "none";
  limitation: string;
}

const DECLARED_HEADERS = ["x-agent-id", "x-agent-name", "x-ai-agent", "x-agent-intent"];

const AI_AGENTS =
  /(GPTBot|OAI-SearchBot|ChatGPT-User|ChatGPT|ClaudeBot|Claude-User|anthropic-ai|PerplexityBot|Perplexity-User|Google-Extended|Gemini|Copilot|CCBot|Bytespider|Amazonbot|Applebot-Extended|meta-externalagent|Diffbot|cohere-ai|AI2Bot|YouBot|PhindBot|DuckAssistBot|Skydive)/i;

const AUTOMATION_BROWSERS =
  /(HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|WebDriver|webdriver)/i;

/**
 * Classifies the caller from explicit protocol signals and request headers.
 *
 * A normal browser user agent is reported as `unattested-browser`, not
 * `human`: a desktop agent such as OpenAI Skydive can operate inside the
 * person's real browser with their normal user agent and device fingerprint.
 * Passive signals cannot tell that apart from a human. A truthful distinction
 * needs an explicit declaration or a cryptographic attestation (for example
 * HTTP Message Signatures / Web Bot Auth), or a step-up webauthn challenge
 * before a sensitive action.
 */
export function classifyVisitor(request: Request): VisitorClassification {
  for (const header of DECLARED_HEADERS) {
    const value = request.headers.get(header)?.trim();
    if (value) {
      return {
        kind: "declared-ai-agent",
        label: value.slice(0, 120),
        signal: `header:${header}`,
        confidence: "high",
        limitation: "The declaration is self-reported; it identifies the caller only when the caller is honest or signed.",
      };
    }
  }

  const userAgent = request.headers.get("user-agent") || "";
  const aiMatch = userAgent.match(AI_AGENTS)?.[0];
  if (aiMatch) {
    return {
      kind: "known-ai-agent",
      label: aiMatch,
      signal: "user-agent",
      confidence: "high",
      limitation: "A user agent can be changed by any client; it is a useful signal, not proof.",
    };
  }

  const automationMatch = userAgent.match(AUTOMATION_BROWSERS)?.[0];
  if (automationMatch) {
    return {
      kind: "automation-browser",
      label: automationMatch,
      signal: "user-agent",
      confidence: "medium",
      limitation: "Automation frameworks can hide this marker; a normal user agent does not prove a human.",
    };
  }

  return {
    kind: "unattested-browser",
    label: "browser",
    signal: "no-declaration",
    confidence: "none",
    limitation:
      "Cannot distinguish a human from an agent controlling a real browser, including OpenAI Skydive. Require an explicit agent declaration or a webauthn step-up for sensitive actions.",
  };
}
