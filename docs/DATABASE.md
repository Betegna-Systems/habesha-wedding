# Database

PostgreSQL 16. Schema in `src/lib/db/schema.ts`; migrations in `drizzle/` (generated with `pnpm db:generate`, applied with `pnpm db:migrate`). Primary keys are UUIDv7 generated in the app.

## Tables

| Table | Purpose | Notes |
| --- | --- | --- |
| `users` | Couples and admins | Unique on `lower(email)`. `role`: couple/admin. `email_verified_at` unused until an email provider exists. |
| `sessions` | Login sessions | PK is SHA-256 of the cookie token. Cascade-deleted with the user. |
| `weddings` | One wedding page | `slug` unique; `config` JSONB validated by `weddingConfigSchema`; `starts_at` derived from config; `status` draft/published; `paid_at` + `plan_id` set when an order is paid. |
| `wedding_members` | Who can access a wedding | `(wedding_id, user_id)` PK; role owner/editor/viewer. The creator is `owner`. Access is checked here, never by `owner_id` alone. |
| `rsvps` | Guest answers | `edit_token_hash` unique; `attendee_count` is 0 when declined; `guest_id` (unique, nullable) when answered through a personal link — one RSVP per guest. |
| `guests` | People a couple invites | `household_size` = people covered by one invitation. Max 2000 per wedding. |
| `invitations` | Personal links `/i/<token>` | 128-bit token stored **in plain text** so couples can copy links again; it only grants viewing the published page and answering as that guest. "New link" revokes the old one. `first_opened_at` is a signal, not proof of reading. |
| `media_assets` | Uploaded images | Only processed WebP variants (600/1200 px, metadata stripped) are stored, at `<storage_key>-<width>.webp`. `consent_at` records the uploader's confirmation. Replacing or removing a photo deletes its files. |
| `messages` | Cards and wishes from guests | `kind` card/wish; `status` pending/approved/hidden (default pending); `visibility` public/private; `photo_asset_id` (a `card_photo` media asset); `guest_id` when sent via a personal link. |
| `reports` | Flags on wall messages | `reason`, `status` open/resolved. Hiding a message resolves its reports. Admin review comes in M4. |
| `plans` | Packages | `code` unique, `price_santim`, `features` JSONB (premiumTemplates, personalLinks, cards, print), `active`. Seeded by migration 0005. |
| `orders` | A wedding package or vendor plan purchase | Exactly one of `wedding_id` / `vendor_id` (check constraint). | Price snapshot, `provider` chapa/manual, `tx_ref` unique, `manual_reference`, `status` pending/awaiting_verification/paid/failed/cancelled. |
| `payments` | Verified payments only | One per order (unique), unique `(provider, provider_ref)`, `verified_by` for manual approvals, raw provider response. |
| `vendors` | Wedding businesses | One per user (`owner_id` unique). `slug` unique; `category` and `cities` validated in code (`src/modules/vendor/catalog.ts`); `status` draft/pending/approved/rejected/suspended; `license_number`/`tin` admin-only; `telegram_chat_id` + one-time `telegram_link_code`. |
| `vendor_photos` | Portfolio images | Same processing as `media_assets`; lowest `sort` is the cover. Served through `/media/<id>`: public once the vendor is approved. |
| `wedding_vendors` | A couple's shortlist | `(wedding_id, vendor_id)` PK; `status` shortlisted/booked; `show_on_page` controls the credit on the wedding page. |
| `quote_requests` | Couple → vendor | Unique `(vendor_id, wedding_id)`. Date is copied from the wedding at request time; `status` new/replied/booked/declined (set by the vendor). Deleted with the wedding. |
| `vendor_reviews` | Verified reviews | Unique `(vendor_id, wedding_id)`; `rating` 1–5 (check); one `vendor_reply`; `status` visible/hidden; `reported_at` when the vendor flags it. |
| `vendor_busy_dates` | Vendor calendar | `(vendor_id, date)` PK; `source` manual/booking. |
| `rate_limits` | Fixed-window counters | Key like `login-ip:<ip>`. Safe to truncate. |
| `audit_logs` | Sensitive actions | register, wedding create/publish/unpublish. Append-only by convention. |

## Rules

- Every guest-facing row carries `wedding_id`, and services check access before reading or writing it.
- Tokens (session, RSVP) are stored only as hashes.
- `weddings.config` is only written after full validation; partial or invalid drafts are rejected.

