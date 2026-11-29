# Development setup

Requirements: Node 22, pnpm 10, PostgreSQL 16 (local install or `docker run -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:16-alpine`).

```bash
pnpm install
cp .env.example .env
createdb wedding && createdb wedding_test     # or via psql
pnpm db:migrate
DATABASE_URL=postgres://postgres:postgres@localhost:5432/wedding_test pnpm db:migrate
pnpm dev
```

## Tests

```bash
pnpm test                    # uses DATABASE_URL or wedding_test by default (see tests/setup.ts)
pnpm build && cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public
# Two servers: one with payments off, one with payments on (for tests/e2e/payments.spec.ts).
# RATE_LIMIT_MULTIPLIER is for test servers only — e2e registers many accounts from one IP.
RATE_LIMIT_MULTIPLIER=50 PORT=3000 PAYMENTS_REQUIRED=false node .next/standalone/server.js &
RATE_LIMIT_MULTIPLIER=50 PORT=3001 APP_URL=http://localhost:3001 PAYMENTS_REQUIRED=true MANUAL_PAYMENT_TELEBIRR=0911000000 node .next/standalone/server.js &
pnpm test:e2e                # set CHROME_PATH=/usr/bin/google-chrome to use a system Chrome
```

## Make yourself an admin

```bash
pnpm admin:grant you@example.com     # then open /en/admin
```

`db:migrate`, `admin:grant`, `cleanup` and `test:e2e` read `.env` when the shell has no `DATABASE_URL`.

## Windows (PowerShell)

Postgres via Docker Desktop:

```powershell
docker run -d --name wedding-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -v wedding-pg:/var/lib/postgresql/data postgres:16-alpine
docker exec wedding-db createdb -U postgres wedding
docker exec wedding-db createdb -U postgres wedding_test
```

App:

```powershell
corepack enable
pnpm install
Copy-Item .env.example .env
pnpm db:migrate
pnpm dev                                   # http://localhost:3000
```

Unit/integration tests (they wipe tables, so point them at wedding_test):

```powershell
$env:DATABASE_URL = "postgres://postgres:postgres@localhost:5432/wedding_test"
pnpm db:migrate
pnpm test
Remove-Item Env:DATABASE_URL
```

Integration tests truncate tables in the test database. Never point them at real data.

## Changing the schema

1. Edit `src/lib/db/schema.ts`.
2. `pnpm db:generate --name short-description` and review the SQL in `drizzle/`.
3. `pnpm db:migrate`.

## Adding a template

1. Create `src/templates/<key>.tsx` exporting a component that takes `TemplateProps`.
2. Add the key to `templateKeys` and `templateMeta` in `src/templates/registry.ts`, and to `templateComponents` in `src/templates/index.tsx`.
3. Use only CSS variables `--accent`, `--accent-ink`, `--accent-soft` for colour so accent choices work. Text in accent colour must use `--accent-ink`.

## Adding UI text

Add the key to **both** `messages/en.json` and `messages/am.json`. TypeScript fails if Amharic is missing a key.
