# v0.10.9 — Signature Home production release

Release of the v0.10.8 visual baseline. Production uses the existing family authentication, public API configuration, full index asset inventory and existing backend. No preview fixtures, synthetic tokens or demo controls are included. Quick Practice 5, Practice 10, Assessment random 30 published/active questions and Review up to 5 remain unchanged. No database migrations or backend deployment. Rollback reference: rollback/pre-signature-v0.10.9 (57f1d2c323833c6e08d4ff7b9aaa54d4dff7feb9). Automatic celebration is presentation-only and compares existing earned badge records; authenticated end-to-end testing on actual student accounts is not performed to avoid altering real learning records.

## v0.12.5 — Signature Report Production Release

Promotes the v0.12.0–v0.12.4 child-first Report: Ringkasan, Riwayat belajar, Detail nilai. Maximum 10 recent sessions; average and best use final scores only, temporary assessment scores remain separate, Review count is independent of report window. Harden malformed/missing scores and Review counts; preserve zero. Keep existing production cache/import fixes and family authentication. Frontend only; no migrations, bank edits or backend deployment. Previous production rollback commit: 90e780a158b4ea579bb64c93ed24f7f4d499a974. Authenticated student-account smoke test must be performed without altering learning records.

## v0.13.0 — Signature Robot Lab

Standalone Signature shell, existing six robot forms, read-only XP progress and evolution collection, child-friendly Indonesian labels, responsive layouts and Home CTA. Existing backend and thresholds unchanged. Legacy Robot Lab mutation scripts are no longer loaded; their files are retained for maintenance history. No student records or bank changes. Production rollback baseline: 5804c391ddc411963e585b33b46c06ef2132cf84.

## v0.13.1 — Signature Robot Character & Evolution

Six original scalable vector collectible robots with differentiated equipment and silhouettes. Same artwork in hero and collection. Compact hero integrates session counts; XP appears only in progression panel, profile only in navigation. Immediate next evolution is visibly distinct but remains locked. All existing XP thresholds, server progression, and student records remain unchanged. Preview first.

## v0.13.2 — Robot Progression Experience

Accessible native robot detail dialogs; next-level interval progress and complete-collection state. Confirmed level-up celebration after existing quiz/assessment result dashboard comparison, followed by any earned badges. No first-visit celebration, no speculative XP or backend change. Reduced motion, Escape and focus restoration. Preview only.

## v0.13.3 — Robot Lab Experience Refinement

Polish card alignment, dialog accessibility and compact viewport behavior. Unconfirmed next levels cannot round to 100%; target XP reached but server level unchanged is explicitly pending. Prevent duplicate result celebrations per session baseline and suppress follow-up badge dialogs on route changes. Level thresholds, reward rules, student records and backend remain unchanged. Preview first.

## v0.13.4 — Signature Robot Lab Production Release

Promotes the reviewed v0.13.0–v0.13.3 Robot Lab to the family production channel: six original robot illustrations, compact responsive workspace, read-only detail dialogs, confirmed level-up celebration for quiz and assessment results, and maximum-level experience. Retains the full production asset inventory and existing authentication/API configuration. No preview fixtures or demo buttons, no backend deployment, no migrations, no bank changes or XP rule changes. Production regression tests assert matching backend thresholds, asset references and release wiring. Previous production rollback commit: 5804c391ddc411963e585b33b46c06ef2132cf84. Authenticated student smoke test and real session level-up verification remain manual, to avoid modifying actual learning records.

## v0.14.0 — Signature Review Experience

Native accessible Review selector shared by Home and Report, existing subject illustrations, separate queue total and up-to-five session count, empty/loading/error states and direct existing quiz start. No bank or queue rules changed. Preview first.

## v0.14.1 — Signature Review Learning Session

Review-only deliberate choice confirmation, calm teal session accents, completed-question progress, focus on server-provided feedback, and supportive microcopy. Practice, Assessment, question snapshots, grading, queue selection and reward rules unchanged. Preview first.

## v0.14.2 — Review Feedback & Recovery

Review-specific answer comparison and server-provided explanations, supportive reflection, recovery-first completion summary, secondary score, and a separately refreshed subject queue count. Continue Review requests a new session via the existing engine. Missing data remains unknown; successful session answers are not claims of permanent mastery. No grading, XP, queue, backend or bank changes. Preview first.

## v0.14.3 — Review Experience Refinement

Compact selector, feedback and completion UI; preserve complete long explanations. Validate actual dashboard contract (profileId may be omitted by authenticated per-profile endpoint), reject explicit mismatches and inconsistent counts. Fresh queue reads bypass in-flight client cache; recheck before continuation; recover from empty, stale and unavailable queue states. No backend, grading, rewards or bank edits. Preview first.

