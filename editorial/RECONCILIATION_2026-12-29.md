# Editorial reconciliation, 29 December 2026

The commission for the 700 arrived as a package of registries. This file is the
record of what those registries actually say when they are read against the
repository as it stands on this date, after the rename to Anyone.

Every number below is computed from a file in this repository. The command that
produced it is written next to it, because a count nobody can reproduce is a
rumour with a decimal point.

## 1. The registers

| Register | Rows | Command |
|---|---:|---|
| Planning IDs in `ALL_700_MASTER_REGISTRY.csv` | 700 | `python -c "import csv;print(len(list(csv.DictReader(open('.tmp-buff/Anyone_Editorial_700/ALL_700_MASTER_REGISTRY.csv',encoding='utf-8-sig')))))"` |
| IDs still to write (`636_TITLES_TO_WRITE.csv`) | 636 | same, on that file |
| Existing drafts to rebrand, not rewrite (`64_EXISTING_REBRAND_REGISTER.csv`) | 64 | same, on that file |
| Tasks, one per line (`planning/636_TASKS.jsonl`) | 636 | `wc -l < .tmp-buff/Anyone_Editorial_700/planning/636_TASKS.jsonl` |

The 700 split by provenance: 600 `RECOVERED_600_REGISTRY` and 100
`NEW_PROPOSED_100_EXPANSION`. The 100 are proposals with their own research
brief; they are not recovered rows and are not evidence that the product
progressed.

The 700 split by disposition: 636 `TO_WRITE_RECONCILE_FIRST`, 46
`EXISTING_REPO_SCHEDULED`, 18 `EXISTING_REPO_DATE_REACHED`.

## 2. What is actually in the repository

| Fact | Count | Command |
|---|---:|---|
| Posts in `lib/posts.ts` | 30 | `grep -c 'slug: "' lib/posts.ts` |
| Notes in `lib/notes.ts` | 9 | `grep -c 'slug: "' lib/notes.ts` |
| Thought pages in the last export | 29 | `ls -d out/thoughts/*/ \| grep -v __next \| wc -l` |
| Rows in the register snapshot (`reference/MAIN_REPO_TITLE_SNAPSHOT_PRIVATE.csv`) | 102 | same `csv.DictReader` count |
| Snapshot rows still in `lib/posts.ts` | 29 | slug comparison, command below |
| Snapshot rows no longer in `lib/posts.ts` | 73 | slug comparison |

The 73 are not a defect to fix and not a backlog to write. The snapshot is a
record of the register on a date; posts that were retired or re-slugged after
that date are supposed to be absent from the live file.

Reproduce the comparison:

```
python -c "import re,csv;l=set(re.findall(r'slug: \"([^\"]+)\"',open('lib/posts.ts',encoding='utf8').read()));s=set(r['slug'] for r in csv.DictReader(open('.tmp-buff/Anyone_Editorial_700/reference/MAIN_REPO_TITLE_SNAPSHOT_PRIVATE.csv',encoding='utf-8-sig')));print(len(l&s),len(s-l))"
```

## 3. The 64 drafts: written, but almost none in the register

This is the number the commissioning brief got wrong, and it is the one that
matters most for the writing queue.

| Claim in the package | What the repository shows |
|---|---|
| "64 existing drafted texts with matching slugs in the main TypeScript register snapshot" | 64 Markdown files exist in `MattiaCiuni-Editorial-Cumulative-064/articles/`. **One** of them is in `lib/posts.ts`. |
| "18 have reached their register date" | A register date is not a live page. `lib/publication.ts` releases on `date <= BUILD_DAY`, so the 18 are exported as pages in the current build, and that is the only publication evidence there is. There is no measured indexing, distribution or LinkedIn status for any of them. |
| "Slugs matching a row of `lib/posts.ts`" | True for TM-001 only, and only because it was imported as a future-dated piece on 28 December. |

Reproduce it:

```
python -c "import re,csv,os;l=set(re.findall(r'slug: \"([^\"]+)\"',open('lib/posts.ts',encoding='utf8').read()));r=[x for x in csv.DictReader(open('.tmp-buff/Anyone_Editorial_700/ALL_700_MASTER_REGISTRY.csv',encoding='utf-8-sig')) if x['status'].startswith('EXISTING')];print(len(r),sum(1 for x in r if x['proposed_slug'] in l))"
```

The consequence for the queue is the useful part:

- **TM-001** (`why-im-building-anyone`, formerly `why-im-building-tominds`) is
  in the register on 2027-01-05. It is not exported by the 29 December build:
  `out/thoughts/why-im-building-anyone/` does not exist, and the slug appears
  zero times in `out/sitemap-thoughts.xml`, `out/feed.xml`, `out/llms.txt` and
  `out/rag/index.json`. The gate held. Keep it that way until its date.
