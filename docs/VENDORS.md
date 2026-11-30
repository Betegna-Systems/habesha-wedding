# Vendor marketplace (Phase A)

Wedding businesses (decor houses, photographers, wedding cars, DJs, …) list themselves; couples find them, save them to a wedding, and ask for a quote with the wedding's date, city and guest count already filled in.

## Flows

**Vendor**
1. Registers (any account; `/{locale}/register?next=/{locale}/dashboard/business`) and opens **My business**.
2. Fills in the listing: name, category, cities, description, "packages from" price, phone, Telegram/Instagram/TikTok/website, and for verification only the trade license number and TIN.
3. Uploads 3–15 portfolio photos (consent required; processed like couple photos: WebP 600/1200, metadata stripped). The first photo is the cover.
4. **Send for review** → status `pending`. Draft and pending listings are visible only to the owner and admins.
5. Gets quote requests in **Quote requests** (and on Telegram, if connected) and marks each one *I replied*, *Booked* or *Not available*.

**Admin**: `/{locale}/admin?tab=vendors` lists pending first, with license/TIN and contact details. *Approve*, *Ask for changes* (with a note the vendor sees) or *Suspend*. Every decision is in the audit log.

**Couple**
1. Browses `/{locale}/vendors` (category chips, city filter) and opens a profile.
2. **Save to my wedding** (shortlist) and/or **Ask for a quote**. One request per vendor per wedding; the vendor sees the couple's name, phone, date, city, guest count and message (stated on the form).
3. The wedding's **Vendors** tab shows the shortlist, quote status, and lets them mark a vendor **booked**.
4. Booked vendors are credited on the published wedding page ("Our wedding vendors"), unless the couple unticks "Credit on our wedding page". Suspended vendors disappear from credits and the directory automatically.

## Plans (Phase B)

- **Founding period:** a vendor's first approval gives `VENDOR_FOUNDING_DAYS` free listing days (default 90; set 0 to stop offering it). The listing shows a "Founding vendor" badge.
- **Paid plans** (Admin → Plans, editable): *Standard listing* ETB 600 / 30 days and *Featured* ETB 1,500 / 30 days (top of its category + "Featured" badge). Paid through the same Chapa / Telebirr flow as wedding packages; each purchase adds its days on top of any time left.
- **Enforcement is off until you turn it on:** with `VENDOR_PAYMENTS_REQUIRED=true`, approved vendors whose listing time has run out disappear from the directory, profiles, shortlists and credits (the owner still sees their page and the Plan tab). Leave it off during launch.
- Orders now belong to either a wedding or a vendor (database check constraint); receipts, the Payments page and Admin → Orders show both.

## Reviews (Phase B)

- Only a couple who marked the vendor **booked** can review, once per wedding, from the wedding day on (Addis Ababa date). Profiles show "Verified booking", the first name and the wedding month.
- The vendor can reply publicly once, and can *report* a review; it can't delete one.
- Admin → Vendors → Reviews lists reported ones first; *Hide* / *Show again* (audited).

## Availability calendar (Phase B)

- Vendor dashboard → Calendar: tap a day to mark it busy. Marking a quote *Booked* adds its date automatically (and removes it if un-booked).
- The directory has an "Available on" date filter; a couple's wedding Vendors tab links to vendors free on their date, and each profile tells the couple whether the vendor is free on their date.

## Rules worth knowing

- Edits by an approved vendor go live immediately. Admins can suspend a listing that changes into something it shouldn't be.
- Public profile data never includes license number, TIN, Telegram chat ID or review notes (`getVendorProfile` returns an explicit field list).
- One business per user account.

## Sample listings

Admin → Vendors → **Add sample vendors** adds 16 approved demo listings across all categories, so the directory isn't empty before real vendors join. They're named "Sample …", carry a **Sample listing** badge, use generated artwork instead of photos, show no contact details, can't be saved, quoted or credited, and are always listed after real vendors. **Remove sample vendors** deletes them, their placeholder accounts and their images. Remove them before launch.

## Telegram alerts (optional)

Without these settings everything works; vendors just see requests in their dashboard.

1. Create a bot with [@BotFather](https://t.me/BotFather) → copy the token and the bot's username.
2. Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME` and a long random `TELEGRAM_WEBHOOK_SECRET` (in `.env`, or `infra/.env` for Docker). Restart the app.
3. Register the webhook once (replace the values):
   ```bash
   curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     -d url="https://your-domain.com/api/v1/telegram/webhook" \
     -d secret_token="$TELEGRAM_WEBHOOK_SECRET" \
     -d allowed_updates='["message"]'
   ```
   The webhook needs a public HTTPS URL, so it won't work on `localhost`.
4. A vendor taps **Connect Telegram** → the bot opens with a one-time code → the bot replies "Connected!". New quote requests are then sent to that chat in the vendor's language.

## Not built yet

Monthly lead reports sent automatically (send them by hand for now: see the outreach kit) · vendor analytics (profile views) · more cities.