## v0.14.4 — Signature Review Production Release

Promotes the reviewed v0.14.0–v0.14.3 Review experience to family production: subject selector, deliberate answer confirmation, source-based feedback, recovery-first completion and fresh queue revalidation. Retains existing five-question Review limit, backend selection, academic records, grading, XP, coins, achievements and assessment settings. Production wiring verifies release module versions, no demo scripts, existing family API configuration and backend contract compatibility. No backend deployment, database migration or question bank changes. Rollback baseline: b2cf7437d19986a5c31caf873e4ddd52acde2e6f. Real authenticated student session verification remains manual to avoid modifying learning history.

## v0.15.0 — Signature Brain Games

Signature Arcade foundation for the existing Speed Math Reactor: native modal, profile companion, compact mission setup, score/timer HUD, result presentation, verified server metrics, accessible focus and route cleanup. Existing 60-second addition/subtraction gameplay, reward and daily cap rules unchanged. Memory Grid remains separate. Preview first; no backend or bank changes.

## v0.15.1 — Signature Arcade Visual Transformation

Dark futuristic arena, cyan/gold instrument HUD, larger profile character, integrated numeric keypad with read-only answer slot and physical keyboard support, adaptive two-column arena and compact mobile layout, unified result screen. Existing timer, generator, score, rewards and API endpoints preserved. Countdown, combo/streak and sound deferred to subsequent gameplay refinement. Preview first.

## v0.15.2 — Immersive Gameplay & Interaction

Three-second countdown plus GO before 60-second deadline; responsive score/robot reaction, session-only combo, final five-second cues, nine original Web Audio cues, locally saved mute and volume (default 40%). No reward multiplier, bank or backend edits. Audio unavailable or blocked fails silently. Preview first.

## v0.15.3 — Game Feedback & Personal Achievement

Session-only correct/wrong/accuracy and combo summary, confirmed personal-best celebration with score delta, robot victory reaction and confirmed XP animation. No new persistent badges, no reward multiplier, no changes to backend, bank or game rules. Empty and unsaved results remain honest; motion respects device preferences. Preview first.

## v0.15.4 — Arcade Experience Refinement

Compact stable arena, sticky header, touch target and focus polish; softer cue mix and bounded audio voices; no double celebration on ordinary save; bounded requests and explicit same-session confirmation retry, block replay while receipt unknown; validate finish receipt against existing backend score/reward limits. No backend or database changes. Pending retry is in-memory only and lost on closing the dialog. Preview first.

## v0.15.5 — Signature Brain Games Production Release

Promotes the tested v0.15.0–v0.15.4 Speed Math Reactor experience to the family channel. Dark arcade UI, native dialog, integrated keypad, physical keyboard, 60-second mission timer, countdown, original sound cues, local mute/volume, session combo and accuracy, confirmed record and XP celebration, and same-session confirmation recovery. Production release checks verify cache versions, isolated preview fixtures, and the existing backend finish receipt and reward limits. Added route/account guard during countdown and active play; clarify capped score label. No backend deployment, migration, curriculum or bank changes. Existing server concurrency model unchanged; retry only within open dialog. Rollback baseline: 06b9860fb3b771492c3d10af81c046306322ce69. Authenticated production gameplay and audible quality require manual verification on physical devices.

## v0.16.0 — Signature Memory Grid

Violet futuristic chamber, isolated native dialog, scan/recall/feedback/result phases, shared original arcade sound preferences, confirmed score/rewards, same-session retry and responsive tiles. Existing four unique numbers 1–19, 3-second scan, four answer choices, five rounds and shared 50 XP cap preserved. No backend or bank edits. Preview first.

## v0.16.1 — UbayBian Arcade Hub

One Home Arcade entry replaces two game tiles; dedicated per-profile route, two playable games, four non-interactive future game concepts, shared XP and game records from existing status API, locally shared audio settings, in-place refresh after confirmed game results, focus restoration. Memory Grid retains numeric rules and record until v0.16.2. No backend or bank changes. Preview first.

## v0.16.1.1 — Signature Arcade Featured Experience

Featured native Home entry above badges; original controller illustration and cyan CTA, independent from utility rows. Refined Hub cards, responsive sizing, hover and reduced-motion support. App/cache version 0.16.1.1; npm metadata uses valid semver 0.16.1-1. No game, API, data or reward changes. Preview first.

## v0.16.1.2 — Arcade Home CTA refinement

Informational featured card, native Enter Arcade button as sole navigation target, game names exclusively inside Hub. No gameplay or reward changes.

## v0.16.1.3 — Arcade library declutter

Remove the Daily Arcade XP card from the Hub only. Keep per-game records, inline loading/error retry and live refresh. Game reward displays and shared daily XP cap unchanged.

