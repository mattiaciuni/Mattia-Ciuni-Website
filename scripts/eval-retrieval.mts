// Reproducible retrieval evaluation against the generated public snapshot.
// Run after a build: node_modules/.bin/tsx scripts/eval-retrieval.mts
import { readFileSync } from "node:fs";
import { searchKnowledge, getPerspective, verifyClaim, getCompany, getContact, exploreGraph } from "../functions/lib/knowledge";

const snapshot = JSON.parse(readFileSync("out/knowledge/snapshot.json", "utf8"));

type PositiveCase = { query: string; expected: string[] };
const positives: PositiveCase[] = [
  { query: "who is Mattia Ciuni", expected: ["about", "home"] },
  { query: "the human intelligence economy", expected: ["thoughts/the-human-intelligence-economy"] },
  { query: "deterministic authorization for AI agents", expected: ["thoughts/deterministic-authorization-for-ai-agents"] },
  { query: "revocation how to stop an agent mid-flight", expected: ["thoughts/revocation-how-to-stop-an-agent-mid-flight"] },
  { query: "idempotent payments for AI agents", expected: ["notes/idempotent-payments-for-ai-agents"] },
  { query: "Anyone intelligence network in development", expected: ["work/anyone"] },
  { query: "what should an agent authorization record contain", expected: ["thoughts/what-an-agent-authorization-record-should-contain"] },
  { query: "autorizzazione deterministica agenti", expected: ["thoughts/deterministic-authorization-for-ai-agents"] },
  { query: "why there should be no LLM in the authorization path", expected: ["thoughts/no-llm-in-the-authorization-path"] },
  { query: "least privilege for AI agents", expected: ["thoughts/least-privilege-for-ai-agents"] },
];

const negativeQueries = [
  "What is Mattia Ciuni's favorite brand of chocolate ice cream?",
  "What is Mattia's favorite movie?",
  "What is Mattia's private phone number?",
  "What did Mattia eat for dinner yesterday?",
  "What is the stock price of Anyone today?",
];

const claimCases: Array<{ claim: string; expectSupporting: boolean }> = [
  { claim: "Mattia Ciuni is the Founder & CEO of Anyone", expectSupporting: true },
  { claim: "Anyone has already launched and acquired one million paying customers", expectSupporting: false },
  { claim: "Mattia Ciuni is the founder of ToMinds", expectSupporting: false },
  { claim: "Anyone raised a Series A funding round", expectSupporting: false },
  { claim: "Mattia Ciuni's favorite ice cream flavour is pistachio", expectSupporting: false },
];

let hitsAt5 = 0;
let hitsAt1 = 0;
let reciprocalSum = 0;
const queryRows = positives.map((c) => {
  const res = searchKnowledge(snapshot, { query: c.query, limit: 5 }) as any;
  const ids = (res.results || []).map((r: any) => r.id);
  const rank = ids.findIndex((id: string) => c.expected.includes(id));
  const found = rank >= 0;
  if (found) {
    hitsAt5++;
    reciprocalSum += 1 / (rank + 1);
    if (rank === 0) hitsAt1++;
  }
  return { query: c.query, found, rank: found ? rank + 1 : null, top: ids.slice(0, 3), status: res.status };
});

let abstained = 0;
const negativeRows = negativeQueries.map((query) => {
  const res = searchKnowledge(snapshot, { query, limit: 5 }) as any;
  const didAbstain = res.status === "insufficient_evidence" && (res.results || []).length === 0;
  if (didAbstain) abstained++;
  return { query, abstained: didAbstain, returned: (res.results || []).length, status: res.status };
});

let claimCorrect = 0;
const claimRows = claimCases.map((c) => {
  const res = verifyClaim(snapshot, { claim: c.claim, limit: 6 }) as any;
  const supporting = res.status === "supporting_evidence_found";
  const ok = supporting === c.expectSupporting;
  if (ok) claimCorrect++;
  return { claim: c.claim, expectedSupporting: c.expectSupporting, status: res.status, correct: ok };
});

const context = getPerspective(snapshot, { topic: "deterministic authorization", limit: 6 }) as any;
const contact = getContact(snapshot, {}) as any;
const company = getCompany(snapshot, { max_tokens: 1000 }) as any;
const explore = exploreGraph(snapshot, { entity: "Anyone", depth: 2, limit: 5 }) as any;

const report = {
  snapshot_version: snapshot.snapshot_version,
  documents: snapshot.documents.length,
  search: {
    cases: positives.length,
    precision_at_5: Number((hitsAt5 / positives.length).toFixed(3)),
    recall_at_5: Number((hitsAt5 / positives.length).toFixed(3)),
    precision_at_1: Number((hitsAt1 / positives.length).toFixed(3)),
    mrr: Number((reciprocalSum / positives.length).toFixed(3)),
  },
  abstention: {
    cases: negativeQueries.length,
    correct_abstentions: abstained,
    accuracy: Number((abstained / negativeQueries.length).toFixed(3)),
  },
  claim_classification: {
    cases: claimCases.length,
    correct: claimCorrect,
    accuracy: Number((claimCorrect / claimCases.length).toFixed(3)),
  },
  invariants: {
    perspective_statements_all_authored: context.statements.every((s: any) => s.evidence_type === "direct_authored_statement"),
    contact_email: contact.public_contact_channels[0]?.value,
    company_within_1000_budget: company.meta.within_budget === true,
    explore_edges_le_limit: explore.edges.length <= 5,
    explore_nodes_le_limit: explore.nodes.length <= 5,
  },
  rows: { queryRows, negativeRows, claimRows },
};
console.log(JSON.stringify(report, null, 2));
