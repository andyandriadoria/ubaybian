# Signature Design Development Preview
- URL: https://ubaybian-signature-preview.andyandriadoria.workers.dev/
- Source snapshot: 8ac623c3a843f15082328288c14f3943195bec75 (v0.10.0)
- Cloudflare Worker: ubaybian-signature-preview
- Dedicated static asset KV: UBAYBIAN_SIGNATURE_PREVIEW_ASSETS
- Production stays on main; no changes to production Pages, Worker, D1, Sheets, CORS, or credentials.
## Preview scope
The preview serves a pinned copy of the branch's actual Home, shared application modules and relevant styles. The preview HTML loads a reduced asset set focused on Home; other pages are not a full production-parity test. Public-config is replaced only on the preview host with a same-origin isolated demonstration API. Stats are empty demo data; no family login or real academic records are used. The mock API rejects write operations except a local, non-persistent logout response. No production API or database connection is present.
## Release procedure
Publish updated frontend snapshot assets to the dedicated preview namespace and point the preview Worker to the new revision only after asset validation. Keep source pinned, test both profile routes, layout and selection states, and verify production data isolation. Preview updates are currently manual; this URL does not automatically follow future GitHub commits. Do not merge to main until full browser/device and real-backend regression testing is approved.
