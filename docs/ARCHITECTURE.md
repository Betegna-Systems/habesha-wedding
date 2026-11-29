# Architecture

A TypeScript modular monolith: one Next.js 16 app (App Router, Cache Components) serves pages and server logic; PostgreSQL holds data; images live on a Docker volume (or any S3-compatible bucket). Images, PDFs and link previews are drawn in-process (sharp, Satori, pdf-lib), so no headless browser or worker is needed yet.

```
Browser ──► Nginx (TLS, X-Real-IP) ──► Next.js app ──► PostgreSQL
                                         ├──► media volume / S3 bucket
                                         └──► Chapa API (payments)
```

## Layers

| Layer | Where | Rule |
| --- | --- | --- |
| Routes / UI | `src/app`, `src/components` | No database access. Call module services or server actions. |
| Server actions | `src/modules/*/actions.ts` | Thin: parse input, get the current user, call a service, map errors. |
| Domain services | `src/modules/*/service.ts` | All business rules and all access checks. Plain functions, testable without Next.js. |
| Data | `src/lib/db` | Drizzle schema + client. |
| Templates | `src/templates` | Pure React components rendering a `WeddingConfig`. Same component for gallery, editor preview, public page. |

Modules: `identity`, `wedding`, `template` (config schema), `guest`, `rsvp`, `media`, `message` (cards + wishes), `og` (link previews), `print` (PDF/share image), `billing`, `admin`, `audit`. Card designs live in `src/cards` and are drawn by both the browser and Satori.

## Security model

- **Sessions**: random 256-bit token in an HttpOnly, SameSite=Lax cookie; only its SHA-256 is stored. 30-day expiry; logout deletes the row.
- **Passwords**: Argon2id (19 MiB, t=2). Unknown emails still run a hash, so timing doesn't reveal which emails exist.
- **Authorization**: every wedding read/write goes through `assertWeddingAccess(actor, weddingId, role)` (`src/modules/wedding/service.ts`), backed by `wedding_members`. A wedding you can't access is reported as *not found*, never *forbidden*.
- **Guests** are never users. An RSVP is changed only by whoever holds its edit token (cookie scoped to `/w/<slug>`); the token is stored hashed and is tied to one wedding.
- **CSRF**: server actions are POST-only with built-in Origin checks; the single route handler (CSV export) is GET and read-only.
- **Rate limits** (Postgres-backed): register 10/h per IP; login 20/15 min per IP and 10/15 min per account; RSVP 15/h per IP per wedding and 1000/h per wedding.
- **Input**: every write is validated by Zod on the server; client validation is only for UX.
- **Headers**: Content-Security-Policy (self only; forms may also go to Chapa), nosniff, DENY framing, strict referrer, HSTS, no `X-Powered-By`. Personal-link pages send `no-referrer` so tokens don't leak.
- **Guest content**: everything starts pending; only approved **public** items are shown; guest photos stay private until approved; honeypot + rate limits on submissions; reports go to the couple and admins.
- **Payments**: see [PAYMENTS.md](PAYMENTS.md) — nothing is marked paid without server-side verification; one Telebirr transaction can pay for one order only.
- **Proxy** (`src/proxy.ts`) only redirects; it is not trusted for auth.
- **Public pages** are `noindex`; shared by link only.

## Media

`src/lib/storage.ts` hides where files live: `local` driver (development, tests) or `s3` (any S3-compatible bucket). Files are private; images reach browsers only through `/media/<id>`, which checks the wedding is published or the viewer is a member.

Couple photos are uploaded through the app (ADR 0005): the server decodes the file (never trusting its name or MIME type), refuses SVG and other formats, caps pixel count, applies EXIF rotation, crops to the box the couple chose, writes 600 and 1200 px WebP, and drops all metadata (phones embed GPS location). Originals are not kept.

## Dates

`src/lib/dates.ts`. Couples enter a Gregorian date and time; we store the instant (`starts_at`, timestamptz) computed in Africa/Addis_Ababa (UTC+3, no DST). Ethiopian dates are produced by ICU (`Intl.DateTimeFormat` with `calendar: "ethiopic"`), never by hand-written rules, and are tested against known dates (New Year, Pagume 6, Genna, Timket).

## i18n

`messages/en.json` and `messages/am.json`; the Amharic file must have exactly the English keys or type-checking fails. Server code uses `getTranslator(locale)`; client components use `useI18n()`. Locale comes from the URL prefix (`/en`, `/am`) for the app and from the wedding's setting or `?lang=` for public pages. Ethiopic gets extra line-height and reduced letter-spacing via `[lang="am"]` CSS rules.

## Rendering (Next 16 Cache Components)

Pages are partially prerendered: static shells plus streamed request-time parts. Anything that reads cookies, params or the database sits inside `<Suspense>`. Known consequence: an unknown `/w/<slug>` shows the not-found page with HTTP 200 (status is sent before the lookup finishes); the page carries `noindex`.
