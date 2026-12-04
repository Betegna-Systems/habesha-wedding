# Test deployment on Vercel

Vercel is the quickest way to get a public HTTPS test site: Chapa and Telegram webhooks work, every Git branch gets its own preview URL, and there is no server to manage. For the real launch, use either Vercel Pro or the VPS setup in [DEPLOYMENT.md](DEPLOYMENT.md): the free Hobby plan is for **non-commercial, personal use only**.

Vercel has no database and no permanent disk, so the stack is:

| Piece | Service | Free tier |
| --- | --- | --- |
| App | Vercel (Hobby) | yes |
| Database | Neon Postgres, added from the Vercel Marketplace | yes |
| Photos | Cloudflare R2 (S3-compatible) | 10 GB |
| Email | Resend | 100 / day |

## 1. Database: Neon

1. In Vercel: **Storage → Create Database → Neon**. Pick the **Frankfurt (eu-central-1)** region: it's the closest to Ethiopia and matches `vercel.json` (`fra1`).
2. Connect it to the project (after step 3), for **Production and Preview**. Neon adds `DATABASE_URL` (pooled, for the app) and `DATABASE_URL_UNPOOLED` (direct, used by migrations). The app detects the pooled host and adjusts itself (small pool, no prepared statements).

## 2. Photos: Cloudflare R2

1. Cloudflare dashboard → **R2 → Create bucket**, e.g. `wedding-media`. Keep it private (no public access): the app serves photos itself after its access checks.
2. **R2 → Manage API tokens → Create API token**: permission *Object Read & Write*, limited to that bucket. Copy the **Access Key ID**, **Secret Access Key** and the **S3 endpoint** (`https://<account-id>.r2.cloudflarestorage.com`).

## 3. Import the project

1. Vercel → **Add New → Project** → import `Betegna-Systems/habesha-wedding` from GitHub. Framework: Next.js (detected). Leave build settings as they are: `vercel.json` sets the build command (`pnpm db:migrate && pnpm build`, so each deploy applies new migrations), the Frankfurt region and a daily cleanup job.
2. Before the first deploy, add the environment variables below (**Settings → Environment Variables**).

| Variable | Value |
| --- | --- |
| `APP_URL` | `https://<your-project>.vercel.app` (no trailing slash) |
| `STORAGE_DRIVER` | `s3` |
| `S3_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `S3_BUCKET` | `wedding-media` |
| `S3_ACCESS_KEY` / `S3_SECRET_KEY` | from the R2 token |
| `S3_REGION` | `auto` |
| `SMTP_URL` | `smtps://resend:<re_ API key>@smtp.resend.com:465` |
| `EMAIL_FROM` | `Selamta <onboarding@resend.dev>` until your domain is verified in Resend, then e.g. `Selamta <hello@mail.yourdomain.com>` |
| `CRON_SECRET` | a long random string (Vercel sends it to `/api/cron/cleanup`) |
| `PAYMENTS_REQUIRED` | `false` to start; `true` + `MANUAL_PAYMENT_TELEBIRR=09…` to test payments |
| `VENDOR_FOUNDING_DAYS` | `90` |
| `VERCEL_SUPPORT_LARGE_REQUEST_BODY` | optional, `1`: raises the upload limit from 4.5 MB to 20 MB (public beta) |

Optional, when you test them: `CHAPA_SECRET_KEY`, `CHAPA_WEBHOOK_SECRET` (webhook URL `https://<app>/api/v1/payments/chapa/webhook`), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` ([VENDORS.md](VENDORS.md)).

3. **Deploy.** The build log should show `Migrations applied.` before `next build`.

## 4. Make yourself admin

Register on the site, then from your PC (PowerShell), using the **unpooled** Neon URL from the Vercel project's environment variables:

```powershell
$env:DATABASE_URL = "postgres://...unpooled-host.../neondb?sslmode=require"
pnpm admin:grant you@example.com
Remove-Item Env:DATABASE_URL
```

## 5. Check it

- `https://<app>/api/health` returns `{"ok":true,…}`.
- Register → the confirmation email arrives (with `onboarding@resend.dev` only at your Resend account's address).
- Create a wedding, upload a couple photo, publish, open `/w/<slug>` on your phone.
- Admin → Vendors → *Add sample vendors* (writes photos to R2).

## Limits to know on Vercel

- **Request bodies: 4.5 MB.** The browser shrinks photos before upload (longest side 2400 px, usually ~1 MB), so phone photos fit. A photo the browser can't decode (HEIC outside Safari) is sent as-is and may hit the limit; `VERCEL_SUPPORT_LARGE_REQUEST_BODY=1` raises it to 20 MB.
- **Responses: 4.5 MB.** The printable PDF of *all* guests or a keepsake PDF with many card photos can exceed it for very large weddings. Test with your biggest realistic wedding; if it fails, use the VPS for launch.
- **Preview deployments share the database** unless you enable Neon branching for previews in the Neon integration settings. Previews also run migrations: merge migration changes deliberately.
- **Hobby is non-commercial.** Move to Pro (or the VPS) before taking real payments.
