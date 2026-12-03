# UbayBian Signature Design Foundation — v0.10.0
Development branch only; main stays on the stable release. The visual reference is Signature Studio 02.
## Scope
Home uses actual profile/dashboard values, the original subject IDs, native radio groups, unchanged practice/review/assessment handlers, and existing robot assets. No backend or Sheets changes.
## Design foundation
Tokens (ink, muted, blue, navy, paper, line, gold, radius) live in signature-home.css; custom illustrations and UI glyphs live in signature-icons.js. Home styles are scoped to adventure-home. Other screens keep their existing styles for gradual migration.
## Acceptance checks before merge
- Both profiles: correct subjects, no mixed data; select subject resets session.
- Quick Practice 5, Practice 10, Assessment 30; stage/publish selection unchanged.
- Review remains available independently of session choice; badge gallery, games, memory, shop and navigation open correctly.
- Profile switch, logout, Escape/outside click, keyboard, reduced motion and reward disclosure.
- Check desktop, laptop, iPad portrait/landscape, 390 and 320 px; no clipped labels or horizontal overflow.
- Verify actual practice, assessment, reward and report paths against the existing backend without altering bank data.
- Do not merge until visual and functional review is approved.
