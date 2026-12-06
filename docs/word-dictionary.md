# v0.21.1 — Master Dictionary & Vocabulary Classification (preview)

## Current deliverable
- data/word-ladder/editorial-seed.json: 1,149 unique original editorial entries, not an imported dictionary; 524 Bian (199 three-letter, 325 four-letter), 950 Ubay (506 four-letter, 262 five-letter, 182 six-letter). 325 entries shared.
- The approved/safe flags in this file mean provisional editorial selection only; no independent age/safety or lexical verification has been completed. Do not import this preview into production before review.
- The everyday/extended bands are editorial labels, not Pearson, CEFR, or corpus frequency measurements; frequency is null for the seed.
- auditDictionary validates structural properties and computes graph connectivity and unordered endpoint pairs with shortest distances 2–5 for Bian and 2–8 for Ubay. Counts are potential pairs, not a reviewed puzzle pool. Isolated entries can be legitimate words but are unusable as ladder endpoints.
- Targets remain 1,500–2,500 Bian and 8,000–15,000 Ubay; reassess targets after real age/safety/graph audits, never fill a quota with obscure words.

## Planned source acquisition and licensing
1. Open English WordNet 2025: https://en-word.net/downloads ; https://github.com/globalwordnet/english-wordnet . CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); preserve upstream attribution and inherited notices, source version and synset references. Obtain the full release before using data.
2. English Speller Database: https://wordlist.aspell.net/ ; https://github.com/en-wl/wordlist . Use a pinned release, spelling/commonness filters and retain its complete LICENSE and third-party notices.
3. wordfreq: https://github.com/rspeer/wordfreq/blob/master/NOTICE.md . Code Apache-2.0; distributed data CC BY-SA 4.0. Preserve attribution, underlying corpus notices and applicable share-alike obligations for redistributed adapted data. No wordfreq data is included in this commit.
Actual external data downloads were unavailable during this milestone. No external data is bundled, and the upstream license texts must be obtained and retained before redistribution.

## Staging workflow
Normalize source data into an array of objects with word (lowercase), definition, source ("open-english-wordnet"), lexicalRef (source entry/sense ID), zipf (numeric wordfreq measure or null), optional properName/abbreviation/archaic flags. Join against a suitable licensed spelling list before staging. Normalization from upstream source formats is not implemented here. The source fields are supplied by the importer, not authenticated by the staging function.

stageCandidates rejects malformed, duplicate and explicitly blocked words; optional flags must be populated by upstream processing. Proposed Bian band: 3–4 letters and Zipf >=4.5; Ubay: 4–6 letters and Zipf >=3.5. Thresholds are adjustable heuristics, not age guarantees. Missing frequency yields no proposed profile. Every external candidate remains pending, safe=false, approved=false, profiles=[]; staging cannot directly populate the playable dictionary. A reviewer must verify source evidence, all relevant senses (including offensive or adult meanings), natural definition, age suitability, spelling and profile flags. No automated filter guarantees child safety. Keep explicit denylist and source attribution records separate from the playable assets.

## Reproducible checks
Run from repository root:
  node scripts/word-dictionary-audit.mjs
  node --test tests/word-dictionary.test.js tests/word-engine.test.js
  npm test
  npm run check

The current branch is not deployed. Source ingestion, independent safety review, real frequency classification, production build/test, full vocabulary targets, gameplay UI and persistence remain release gates.
