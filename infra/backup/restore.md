# Restore drill

Do this once before launch and then quarterly, on a spare server. `B=/var/backups/habesha-wedding/<stamp>`

1. Start storage only: `docker compose -f infra/docker-compose.yml up -d postgres minio minio-init`
2. Database: `docker compose -f infra/docker-compose.yml exec -T postgres pg_restore -U wedding -d wedding --clean --if-exists < $B/db.dump`
3. Media:
   ```
   docker compose -f infra/docker-compose.yml cp $B/media minio:/tmp/media-restore
   docker compose -f infra/docker-compose.yml exec -T minio sh -c 'mc alias set local http://localhost:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" && mc mirror /tmp/media-restore local/media'
   ```
4. Start everything (`up -d`). Open a published wedding page and check its photo, an RSVP list and a card download.
5. Note how long it took: that's your recovery time.
