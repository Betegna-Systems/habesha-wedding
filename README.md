# Selamta — Ethiopian digital wedding platform

> "Selamta" (ሰላምታ) is a **working name**. Replace it in `messages/*.json` and `src/components/site/logo.tsx` once the brand is final.

Couples create a bilingual (Amharic/English) wedding invitation page with Ethiopian and Gregorian dates, share one link, and collect RSVPs. Guests never need an account.

**Status:** Milestone 1 (thin slice) complete. Next: M2. See [docs/PROGRESS.md](docs/PROGRESS.md).

## What works today

- Register / log in / log out (database sessions, Argon2id, rate limits)
- Create a wedding from one of two templates (Habesha Gold, Modern Minimal)
- Structured editor with live phone/desktop preview, autosave, dual-calendar dates, schedule, accent colours, section toggles, page language
- Publish / unpublish, copy link, share to Telegram
- Public page `/w/<slug>` in Amharic or English with countdown and an RSVP form that works without JavaScript
- Guests can change their RSVP later from the same phone (capability token cookie)
- Couple's RSVP dashboard with totals and CSV export (opens correctly in Excel, including Amharic)
- Landing page and a clearly labelled demo wedding, both languages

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

## Docs

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — how it fits together
- [DATABASE.md](docs/DATABASE.md) — tables and rules
- [API.md](docs/API.md) — server actions and HTTP endpoints
- [PROGRESS.md](docs/PROGRESS.md) — milestone checklist and open issues
- [adr/](docs/adr) — key decisions