## v0.16.2 — Memory Matrix Gameplay Transformation

New spatial pattern game replaces numeric grid in Hub; separate memory-matrix game ID, legacy records preserved. Five rounds, one point/XP per exact pattern, shared 50 XP cap. Bian 3–4 square grid, 3–5 lights, 4.5–5s observe; Ubay 4–5 square grid, 4–7 lights, 3–4s observe. Preview simulation only. Backend support committed but not deployed; production release requires coordinated backend deployment. No DB schema changes.

## v0.16.3 — Immersive Memory Matrix Experience

Three-second mission preparation and one-second round preparation; dedicated original synth cues with shared sound preferences, profile-specific companion poses, exact-position feedback, session-local best streak, confirmed perfect mission celebration. Existing score, timing of pattern observation, game ID and reward contract unchanged. Preview only.

## v0.16.4 — Signature Arcade Experience Refinement

Library cover polish, audio mixing, confirmed reward feedback, atomic XP cap and persisted receipt; SQLite regression coverage. Preview only.

## v0.16.5 — UbayBian Arcade Production Release

Promote tested v0.16.4 to family channel. Backend v0.8.5 adds independent memory-matrix records and atomic daily XP cap; existing DB and launch marker retained, no migrations or question-bank changes. Deploy backend before frontend. Rollback baselines: frontend 2b856d5c5436817281b970daabcd5e8f60f0492a; Worker version b6808a26-7343-4573-b0df-bf7088657f24. Authenticated live gameplay and physical audio/touch require family verification. Client scores remain subject to server bounds, not server-side replay of moves.

## v0.17.0 — Signature Welcome & Login Experience

Asymmetric warm ivory/navy welcome with original companion assets, local-time greeting, accessible password visibility, pending/error states, duplicate submit guard and existing authentication contract. No backend or academic data changes. Preview login is isolated and simulated; production stays v0.16.5. Profile selection/loading redesign follows in v0.17.1–2.

## v0.17.0.1 — Signature Welcome Final Polish

Refined composition and typography, subtle ambient light, compass icon and signature footer, original robot closed-eye privacy poses, friendly verification/error states and short confirmed-login celebration. No authentication or backend changes. Reduced motion supported. Preview only.


## v0.17.2 — Signature Welcome & Profile Production Release

Promote approved v0.17.1.2 welcome/profile experience to family channel. Original companion privacy and celebration poses, native password controls, explicit profile choice after login, full-card selection without separate CTA or arrow, individual themes, keyboard/touch and reduced-motion support. Existing family authentication and per-profile data paths unchanged; no backend deployment, data migration or question-bank changes. Family login remains shared, not individual profile authentication. Rollback baseline: 6ed519206d82161f6e3893ba76ca1ca094c62898. Authenticated production and physical-device interaction require family verification.


## v0.18.0 — Signature Loading & Transition Experience

Preview only. Profile-aware loading and destination skeletons, family session verification, slow connection feedback, explicit read retry, route guards, cache reuse and motion preferences. No backend/schema/bank changes. No simulated progress percentages or extra minimum loading time. Existing quiz/exam write flows remain unchanged.


## v0.18.1 — Signature Transition Final Polish

Preview. Defer loading artwork by 140ms without delaying data delivery; clear previous profile content immediately, retain Signature navigation, cancel stale visual timers, simplify motion, improve destination-specific skeletons and explicit error feedback. No changes to assessment, data, backend or authentication contract.


## v0.18.2 — Signature Loading & Transition Production Release

Promote approved v0.18.0–v0.18.1 to the family channel. Profile-aware loading and destination skeletons, 140ms deferred artwork (no minimum wait), stable navigation, reduced motion, route guards, explicit read retry, and family session verification. The 18-second limit bounds UI waiting, not the underlying network request. No preview fixtures, backend deployment, data migration, or question-bank changes. Existing quiz and assessment write flows remain unchanged. Rollback baseline: 140767a0ab6412addcaf321a4873a2a772a7136e. Authenticated production interactions and physical-device checks require family verification.


## v0.19.0 — Signature Experience Audit & System Optimization

Preview. Baseline inventory: 61 stylesheets and 25 scripts directly referenced by production index; 866,731 raw bytes. Retire six superseded Report entrypoints (39,372 raw bytes) from index only; preserve source for rollback. Scope shell observers to route-root changes; keep remaining legacy layers pending visual regression. Harden dashboard cache ownership and in-flight invalidation against late responses after fresh reads, progress changes and session switches. No curriculum, scoring, reward, database, backend or authentication contract change. Browser DOM smoke checks do not substitute for physical-device or authenticated production testing.

## v0.18.3 — Signature Startup Hotfix

