# Progress

## M1 — Thin slice: create → share → RSVP ✅ (29 Nov 2026)

- [x] Scaffold: Next.js 16, TypeScript strict, Tailwind 4, Drizzle, Vitest, Playwright, ESLint
- [x] Docker Compose (Postgres, migrate, app, Nginx, media volume; local HTTP mode), Dockerfile, GitHub Actions CI
- [x] Design tokens, self-hosted fonts (Playfair, Inter, Noto Sans/Serif Ethiopic), primitives
- [x] i18n en/am with type-checked key parity; Amharic typography rules
- [x] Identity: register, login, logout, DB sessions, Argon2id, rate limits, audit log
- [x] Dates module (ICU Ethiopian calendar) with known-date tests incl. Pagume 6
- [x] Two templates: Habesha Gold, Modern Minimal
- [x] Create wedding; editor with live preview, autosave, publish/unpublish, Telegram share
- [x] Public page `/w/<slug>`, countdown, RSVP (works without JS), edit-own-RSVP
- [x] RSVP dashboard + CSV export
- [x] Landing page, labelled demo wedding, localized 404/error pages
- [x] Tests: 24 unit/integration (incl. cross-wedding isolation), e2e full flow on phone + desktop

### Gate status

- [x] A couple can publish a page and collect RSVPs from phones — **automated** (e2e)
- [ ] Real friendly couple using it on mobile data — **needs you**
- [ ] Lighthouse mobile ≥ 90 — not measured yet (no Lighthouse in the sandbox); moved to M2 gate
- [ ] Amharic copy reviewed by a native writer — **all Amharic text was drafted by Claude and needs review**

## Open issues

1. ~~Email verification and password reset~~ — built in M8; production still needs an SMTP provider (`SMTP_URL`).
2. **Docker image not built locally** (no daemon in the sandbox). CI builds it; first real deploy should be watched.
3. Unknown `/w/<slug>` returns HTTP 200 with the not-found page (streaming limitation, page is `noindex`).
4. Privacy and terms pages are **drafts** (English only) awaiting legal review; contact details missing.
5. Undo/redo in the editor deferred (per plan).
7. The demo wedding has no couple photo: it needs a licensed or commissioned image.
8. Published images are cached by browsers for a year; unpublishing hides the page but copies already downloaded stay on those devices.
9. **Chapa verify response format not yet confirmed with real sandbox keys** — see docs/PAYMENTS.md.
10. Admin table headers are English-only.
6. Brand name "Selamta" is a placeholder.

## M2 — Worth paying for ✅ (29 Nov 2026)

- [x] **M2.1 Guest list and personal links** (29 Nov 2026): add one guest or paste a list (Excel columns, Amharic names, Ethiopian phone formats normalised), personal `/i/<token>` link per guest, copy / Telegram / SMS / QR, new link (revokes old), remove, RSVP status and "link opened" per guest, one RSVP per guest. 13 new integration tests, e2e on phone + desktop.
- [x] **M2.2 Couple photo** (29 Nov 2026): pick → crop 4:5 → consent → upload with progress; server validates by decoding, refuses SVG/oversized/huge-pixel images, applies EXIF rotation, crops, writes 600/1200 px WebP with metadata (incl. GPS) stripped; local or S3 storage; access-checked `/media` route; arched frame in Habesha Gold, portrait beside names in Modern Minimal. 10 new tests (image processing, both storage drivers incl. S3 against s3rver, access rules), e2e upload on phone + desktop. Uploads go through the app, not presigned (ADR 0005).
- [x] **M2.3 Link previews**: 1200×630 PNG for `/w/<slug>` and `/i/<token>` (greets the guest by name) with names, both calendars, time, venue and the couple photo; Latin + Ethiopic fonts; preview fetches don't count as "link opened".
- [x] **M2.4 Print and share**: A5 PDF at 300 dpi with QR (general card, one guest, or all guests up to 200 per PDF, each with their personal QR) and a 1080×1350 image for social apps; drawn on the server with the same fonts, no headless browser needed.
- [x] **M2.5 Templates**: Orthodox Blessing (burgundy header, original lattice cross) and Romantic Floral (blush, botanical line art) — 4 templates total, all bilingual, all with photo, countdown, schedule, RSVP.
- [ ] Gate: Lighthouse mobile ≥ 90 on `/w/<slug>`; Amharic reviewed by a native writer

## M3 — The guest loop ✅ (29 Nov 2026)

- [x] Card studio at `/w/<slug>/send-card` (also from personal links, which pre-fill the name and tie the card to the guest): 4 card designs (Elegant, Habesha, Floral, Gold) or "just a message", optional photo with consent, public/private, live preview; honeypot + rate limits
- [x] One `messages` model for cards and wishes; everything starts **pending**
- [x] Couple inbox (Waiting / Approved / Hidden / All): approve, hide, favourite, download PNG, delete permanently (with photo); keepsake PDF of all approved; pending badges on dashboard and tab
- [x] Wishes wall on the wedding page: approved **public** only, favourites first; Report button → `reports`; hiding resolves reports
- [x] Guest card photos stay private until their card is approved as public
- [x] Card designs are one component drawn by the browser (preview) and Satori (PNG/PDF), so they always match
- [x] Fixed: subquery counts used an unqualified `id` in single-table queries (would have shown wrong report counts)
- Tests: 54 unit/integration, 10 e2e (phone + desktop)

## M4 — Paid ✅ (29 Nov 2026)

