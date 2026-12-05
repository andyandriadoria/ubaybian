# v0.20.2 — Signature Stimulus & Reading Experience
Shared responsive reading/visual panel in Assessment, Quick Practice, Practice and Review. Set progress indicates position, not completion. Structured readingContext keeps passage, stimulus image, question text and question image distinct. Historical snapshots keep flattened text; explicit old set markers are supported, ambiguous single-item snapshots are shown intact. No grading, selection, reward or navigation rule changes. Practice snapshot numbering reflects the selected subset.
Deployment: apply additive D1 migration 0008_stimulus_snapshot.sql before backend 0.9.2, then release frontend 0.20.2. Old columns remain for rollback and historical sessions. No production deployment in this release candidate.
Sheets canonical statuses: Aktif and Draft. Backend retains Published as a legacy read alias for older cache/snapshots. Never commit private bank data.

Current stimulus range is highlighted in Assessment navigation with accessible labels. Integration test exercises the real session services with an in-memory SQLite adapter and simulated Sheets gateway; no family records are used.
