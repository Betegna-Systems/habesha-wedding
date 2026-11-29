# Database

PostgreSQL 16. Schema in `src/lib/db/schema.ts`; migrations in `drizzle/` (generated with `pnpm db:generate`, applied with `pnpm db:migrate`). Primary keys are UUIDv7 generated in the app.

## Tables (M1)

| Table | Purpose | Notes |
| --- | --- | --- |
| `users` | Couples and admins | Unique on `lower(email)`. `role`: couple/admin. `email_verified_at` unused until an email provider exists. |
| `sessions` | Login sessions | PK is SHA-256 of the cookie token. Cascade-deleted with the user. |
| `weddings` | One wedding page | `slug` unique; `config` JSONB validated by `weddingConfigSchema`; `starts_at` derived from config; `status` draft/published; `paid_at` reserved for M4. |
| `wedding_members` | Who can access a wedding | `(wedding_id, user_id)` PK; role owner/editor/viewer. The creator is `owner`. Access is checked here, never by `owner_id` alone. |
| `rsvps` | Guest answers | `edit_token_hash` unique; `attendee_count` is 0 when declined. |
| `rate_limits` | Fixed-window counters | Key like `login-ip:<ip>`. Safe to truncate. |
| `audit_logs` | Sensitive actions | register, wedding create/publish/unpublish. Append-only by convention. |

## Rules

- Every guest-facing row carries `wedding_id`, and services check access before reading or writing it.
- Tokens (session, RSVP) are stored only as hashes.
- `weddings.config` is only written after full validation; partial or invalid drafts are rejected.

## Planned (from the plan doc)

M2: `guests`, `invitations`, `media_assets`. M3: `messages`, `reports`. M4: `plans`, `orders`, `payments`.
