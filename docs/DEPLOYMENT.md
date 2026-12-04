# Deployment (single VPS)

> Just want a public test site? See [DEPLOY-VERCEL.md](DEPLOY-VERCEL.md) (Vercel + Neon + Cloudflare R2). This page is the self-hosted VPS setup.

> Hosting location is pending legal advice on Ethiopia's Personal Data Protection Proclamation No. 1321/2024 (possible data localisation). The stack is portable: any Linux VPS with Docker.

```bash
git clone <repo> && cd wedding-platform
cp infra/.env.example infra/.env        # set strong passwords and APP_URL
mkdir -p infra/certs                    # fullchain.pem + privkey.pem (certbot)
docker compose -f infra/docker-compose.yml up -d --build
```

What happens: Postgres starts → `migrate` applies SQL migrations and exits → `app` starts → Nginx serves HTTPS on 443 and redirects 80.

- Postgres and the app are **not** published to the host; only Nginx is. The app trusts `X-Real-IP` for rate limiting because of this — keep it that way.
- Photos live on the `media` volume (mounted at `/app/storage`). MinIO was dropped: it stopped publishing Docker images in late 2025. For a cloud bucket set `STORAGE_DRIVER=s3` and the `S3_*` values.

## Health and housekeeping

- `GET /api/health` → `{"ok":true}` when the app can reach the database (used by the Docker healthcheck; point an uptime monitor at it).
- Daily: `docker compose -f infra/docker-compose.yml run --rm migrate node --experimental-strip-types scripts/cleanup.mts` (expired sessions, old rate-limit rows).
- First admin: register normally, then `docker compose -f infra/docker-compose.yml run --rm migrate node --experimental-strip-types scripts/grant-admin.mts you@example.com`.

## Backups

`infra/backup/backup.sh` dumps Postgres and copies the photos, keeps 14 days, and copies off-server when `BACKUP_REMOTE` is set. Run it from cron nightly. Practise a restore with [infra/backup/restore.md](../infra/backup/restore.md) before launch.

## Try it on your laptop first

In `infra/.env` set `APP_URL=http://localhost:8080` and uncomment the "Local test" lines (`NGINX_CONF=local.conf`, `HTTP_PORT=8080`, `HTTPS_PORT=8443`). That serves plain HTTP on http://localhost:8080 with no certificates. Never use `local.conf` on a public server.

## What has been verified

Docker Hub is unreachable from the development sandbox, so the image itself has not been built there. Verified instead: `next build` with no `DATABASE_URL` (as inside `docker build`); the image's file layout (standalone server, `/app/migrate` migrations run with `node --experimental-strip-types`); the app running as a non-root user with local photo storage; and both Nginx configs (`nginx -t`; the full e2e suite through `local.conf`). CI (`.github/workflows/ci.yml`) builds the image on every push.
