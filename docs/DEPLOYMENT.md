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

## Backups (to finish in M5)

Nightly logical dump, kept 14 days, copied off the server:

```bash
docker compose -f infra/docker-compose.yml exec -T postgres pg_dump -U wedding -Fc wedding > backup-$(date +%F).dump
```

A restore drill is part of the M5 gate.

## Not verified yet

The Docker image was not built in the development sandbox (no Docker daemon). The standalone server and the container's migration command were run directly and pass the full test suite. CI (`.github/workflows/ci.yml`) builds the image on every push.
