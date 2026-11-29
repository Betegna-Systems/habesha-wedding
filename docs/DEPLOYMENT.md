# Deployment (single VPS)

> Hosting location is pending legal advice on Ethiopia's Personal Data Protection Proclamation No. 1321/2024 (possible data localisation). The stack is portable: any Linux VPS with Docker.

```bash
git clone <repo> && cd wedding-platform
cp infra/.env.example infra/.env        # set strong passwords and APP_URL
mkdir -p infra/certs                    # fullchain.pem + privkey.pem (certbot)
docker compose -f infra/docker-compose.yml up -d --build
```

What happens: Postgres starts → `migrate` applies SQL migrations and exits → `app` starts → Nginx serves HTTPS on 443 and redirects 80.

- Postgres and the app are **not** published to the host; only Nginx is. The app trusts `X-Real-IP` for rate limiting because of this — keep it that way.
- MinIO holds photos in a private `media` bucket (created by `minio-init`). It is not published to the host. Back up the `miniodata` volume along with Postgres.

## Health and housekeeping

- `GET /api/health` → `{"ok":true}` when the app can reach the database (used by the Docker healthcheck; point an uptime monitor at it).
- Daily: `docker compose -f infra/docker-compose.yml run --rm migrate node --experimental-strip-types scripts/cleanup.mts` (expired sessions, old rate-limit rows).
- First admin: register normally, then `docker compose -f infra/docker-compose.yml run --rm migrate node --experimental-strip-types scripts/grant-admin.mts you@example.com`.

## Backups

`infra/backup/backup.sh` dumps Postgres and mirrors the MinIO bucket, keeps 14 days, and copies off-server when `BACKUP_REMOTE` is set. Run it from cron nightly. Practise a restore with [infra/backup/restore.md](../infra/backup/restore.md) before launch.

## Not verified yet

The Docker image was not built in the development sandbox (no Docker daemon). The standalone server and the container's migration command were run directly and pass the full test suite. CI (`.github/workflows/ci.yml`) builds the image on every push.