Prevent the legacy blue shell flashing during cold start, reload, login/logout reload, or delayed module initialization. Static first-paint Signature screen precedes all stylesheet/module references; independent startup guard hands off on first rendered content and provides a reload link if startup stalls. No backend, authentication, question-bank or progress changes. Production-only hotfix, with matching fix in next preview release. Physical iPad browser verification still required.

## v0.19.0.1 — Signature Startup Preview Alignment

Merge production startup hotfix into Signature Preview; retain v0.19.0 cache and report cleanup. No demo fixture is included in the production startup guard.


## v0.19.1 — Signature Reward Shop Refresh

Preview only. Replace legacy cosmic decorators with direct light Signature modal, verified available/total/reserved wallet, reward cards, pending/approved/rejected states, preserved Parent Access PIN and backend endpoints, bounded modal focus, duplicate write guard and explicit read recovery. No reward catalog, coin accounting, backend or bank changes. Demo fixture uses synthetic values only and rejects writes.


## v0.19.1.1 — Signature Reward Shop Final Polish

Preview. Fixed wallet outside scrolling content, compact responsive layout, original SVG snack/book/toy illustrations, exact coin shortfall, separate active requests and collapsible completed history, compact Parent Access. Retain server catalog text, prices, balance accounting, PIN contract, and duplicate submission guard. No backend or production data changes. Long active lists and short viewports may still scroll.

## v0.19.1.2 — Signature Reward Shop Production Release

Promote the approved Reward Shop refresh and final polish only, on top of v0.18.3 startup hotfix. Keep unrelated v0.19.0 cache and Report/observer audit changes in preview pending separate review. Fixed wallet, original SVG illustrations, exact coin shortfall, active requests, collapsed history and compact Parent Access. Preserve backend catalog, prices, PIN contract, balance accounting and existing authentication. No preview fixtures, database changes or backend deployment. Rollback baseline: 3eda6c947e990bdc0463c32cc724d6f145021328. Real transactions and physical iPad checks remain family verification tasks.


## v0.19.2 — Legacy Cleanup & Design System Consolidation

Preview only. Reconcile production Reward Shop release ancestry without dropping the preview cache and Report audit. Retire 14 legacy CSS and 5 DOM decoration scripts from direct index references; preserve source for rollback. Signature renderers own the corresponding login, profile, loading, Robot Lab, Practice and Assessment UI. Preserve terminology and remaining compatibility layers until dedicated regression. Consolidate identical warm and cool color values into shared tokens with fallbacks; neutral root canvas. Runtime audit checks direct references and static relative module/CSS dependency reachability, not dynamic asset discovery. No backend, curriculum, scoring, reward, PIN or database changes.


## v0.19.3 — Responsive & Accessibility Final Audit

Preview. Scope responsive guardrails to Signature routes, prioritize vertical scrolling over clipping, reflow navigation on portrait and narrow screens, strengthen 44px target sizes for key controls, safe-area and viewport-aware dialog sizing, keyboard focus, accessible current-route semantics and hash-safe skip navigation. Name Parent PIN dialog, announce feedback, make underlying reward modal inert while PIN opens and restore focus on dismissal. Preserve all learning and reward APIs. Browser layout probes are demo-only; no physical iPad, assistive technology or formal WCAG certification claimed.


## v0.19.4 — Functional Regression & Performance Validation

Preview candidate. Preserve quiz answer payload and idempotency key on uncertain network responses, allow final answer replay after family ownership verification, reject stale session responses and mismatched dashboard profile, deduplicate sidebar reads. Backend fix staged only; coordinated deployment required before production release. No change to grading, reward prices, published bank selection or DB schema.


## v0.19.5 — Signature System Production Release

Consolidate the audited v0.19.0–v0.19.4 frontend into the family channel and coordinate backend 0.8.6 (final-answer replay only). No schema migration, reset, scoring, reward, PIN, question-bank or academic-policy changes. Existing launch reset marker stays unchanged. Demo fixtures remain exclusively in the isolated Signature Preview Worker. Rollback: frontend main baseline 9dff68ea81371964fc27d741921b04de4091f60d; backend previous deployed version 712cfa3e-0e44-4a6b-9275-7020de9a889e. Roll back code, never reset or roll back the live D1 database. Verify production health, family channel, anonymous authorization denial, and login screen after deployment. Physical device and authenticated real-family transaction checks remain manual; do not generate academic or reward records in production for QA.

## v0.20.0 — Signature Academic Engine (release candidate)

Balanced random 30-question Assessment with exact-size stimulus packing, nearest feasible grade difficulty distribution, soft topic/type/visual coverage, and grade/year-independent live selection. Existing bank fingerprint and duration preserved. See [academic engine notes](signature-academic-v0200.md). Backend deployment required separately from frontend; no production deployment or Sheets changes in this candidate.
