# v0.20.1 — Academic Engine Calibration & Validation (release candidate)
- Exactly 30 distinct published questions; grade targets and subject durations unchanged.
- An original stimulus set is atomic: all rows sharing its Stimulus ID must be active together, or none. Consecutive order 1..N, no duplicates. A partially published set is rejected, not silently shortened. The passage must be live and match subject and semester. The set is shuffled as a block, internal order preserved; each selected row counts as one of 30.
- For equal-distance difficulty vectors preserve easy count; missing hard questions preferably absorbed by medium. No Draft substitution.
- Soft randomized exploration preference improves variety without overriding exact attainable difficulty and atomic sets. Topic/type/visual representation is optimized, not guaranteed. Cross-session repetition remains possible.
- Local read-only calibration: `node backend/scripts/calibrate-assessment.mjs /private/bank-export.json 100`. JSON array of {profile:{slug,grade},subjectId,sheetName,rows,stimulusRows}, including headers and draft rows. Prints aggregate metrics only. Never add exports/answer keys to this public repository.
- No changes to Sheets, scoring, rewards, Practice, Review, production database or deployed backend. Legacy history preserved. Strict publication applies to Assessment only.
