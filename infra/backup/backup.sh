#!/usr/bin/env bash
# Nightly backup: Postgres dump + photos from the media volume, kept 14 days, optionally copied off-server.
# cron: 30 2 * * *  /opt/habesha-wedding/infra/backup/backup.sh >> /var/log/wedding-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE="docker compose -f docker-compose.yml"
STAMP=$(date +%F-%H%M)
DEST=${BACKUP_DIR:-/var/backups/habesha-wedding}
mkdir -p "$DEST/$STAMP"

# 1. Database (custom format: compressed, restorable table by table)
$COMPOSE exec -T postgres pg_dump -U wedding -Fc wedding > "$DEST/$STAMP/db.dump"

# 2. Photos: copy the app's storage folder (the media volume) out of the container.
#    (With STORAGE_DRIVER=s3, back up the bucket with your provider's tools instead.)
$COMPOSE cp app:/app/storage "$DEST/$STAMP/media"

# 3. Keep 14 days locally; copy off-server if configured (e.g. user@backup-host:/srv/wedding-backups)
find "$DEST" -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
if [ -n "${BACKUP_REMOTE:-}" ]; then rsync -a "$DEST/$STAMP" "$BACKUP_REMOTE/"; fi
echo "Backup $STAMP done: $(du -sh "$DEST/$STAMP" | cut -f1)"
