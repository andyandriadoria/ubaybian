# v0.21.2 — Puzzle Generation & Smart Randomization (development)

## API and lifecycle
Create a matching createWordEngine(records, profile), then createPuzzleService({records, profile, accountId, storage, engine}). Supply the authenticated stable account ID and a browser Storage-compatible adapter (e.g. localStorage); do not use a shared guest identifier. Await nextPuzzle({difficulty:'auto'|'easy'|'medium'|'hard'}). On status ok render puzzle and initial session; the service records presentation before returning, including skipped rounds. Keep the existing session for retry/resume rather than requesting a new puzzle. Move validation, hints, undo, and alternative valid paths are provided by the existing Word Engine.

## Difficulty policy
Bian: 3–4 letters, 2–5 shortest moves. Easy: 3 letters/2–3 moves; medium: 3 letters/4–5 or 4 letters/2–3; hard: 4 letters/4–5.
Ubay: 4–6 letters, 2–8 shortest moves. Easy: 4 letters/2–4; medium: 4 letters/5–6, 5 letters/2–4, or 6 letters/2–3; hard: all remaining eligible pairs.
Automatic mode balances the least represented eligible difficulty and length over the last nine presentations, then randomly selects a pair and direction. Explicit difficulty never silently switches tiers. This is diversity balancing, not adaptive mastery assessment. Crypto randomness is preferred when available; Math.random is the fallback. Tests use injected seeded randomness.

## History and exhaustion
Canonical unordered pair ID blocks reversal. Exclude the last 100/200 pairs (Bian/Ubay) AND all pairs presented within the last 30 days; exclude either endpoint used in the last 10/20 presentations. Retain the union of the last N and the 30-day history. A pool is fully generated once per service, with no silent cooldown relaxation. On exhausted return a neutral message and offer a different difficulty or word pool only if eligible; never imply a particular reset time (count-based cooldown also applies).
History is stored locally per account and profile and survives reloads if storage persists. Web Locks serializes same-key reservations across compatible tabs; without Web Locks only single-tab operation is supported. Storage exceptions, invalid data, or backwards clock prevent new presentations. Clearing browser storage loses local history. Cloud/device sync and authentication integration remain pending. No reward or academic data is changed.

## Verification and release limits
Seed counts: Bian 26,474 (7,711 easy / 11,843 medium / 6,920 hard); Ubay 92,199 (22,629 / 35,281 / 34,289). These are profile-specific potential pairs, not independently reviewed production content. The seed has not undergone independent external dictionary/safety review.
Deterministic simulation: 300 presentations per profile with zero repeated unordered pairs and zero recent endpoint violations. Sampled 100 shortest paths per profile cross-checked against existing engine; local store reopen and error handling checked. These are isolated JavaScript checks, not browser or full Node CI tests.
Run node --test tests/word-puzzles.test.js tests/word-engine.test.js tests/word-dictionary.test.js and npm test before merge. Current generator eagerly builds and caches all eligible pairs; benchmark cold start, memory and rotation on iPad/laptop before deployment, especially after dictionary expansion. Move generation off UI thread or use precomputed/indexed pools if needed. Full UI, actual localStorage/browser concurrency tests, synced history, dictionary quality, reward integration, and production release remain outstanding.
