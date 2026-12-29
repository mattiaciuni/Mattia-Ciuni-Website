# Editorial review record: Wave 002 (2026-12-29)

Private record. Do not publish. Four articles written, reviewed and queued as 2027-01-11 18:00 through 2027-01-12 15:00 Europe/Rome. Sources read 2026-12-29. Review is an AI editorial pass with a separate second-pass verification checklist; no founder approval is claimed.

## TM-050: What a Citation Should Actually Prove
- Slug: `what-a-citation-should-actually-prove` · Canonical: https://mattiaciuni.com/thoughts/what-a-citation-should-actually-prove/ · Words: 1527 · Description: 132 chars
- Thesis: a citation should establish that a specific source supports a specific sentence in a stated scope; a link alone proves much less.
- Contribution: a four-field citation record (source, locator, support, scope) and a concrete reading test.
- Strongest countercase: scholarship relies on citation conventions and expert readers; mandatory locators would make prose unreadable. Answered by keeping the record out of the prose while making it checkable.
- Claims ledger:
  - Simkin & Roychowdhury estimate about 20% of citers read the original; explicitly a stochastic-model estimate: "Read before you cite!", arXiv:cond-mat/0212043 / Complex Systems 14 (2003) 269-274, https://arxiv.org/abs/cond-mat/0212043, read 2026-12-29. Status EXTERNAL, with the estimate's model-based nature stated.
  - PROV-O Recommendation 30 April 2013; Entity, Activity, Agent and provenance relations: https://www.w3.org/TR/prov-o/, read 2026-12-29. Status EXTERNAL.
  - Verifiable Credentials Data Model 2.0: verifiability does not imply truth: https://www.w3.org/TR/vc-data-model-2.0/, read 2026-12-29. Status EXTERNAL.
  - RAGAS faithfulness definition: https://arxiv.org/abs/2309.15217, read 2026-12-29. Status EXTERNAL.
  - Statements that citation precision/recall are evaluation terms are conceptual, not presented as a quoted study. Status ANALYSIS.
- Internal links: `/thoughts/what-makes-an-answer-useful/#evidence-has-to-support-the-actual-claim`, `/thoughts/how-to-compare-conflicting-sources/`, `/thoughts/how-to-define-a-grounded-retrieval-test-fixture/`, `/notes/the-agentic-economy-is-a-trust-problem/`.
- Visuals: deterministic og/cover/illustration PNG under `public/thoughts/what-a-citation-should-actually-prove/` + 800px webp derivatives.
- Aristal test: 20% figure is presented as an estimate with a caveat, not a fact; no claim about shipped Anyone features. PASS.
- Score: thesis 18/20; research 23/25; depth 14/15; counterarguments 9/10; craft 9/10; intent/SEO/graph 9/10; visual/metadata 8/10 = 90/100.
- Gate: PASS (scheduled)

## TM-141: One Shared Model Is Not One Model per Person
- Slug: `one-shared-model-is-not-one-model-per-person` · Canonical: https://mattiaciuni.com/thoughts/one-shared-model-is-not-one-model-per-person/ · Words: 1574 · Description: 133 chars
- Thesis: personalization is a stack of separate layers (context, adaptation, policy, audit) around a shared base model; "a model per person" often conflates the layers.
- Contribution: a six-layer architecture and the verification claims each layer must support.
- Strongest countercase: a truly separate local model may capture taste better and satisfy edge-only privacy. Answered by accepting local weights as a valid deployment while rejecting the slogan as a description of centralized systems.
- Claims ledger:
  - LoRA freezes pretrained weights, injects trainable low-rank matrices, and in the GPT-3 175B comparison reduced trainable parameters 10,000x and GPU memory 3x with no extra inference latency: Hu et al., https://arxiv.org/abs/2106.09685, read 2026-12-29. Status EXTERNAL.
  - Federated learning uses iterative model averaging over client-local updates: McMahan et al., https://arxiv.org/abs/1602.05629, read 2026-12-29. Status EXTERNAL.
  - GDPR data minimisation and data-subject rights (access, erasure, portability): Regulation (EU) 2016/679, https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/, read 2026-12-29. Status EXTERNAL.
  - Claim that model updates can leak information is stated cautiously as a known research concern, not a quantified result. Status QUALIFIED.
  - Anyone in development. Status BUILD.
