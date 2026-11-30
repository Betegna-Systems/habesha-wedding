# API

M1 uses Next.js server actions for all mutations (POST, Origin-checked) plus one HTTP route.

## Server actions

| Action | File | Auth | Input → result |
| --- | --- | --- | --- |
| `registerAction` | `modules/identity/actions.ts` | none, rate-limited | fullName, email, password → session cookie, redirect to new wedding |
| `loginAction` | same | none, rate-limited | email, password, next? → session cookie, redirect |
| `logoutAction` | same | session | → cookie cleared |
| `createWeddingAction` | `modules/wedding/actions.ts` | session | brideName, groomName, date, templateKey → redirect to editor |
| `saveWeddingAction(id, draft)` | same | editor+ | `{templateKey, defaultLocale, config}` → `{ok, savedAt}` or `{ok:false, error, issues}` |
| `setPublishedAction(id, bool)` | same | owner | → `{ok}` |
| `addGuestAction` / `pasteGuestsAction` | `modules/guest/actions.ts` | editor+ | name, phone, householdSize / pasted list → guests with personal links |
| `deleteGuestAction(id)` / `regenerateInvitationAction(id)` | same | editor+ | → `{ok}` |
| `submitRsvpAction` | `modules/rsvp/actions.ts` | none, rate-limited | slug, invite?, guestName, status, attendeeCount, … → `{status:"saved", updated}`; sets edit-token cookie |

## HTTP

### `GET /api/v1/weddings/{id}/rsvps.csv?lang=en|am`

Session cookie required; caller must be a member of the wedding. Returns `text/csv` (UTF-8 with BOM). `401` without session, `404` for unknown or inaccessible weddings. Cells starting with `= + - @` are prefixed with `'` to prevent spreadsheet formula injection.

### `GET /i/{token}`

Personal invitation page. Shows the published wedding with the guest's name; the RSVP is recorded against that guest. Unknown, revoked or unpublished → not-found page. Sends `Referrer-Policy: no-referrer` and `noindex`.

### `POST /api/v1/weddings/{id}/photo` · `DELETE /api/v1/weddings/{id}/photo`

Upload, replace or remove the couple photo. Session required (editor or owner); same-origin only (`Sec-Fetch-Site`/`Origin` check); 30 uploads/hour per user. POST body is `multipart/form-data`: `file` (JPEG/PNG/WebP/AVIF, ≤ 10 MB), `crop` (JSON `{x,y,width,height}` in pixels of the rotated image, or `null`), `consent` (`"true"`). Returns `{id,width,height}`. Errors: `400 invalidImage|consent|invalid`, `401`, `403`, `404`, `413 tooLarge`, `429`.

### `GET /media/{assetId}?w=600|1200`

Serves a processed image. Public (cached a year, immutable) if the wedding is published; otherwise only to the wedding's members (`no-store`). Missing and private look the same (`404`).

### `GET /api/v1/weddings/{id}/print.pdf?lang=&guest=<id>|guests=all`

Members only; 30/hour. A5 PDF, one invitation per page with a QR code: the wedding page, one guest's personal link (`guest=`), or every guest (`guests=all`, max 200, else `413`).

### `GET /api/v1/weddings/{id}/share.png?lang=`

Members only. 1080×1350 PNG of the invitation for social apps.

### `POST /api/v1/public/weddings/{slug}/messages`

Guests send a card or wish (no account). Same-origin; 10/hour per IP per wedding, 500/hour per wedding. `multipart/form-data`: `kind` card|wish, `senderName`, `body` (≤600), `cardTemplateKey` (elegant|habesha|floral|gold), `visibility` public|private, `locale`, `invite?`, `file?` + `consent=true`. `website` is a honeypot. Always stored as pending.

### `POST /api/v1/messages/{id}/report`

JSON `{reason: inappropriate|spam|personal|other}`. Only for approved public messages on published weddings. 10/hour per IP.

### `GET /api/v1/messages/{id}/card.png` · `GET /api/v1/weddings/{id}/keepsake.pdf`

Members only. One card as PNG; all approved cards and wishes as a PDF (max 300).

Server actions: `moderateAction(id, approve|hide|favorite|unfavorite|delete)` — editor+.

### Payments

- `POST /api/v1/payments/chapa/webhook` — signature checked (`x-chapa-signature` or `chapa-signature`), then the order is confirmed via Chapa's verify API. `GET` on the same path handles Chapa's callback (`?trx_ref=`). Neither marks anything paid by itself.
- Server actions: `startCheckoutAction` (owner; creates an order, redirects to Chapa or the manual instructions), `submitManualAction` (owner), `reviewManualAction` (admin), `updatePlanAction` (admin).
- Pages: `/{locale}/dashboard/weddings/{id}/checkout`, `…/checkout/return?tx_ref=`, `/{locale}/dashboard/billing`, `/{locale}/dashboard/billing/{orderId}` (receipt).

### Vendors (see [VENDORS.md](VENDORS.md))

- `POST /api/v1/vendor/photos` — multipart `file`, `consent=true`; adds a portfolio photo to the signed-in user's listing (same-origin, 60/hour, max 15).
- `POST /api/v1/telegram/webhook` — Telegram bot updates; requires the `X-Telegram-Bot-Api-Secret-Token` header. Handles `/start <code>` only.
- `GET /media/{id}` also serves vendor photos (public once approved; otherwise owner/admin).
- Server actions: `saveVendorProfileAction`, `submitVendorAction`, `vendorPhotoAction(id, cover|delete)`, `disconnectTelegramAction`, `setQuoteStatusAction` (vendor owner); `shortlistAction`, `requestQuoteAction` (30/day), `updateWeddingVendorAction` (wedding editor+); `reviewVendorAction` (admin).
- Pages: `/{locale}/vendors?category=&city=`, `/{locale}/vendors/{slug}`, `/{locale}/dashboard/business`, `…/business/requests`, `/{locale}/dashboard/weddings/{id}/vendors`.

### Admin

`/{locale}/admin?tab=overview|orders|vendors|reports|users|weddings|plans|audit`. Admins only (others get 404). Every sensitive admin action is written to `audit_logs`.
