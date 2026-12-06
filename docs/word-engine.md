# Signature Word Engine — v0.21.0 (foundation)

Isolated development module. Not imported into the production UI; no academic bank or reward data changes.

## Dictionary contract
Each record contains word, definition, approved (boolean), safe (boolean), profiles (array of bian/ubay). The engine trusts upstream review flags; they are not a content moderation or lexical verification algorithm. Bian accepts 3–4 letters; Ubay accepts 4–6. Import, license attribution, definitions, frequency/age review and safety curation are a later milestone. Test fixtures are not production data.

## Gameplay
startSession verifies solvability; move accepts exactly one selected index and one replacement letter. Invalid moves leave the session unchanged. Valid alternative routes are accepted; repeated words within a session are blocked. Undo is available before completion. Hint finds the shortest remaining route avoiding already used words, or recommends undo. UI should render one editable row and preserve prior accepted rows.

## Puzzle selection
makePuzzle validates a candidate via BFS and requires at least two moves. choosePuzzle takes a candidate pool and a per-child oldest-first history, deduplicates unordered pairs, excludes the last 100 (Bian) / 200 (Ubay) pairs or pairs played within 30 days, and excludes endpoints from the last 10 / 20 puzzles. It samples uniformly from remaining eligible unique pairs and returns null if none are available. The caller must generate additional eligible candidates or explicitly display an exhausted-pool state, never silently bypass the cooldown. History records have start, target, playedAt (epoch milliseconds). Persist on puzzle presentation (not only completion) so skipping cannot bypass history. Cross-device persistence, pool generation and difficulty balancing remain unimplemented.

## Verification
`node --test tests/word-engine.test.js`
`npm test`
`npm run check`

The small initial fixtures are illustrative only; full dictionary connectivity, pool size, performance, UI, browser behavior, reward integration and end-to-end regression are release gates for later milestones.