- [x] `plans` (3 seeded, admin-editable), `orders` (price snapshot), `payments` (verified only)
- [x] Chapa provider: initialize, verify, webhook signature; order paid only after verify matches amount/currency/reference; idempotent
- [x] Manual Telebirr: couple enters transaction ID → admin approves/rejects (audited)
- [x] Publish gate (`PAYMENTS_REQUIRED`); premium designs need Celebration/Royal; editor "Publish" leads to checkout
- [x] Checkout, return page (auto-rechecks), payment history, printable receipts
- [x] Admin: overview stats, payments queue, reports queue (hide/dismiss), users, weddings, package prices, audit log; `pnpm admin:grant`
- [x] Public template gallery with category filter, pricing page (live prices), draft privacy and terms pages; header/footer links
- Tests: 60 unit/integration (Chapa success/underpayment/wrong ref/duplicate/signature, manual approval, gate, isolation), 12 e2e incl. full manual-payment + admin flow and admin 404

## M5 — Hardening ✅ (code side, 29 Nov 2026)

- [x] Security pass over every route handler and server action (auth / origin / public-only rules), raw HTML and SQL use
- [x] Content-Security-Policy; `no-referrer` on personal-link pages
- [x] Found and fixed: the same Telebirr transaction ID could be submitted for two orders
- [x] Delete a wedding with all personal data and files (payment records kept)
- [x] `/api/health`, daily cleanup script, backup script + restore drill guide
- [x] CI runs lint, typecheck, migrations, unit/integration, build, e2e on two servers (payments off/on), Docker image build
- Tests: **63** unit/integration, **12** e2e (phone + desktop)

## M6 — Vendor marketplace, Phase A ✅ (30 Nov 2026)

- [x] Vendor self sign-up, listing editor, 3–15 portfolio photos, send for review ([VENDORS.md](VENDORS.md))
- [x] Admin queue: approve / ask for changes (with note) / suspend, audited
- [x] Public directory with category and city filters; vendor profile pages
- [x] Couples: save to a wedding, ask for a quote (date, city, guests filled in), Vendors tab, mark booked
- [x] Vendor quote inbox with statuses; Telegram alerts via bot `/start` link (optional)
- [x] "Our wedding vendors" credits on the published wedding page
- [x] Found and fixed while testing: a failed form submit wiped what the user had typed (listing and quote forms)
- Tests: **72** unit/integration, **14** e2e (phone + desktop)

Not yet: vendor billing, reviews, availability calendar. Telegram alerts need a bot + public HTTPS webhook (not testable on localhost).

## M7 — Vendor marketplace, Phase B ✅ (30 Nov 2026)

- [x] Founding period on first approval; Standard and Featured plans paid by Chapa/Telebirr; Featured sorts first with a badge
- [x] `VENDOR_PAYMENTS_REQUIRED` hides lapsed listings (off by default)
- [x] Verified reviews (booked couples, after the wedding day), one vendor reply, report → admin hide/show
- [x] Availability calendar; booked quotes block the date; directory date filter; "free on your date" for couples
- [x] Admin: add/remove clearly-badged sample vendors
- [x] Vendor outreach kit (messages, sign-up form, agreement, follow-ups) as a shareable doc
- Tests: **81** unit/integration, **16** e2e (phone + desktop)

## M8 — Accounts: password reset and email confirmation ✅ (4 Dec 2026)

- [x] "Forgot your password?": one-time link by email (1 hour); a reset signs the account out everywhere
- [x] Same answer whether or not an email has an account; rate-limited per address and per email
- [x] Email confirmation on sign-up (7-day link), dashboard banner with "Send again"; vendors must confirm before sending a listing for review
- [x] Any SMTP provider via `SMTP_URL`; without it, emails go to `.data/outbox` and the server log
- Tests: **85** unit/integration, **18** e2e

## Vercel-ready (4 Dec 2026)

- [x] Photos shrunk in the browser before upload (fits Vercel's 4.5 MB limit, saves mobile data, strips GPS)
- [x] Serverless DB pool settings; migrations use the direct (unpooled) URL; `vercel.json` (Frankfurt, migrate on build, daily cleanup cron)
- [x] Guide: [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md)

## Before launch

These need people, accounts or decisions — they can't be done in code:

- [ ] **Brand name and domain** (currently "Selamta", a placeholder)
- [ ] **Native Amharic review** of all text (all Amharic was drafted by Claude)
- [ ] **Legal**: privacy policy and terms (drafts in place), data-localisation advice under Proclamation 1321/2024 → choose hosting, ECA registration
- [ ] **Payments**: Chapa merchant account; test-mode checkout to confirm the verify response; webhook secret; Telebirr merchant number for manual payments; refund policy
- [ ] **Email provider**: create an account (Resend or Brevo), verify the sending domain (SPF/DKIM), set `SMTP_URL` and `EMAIL_FROM`
- [ ] **First real deploy** of the Docker stack (never run here: no Docker daemon in the build sandbox) + restore drill
- [ ] **Photography/illustration** for the demo wedding and landing page
- [ ] Lighthouse / slow-3G check on a low-end Android
- [ ] Closed beta: 20+ real weddings
- [ ] **Vendors**: sign up the first 20–30 vendors by hand (3–4 categories, Addis); one-page vendor agreement; create the Telegram bot

Original M2 scope:

4 polished bilingual templates · couple photo upload/crop via presigned URLs + worker (sharp, EXIF strip) · Open Graph images for Telegram · printable PDF + QR · guest list with personal `/i/<token>` links · Lighthouse ≥ 90 on `/w/<slug>`.
