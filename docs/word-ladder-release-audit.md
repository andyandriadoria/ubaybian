# Word Ladder v0.21.7 — functional and dictionary audit

Decision: NO-GO for production; continue isolated Signature Preview.

## Evidence
Original seed retained. Reviewed preview: 1,131 unique records, Bian 482 (181 three-letter, 301 four-letter), Ubay 950 (506 four-letter, 262 five-letter, 182 six-letter). Removed 42 entries from Bian's pool (24 remain Ubay, 18 removed entirely). This is a conservative editorial selection, not a curriculum or independent lexical/safety certification. All records remain preview-only. 227 translations/examples, 904 English-definition-only. No external dictionary data imported; Open English WordNet 2025 source and CC BY 4.0 license located but archive download failed. Source spelling/frequency and all-senses review remain open. No fabricated evidence or generated frequency values.

Generated pairs: Bian 21,208 (5,751 easy / 10,031 medium / 5,426 hard); Ubay 92,199 (22,629 / 35,281 / 34,289). Six-letter Ubay largest connected component 26 of 182, with 32 isolated entries. Expand via connected families, not arbitrary words.

Executed isolated JavaScript audit using actual branch modules and reviewed seed: 300 puzzles per profile, 1,067 Bian + 1,200 Ubay accepted shortest-path moves, valid hints, unchanged-letter rejection and undo checks; zero repeated canonical pairs and recent endpoint violations; 600 duplicate reward attempts blocked; demo cap 50 per profile. The new Node test file records the equivalent checks. Full npm test, npm run check, browser layout/accessibility and real iPad/laptop tests were NOT run. These checks do not prove server security.

## Production blockers and required design
- Keep demo XP local; do not migrate it or trust client score, hint count, timestamps, account IDs or local history. Coins/Reward Shop remain unchanged.
- Existing backend game_sessions and GAME_FINISH_SQL already implement a shared 50 XP/day cap. Do not merely add Word Ladder to GAME_RULES (client-provided score route would allow unearned XP).
- Add authenticated server-owned Word Ladder session with canonical pair, dictionary revision, current path, hint count, revision counter and expiry. Bind family/profile to requireSession/requireProfile, never a client namespace. Reserve puzzle using server-side history; preserve reversal and endpoint rotation across devices. Validate each move, hint, undo on server; reject stale revision and wrong owner. Compute difficulty, completion and bonuses from recorded server state. Rate limit requests and prevent parallel session farming.
- Persist word discoveries separately per authenticated family/profile with unique key; atomic idempotent completion and canonical pair uniqueness; integrate award with existing game_sessions shared cap in one atomic D1 operation/transaction. Generic finish route must reject Word Ladder sessions. Report/Robot Lab read authoritative totals, no academic coins mutation. Test concurrent award attempts, duplicate/reversed pairs, forged requests, expiry, profile isolation, offline/retry and migration rollback in isolated test database before deployment.
- Add pinned external lexical sources, attribution notices, all-senses safety review, age-tier review and coverage for translations/examples. Reaudit graph after expansion. Run full regression and actual device validation.
- Preview uses same local storage keys; removed words may no longer display in collection, but existing history and demo reward entries are not intentionally erased.

## Reproduce
node --test tests/word-ladder-audit.test.js
node scripts/word-dictionary-audit.mjs data/word-ladder/editorial-reviewed-preview.json
npm test
npm run check

No production backend migration, real XP write, or main merge has been authorized by this audit.
