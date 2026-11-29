# Selamta — Ethiopian digital wedding platform

> "Selamta" (ሰላምታ) is a **working name**. Replace it in `messages/*.json` and `src/components/site/logo.tsx` once the brand is final.

Couples create a bilingual (Amharic/English) wedding invitation page with Ethiopian and Gregorian dates, share one link, and collect RSVPs. Guests never need an account.

**Status:** M1–M5 built (29 Nov 2026). Ready for a closed beta once the items in [docs/PROGRESS.md → Before launch](docs/PROGRESS.md#before-launch) are done.

## What it does

**Couples**
- Sign up; create a wedding from 4 bilingual designs (Habesha Gold, Orthodox Blessing, Romantic Floral, Modern Minimal)
- Editor with live phone/desktop preview, autosave, couple photo (crop, location data stripped), Ethiopian + Gregorian dates, schedule, accent colours
- Guest list (paste from Excel), a personal link + QR per guest, Telegram/SMS sharing, "link opened" signal
- RSVP dashboard with CSV export; printable A5 cards (one or all guests) and a share image
- Cards & wishes inbox: approve, hide, favourite, download, keepsake PDF
- Packages paid by Chapa (Telebirr, CBE Birr, card) or Telebirr transfer verified by an admin; receipts
- Delete a wedding and all its personal data

**Guests** (no account)
- Wedding page in Amharic or English with countdown, map link, RSVP (works without JavaScript)
- Personal links that greet them by name; rich link previews on Telegram/WhatsApp
- Card studio: 4 designs or a plain message, optional photo, public or private; wishes wall; report button

**Admins**
- Overview, payment verification queue, reports queue, users, weddings, package prices, audit log

## Quick start

```bash
pnpm install
cp .env.example .env            # point DATABASE_URL at a local Postgres 16
pnpm db:migrate
pnpm dev                        # http://localhost:3000
```

Full instructions: [docs/SETUP.md](docs/SETUP.md). Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Production build (standalone output) |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript |
| `pnpm test` | Unit + integration tests (needs `wedding_test` database) |
| `pnpm test:e2e` | Playwright on phone and desktop (needs a running server) |
| `pnpm db:generate` | Create a migration after editing `src/lib/db/schema.ts` |
| `pnpm db:migrate` | Apply migrations |
| `pnpm admin:grant <email>` | Make a user an admin |
| `pnpm cleanup` | Delete expired sessions and old rate-limit rows (run daily) |

## Docs

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — how it fits together
- [DATABASE.md](docs/DATABASE.md) — tables and rules
- [API.md](docs/API.md) — server actions and HTTP endpoints
- [PROGRESS.md](docs/PROGRESS.md) — milestone checklist, open issues, launch checklist
- [PAYMENTS.md](docs/PAYMENTS.md) — payment setup and rules
- [DEPLOYMENT.md](docs/DEPLOYMENT.md) — server setup, backups
- [adr/](docs/adr) — key decisions