- Internal links: `/thoughts/who-owns-a-digital-intelligence/`, `/thoughts/how-to-define-a-grounded-retrieval-test-fixture/`, `/thoughts/what-makes-a-mind-more-than-a-profile/#a-representation-must-not-impersonate-its-subject`, `/notes/the-agentic-economy-is-a-trust-problem/`.
- Visuals: deterministic og/cover/illustration PNG under `public/thoughts/one-shared-model-is-not-one-model-per-person/` + 800px webp derivatives.
- Aristal test: LoRA numbers match the abstract; no claim that federated learning guarantees privacy; no implementation claim. PASS.
- Score: thesis 19/20; research 23/25; depth 14/15; counterarguments 9/10; craft 9/10; intent/SEO/graph 9/10; visual/metadata 8/10 = 91/100.
- Gate: PASS (scheduled)

## TM-161: Why Incentive Systems Attract Farming
- Slug: `why-incentive-systems-attract-farming` · Canonical: https://mattiaciuni.com/thoughts/why-incentive-systems-attract-farming/ · Words: 1520 · Description: 119 chars
- Thesis: farming is the reward specification working as written; the design question is the cost of verification relative to the reward.
- Contribution: a four-column reward audit table and practical verification responses.
- Strongest countercase: strict verification can kill early supply and harm honest newcomers. Answered by matching reward to verifiable evidence at each stage rather than opening the gate blindly.
- Claims ledger:
  - Without a logically centralized identity authority, Sybil attacks are always possible except under extreme and unrealistic assumptions (resource parity and coordination): Douceur, "The Sybil Attack" (2002), https://link.springer.com/chapter/10.1007/3-540-45748-8_24, read 2026-12-29. Status EXTERNAL.
  - Dataset of 193,701 addresses including 23,240 labelled Sybil addresses used to evaluate detection in blockchain airdrops: Liu et al., arXiv:2505.09313 (IEEE ICBC 2025), https://arxiv.org/abs/2505.09313, read 2026-12-29. Status EXTERNAL.
  - The reward-table example and the two-person farming/cheating contrast are hypothetical illustrations. Status ILLUSTRATION.
- Internal links: `/thoughts/how-verified-outcomes-could-shape-pricing/#the-moment-a-metric-becomes-a-target`, `/notes/on-boring-systems/`.
- Visuals: deterministic og/cover/illustration PNG under `public/thoughts/why-incentive-systems-attract-farming/` + 800px webp derivatives.
- Aristal test: no accusation against any named project; no claim that the detection paper proves prevalence across the ecosystem; no invented statistics. PASS.
- Score: thesis 18/20; research 23/25; depth 14/15; counterarguments 9/10; craft 9/10; intent/SEO/graph 9/10; visual/metadata 8/10 = 90/100.
- Gate: PASS (scheduled)

## TM-231: How to Make a Founder Memo That Survives Disagreement
- Slug: `how-to-make-a-founder-memo-that-survives-disagreement` · Canonical: https://mattiaciuni.com/thoughts/how-to-make-a-founder-memo-that-survives-disagreement/ · Words: 1479 · Description: 144 chars
- Thesis: a founder memo is a decision record whose value is highest when people disagree; it must contain the assumptions, countercase, falsifiers, dissent and review date.
- Contribution: a seven-section template, a one-way/two-way door test and a worked hypothetical comparison.
- Strongest countercase: memo culture slows startups and can turn dissent into political risk. Answered by limiting the full format to consequential or contested decisions and keeping the culture accountable.
- Claims ledger:
  - "Disagree and commit", the warning that being "worn down" is a bad decision process, quick escalation for true misalignment, and reversible two-way doors: Amazon 2016 Letter to Shareholders, SEC exhibit 99.1, https://www.sec.gov/Archives/edgar/data/1018724/000119312517120198/d373368dex991.htm, read 2026-12-29. Status EXTERNAL.
  - The enterprise pilot memo comparison is hypothetical. Status ILLUSTRATION.
- Internal links: `/thoughts/conviction-vs-certainty/`, `/thoughts/building-in-public-with-evidence/`, `/thoughts/why-im-building-anyone/#what-would-prove-the-thesis-wrong`, `/notes/what-interviews-teach-me-about-people-and-my-own-company/`.
- Visuals: deterministic og/cover/illustration PNG under `public/thoughts/how-to-make-a-founder-memo-that-survives-disagreement/` + 800px webp derivatives.
- Aristal test: Bezos claims are tied to the primary filing; no invented personal founder experience; no promise of business outcomes. PASS.
- Score: thesis 18/20; research 22/25; depth 15/15; counterarguments 9/10; craft 9/10; intent/SEO/graph 9/10; visual/metadata 8/10 = 90/100.
- Gate: PASS (scheduled)