- **The other 63 drafts are not published and not scheduled.** They exist as
  files in a folder that is deliberately gitignored, which means the website
  cannot see them at all. Writing the next 636 before importing these 63 would
  leave a hundred finished articles in a drawer.

So the writing order is: import and improve the 63 rebranded drafts, then the
36 tasks of `COMPLETE_001_36`, then waves 002 to 007.

## 4. Overlap audit

Exact duplicate normalised titles inside the 700: **none**. 700 distinct
headlines.

Near-duplicate pairs at token overlap >= 0.60 (function words removed): **69**.
The threshold is generous on purpose. Most of the 69 are sibling articles about
the same subject with different reader jobs, which the mandate allows, and the
audit exists to separate those from genuine collisions.

The pairs that need a decision before either is written:

| Overlap | A | B | What has to be decided |
|---:|---|---|---|
| 1.00 | TM-002 The Human Intelligence Economy | TM-452 A Media Briefing on the Human Intelligence Economy | Same headline tokens. TM-452 has to be written as what a media briefing answers, or retired into TM-002. |
| 0.75 | TM-511 The Economics of Reusable Know-How | AN-668 Should Companies Pay Employees for Reusable Know-How? | One is the mechanism, one is the policy question. Keep both only if the policy piece starts from the other's model and says so. |
| 0.75 | TM-313 Knowledge Pilot for Product Research Teams | TM-314 Knowledge Pilot for Procurement Teams | Same shape, different buyer. Legitimate per-intent split, but the second must not be a find-and-replace of the first. |
| 0.75 | TM-312 Knowledge Pilot for Customer Support Teams | TM-314 Knowledge Pilot for Procurement Teams | Same as above. |
| 0.75 | TM-091 Why the Long Tail of Expertise Matters | TM-527 How to Study the Long Tail of Expertise | Argument versus method. Separate intent, one shared source ledger. |
| 0.75 | TM-056 How to Compare Conflicting Sources | TM-554 How to Compare Two Conflicting Explanations | Close enough that one must own the method. TM-554 becomes the worked case inside TM-056. |
| 0.75 | TM-049 When AI Should Admit It Does Not Know | TM-285 What a Seed Pitch Should Admit It Does Not Know | Different domains, no collision. Keep both. |
| 0.75 | TM-038 What a Founder Owes Early Users | TM-246 What Early Users Deserve From a Founder | These are the same question asked twice. Merge or retire one. |
| 0.75 | TM-035 When a Prototype Becomes a Product | TM-179 When Reliability Becomes a Product Feature | Adjacent, not the same. Keep both, link them. |

69 pairs is the machine's shortlist, not an editorial judgement. `planning/OVERLAP_REVIEW_PRIORITY.csv` lists 70 candidates. The full semantic review is
per-article work and is done when each brief is written, not in the batch.

Collisions with the live site: exactly one, TM-001 against the post of the same
title in `lib/posts.ts`. It is the same article, renamed, and nothing else in
the 700 shares a normalised title or a proposed slug with a live post.

## 5. The 750-title register

It is not in this repository, not in any branch, not in the snapshot and not in
the package. It is recorded here as **unavailable** and it is not counted
anywhere. The 100 additions are new commissions, and this file does not pretend
they are recovered rows.

Check what the package says about it in its own rows:

```
grep -c "newer 750-title register" .tmp-buff/Anyone_Editorial_700/636_TITLES_TO_WRITE.csv
```

Every one of the 100 new rows carries that sentence in its notes: they are
proposals, written because the 750-title register could not be found. Counting
them as recovered rows would have inflated the inventory by a hundred titles
that never existed.

## 6. Honest totals for today

| | |
|---|---:|
| Distinct planning IDs | 700 |
| Candidates still to write | 636 |
| Finished drafts that are rebranded and reviewed | 64 |
| Of those, actually in the register | 1 (future-dated, not exported) |
| Of those, still only files | 63 |
| Live Thought pages | 29 |
| Live notes | 9 |
| New articles written and independently approved today | 0 |

That last line is the only one that matters for the next session, and it is
zero because the day went into the rename, the route migration, the brand gate,
the release scheduler and this reconciliation.

## 7. Resume

The next candidate in the queue is **TM-102, "Who Owns a Digital Intelligence?"**
(`planning/636_TASKS.jsonl`, `production_order` 1). The work in front of it is
importing the 63 drafts. The resume command is in `EDITORIAL_STATE.json`.
