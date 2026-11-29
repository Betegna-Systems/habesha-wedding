# Payments

One-time payment per wedding. Packages live in the `plans` table (seeded: Essential ETB 1,499 · Celebration ETB 2,999 · Royal ETB 5,999) and are edited in **/admin → Packages**. Orders snapshot the price.

## Settings (environment)

| Variable | Meaning |
| --- | --- |
| `PAYMENTS_REQUIRED` | `true`: publishing needs a paid package (default in production). `false`: publishing is free (development, pilots). |
| `CHAPA_SECRET_KEY` | Enables "Pay online" via Chapa (Telebirr, CBE Birr, cards). |
| `CHAPA_WEBHOOK_SECRET` | The webhook secret hash set in the Chapa dashboard. |
| `CHAPA_BASE_URL` | Optional; defaults to `https://api.chapa.co`. |
| `MANUAL_PAYMENT_TELEBIRR` | A Telebirr merchant/phone number. Enables "Pay by Telebirr transfer"; an admin verifies each one. |

At least one method must be configured when `PAYMENTS_REQUIRED=true`.

## Rules

- An order is **never** marked paid from a redirect, callback or webhook alone. Each of those only calls `confirmChapaPayment`, which asks Chapa's verify API and checks `status`, `tx_ref`, currency and amount (≥ the order's snapshot). Mismatches mark the order failed and are written to the audit log.
- Marking paid is idempotent (row lock + "already paid" check + unique payment per order), so the return page and webhook can race safely.
- Manual Telebirr: the couple submits the transaction ID from their SMS (6–32 letters/digits); an admin checks the merchant statement and approves/rejects in **/admin → Payments**. Approvals record `payments.verified_by` and an audit entry.
- Publish gate (`canPublish`): paid package required; premium designs (Orthodox Blessing, Romantic Floral) need Celebration or Royal.
- We store no card numbers, PINs or provider credentials beyond the server's own API keys.

## Before going live — must do

1. Create a Chapa merchant account (needs a registered business, TIN and bank account).
2. With **test keys**, run one real checkout and confirm the verify response matches what `src/modules/billing/chapa.ts` expects (`status: "success"`, `data.status`, `data.tx_ref`, `data.amount`, `data.currency`, `data.reference`). Chapa's public docs don't show the full response; adjust the parser if needed.
3. Set the webhook URL in the Chapa dashboard to `https://<your-domain>/api/v1/payments/chapa/webhook` and copy the secret hash to `CHAPA_WEBHOOK_SECRET`.
4. Decide the refund policy (Terms page placeholder).
