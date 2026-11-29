# Progress

## M1 — Thin slice: create → share → RSVP ✅ (29 Nov 2026)

- [x] Scaffold: Next.js 16, TypeScript strict, Tailwind 4, Drizzle, Vitest, Playwright, ESLint
- [x] Docker Compose (Postgres, migrate, app, Nginx, MinIO profile), Dockerfile, GitHub Actions CI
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

1. **Email verification and password reset are not implemented** — no email provider chosen. Users are told verification isn't on yet. Needed before public launch.
2. **Docker image not built locally** (no daemon in the sandbox). CI builds it; first real deploy should be watched.
3. Unknown `/w/<slug>` returns HTTP 200 with the not-found page (streaming limitation, page is `noindex`).
4. Privacy, terms and contact pages don't exist yet — required before M4 launch.
5. Undo/redo in the editor deferred (per plan).
6. Brand name "Selamta" is a placeholder.

## M2 — Worth paying for (next)

4 polished bilingual templates · couple photo upload/crop via presigned URLs + worker (sharp, EXIF strip) · Open Graph images for Telegram · printable PDF + QR · guest list with personal `/i/<token>` links · Lighthouse ≥ 90 on `/w/<slug>`.
