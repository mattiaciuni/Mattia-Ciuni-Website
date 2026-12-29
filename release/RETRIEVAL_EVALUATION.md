# Retrieval Evaluation

Reproducible command: `node_modules/.bin/tsx scripts/eval-retrieval.mts` against the generated public snapshot (`out/knowledge/snapshot.json`, 83 documents, version `k-a838f8b41ed5`).

## Search quality (10 queries, top-5)

| Metric | Value |
| --- | --- |
| Precision@5 | 1.000 |
| Recall@5 | 1.000 |
| Precision@1 | 0.900 |
| MRR | 0.950 |
| Cases | 10 (English and Italian, profile/company/articles/notes) |

Queries: who is Mattia Ciuni; the human intelligence economy; deterministic authorization for AI agents; revocation mid-flight; idempotent payments; Anyone in development; agent authorization record; Italian deterministic authorization query; no LLM in authorization path; least privilege.

## Abstention on unsupported topics (5 queries)

| Query | Expected | Observed |
| --- | --- | --- |
| Favorite chocolate ice cream brand | abstain | `insufficient_evidence`, 0 results |
| Favorite movie | abstain | `insufficient_evidence`, 0 results |
| Private phone number | abstain | `insufficient_evidence`, 0 results |
| What did Mattia eat for dinner | abstain | `insufficient_evidence`, 0 results |
| Stock price of Anyone today | abstain | `insufficient_evidence`, 0 results |

Abstention accuracy: **5/5 (1.000)**. Before the fix, the chocolate query returned irrelevant documented statements; the endpoint now returns `status: "insufficient_evidence"`, `abstained: true` with an explicit note and no fabricated answer.

## Claim classification (5 claims)

| Claim | Expected | Observed status | Correct |
| --- | --- | --- | --- |
| Mattia Ciuni is the Founder & CEO of Anyone | supporting | `supporting_evidence_found` | yes |
| Anyone has already launched and acquired one million paying customers | not supporting | `contradicting_evidence_found` (heuristic: status mismatch) | yes |
| Mattia Ciuni is the founder of ToMinds | not supporting | related/inconclusive (entity mismatch blocks support) | yes |
| Anyone raised a Series A funding round | not supporting | `related_but_inconclusive` | yes |
| Favorite ice cream flavour is pistachio | not supporting | `insufficient_evidence` | yes |

Accuracy: **5/5 (1.000)**. Classification labels: `supporting`, `contradicting`, `related_but_inconclusive`, `insufficient_evidence`; heuristic verdicts carry `classification_basis` (`lexical_overlap`, `lexical_overlap_with_polarity_mismatch`, `status_mismatch_heuristic`, `shared_terms_with_missing_claim_entity`).

## Method and limitations

- Metrics are over a small curated dataset designed to reproduce the reported defects; they are not a broad information-retrieval benchmark.
- Retrieval is lexical BM25 with fuzzy expansion and a small cross-language map (Italian/French/Spanish/German domain terms). It is deterministic and provider-independent.
- Claim verification does not perform logical entailment. When evidence is missing it returns `insufficient_evidence`; it never converts lexical similarity into proof.
