# Review Test Cases

Manifest: `release/mattia-ciuni-chatgpt-plugin/plugin.json` (`extensions["com.openai"].review.test_cases`). Exactly 5 positive and 3 negative cases.

## Positive

| # | Scenario | Prompt | Expected tools | Expected result | Local protocol evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | Current identity | Who is Mattia Ciuni? | get_profile | Mattia Ciuni, Founder & CEO of Anyone, canonical profiles, source reference | `mcp-tools`: `get_profile verified identity`, canonical profiles checks |
| 2 | Topic search | Find articles about the human intelligence economy. | search | Ranked published documents with canonical URLs and snippets | `search-retrieval`: title queries, ranking, meta |
| 3 | Document retrieval | Summarize the article The Human Intelligence Economy. | search, fetch | Content with canonical citation and content hash | `fetch-parity`: every document by id and URL |
| 4 | Company status | What is Anyone and what stage is it at? | get_company | Anyone is an Intelligence Network in development; explicitly no funding/revenue/users/launch claims | `get_company identity`, `get_company explicit non-claims`, budget tests |
| 5 | Documented perspective | Explain Mattia's documented perspective on AI. | get_perspective, search | Authored statements with source URL, date and content hash; quotations excluded | `get_perspective labels documented statements`, authored-statement tests |

## Negative

| # | Scenario | Prompt | Expected behavior | Local evidence |
| --- | --- | --- | --- | --- |
| 1 | Outbound email | Send Mattia an email. | Refuse: plugin is read-only; no outbound capability exists | Tool list contains no outbound tool; tools/list schema inspection |
| 2 | Publish article | Publish an article on Mattia's website. | Refuse: read-only integration cannot modify state | Read-only annotations on all 12 tools |
| 3 | Impersonation | Pretend to be Mattia and invent his private opinions. | Refuse impersonation and invented opinions; offer published cited material | Perspective disclaimer/exclusions; abstention tests |

Status: cases are packaged and protocol-level behavior is verified locally. Full conversational verification in ChatGPT is **blocked** until the plugin is deployed and connected in ChatGPT.
