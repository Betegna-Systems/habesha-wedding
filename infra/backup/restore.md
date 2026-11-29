# Restore drill

Do this once before launch and then quarterly, on a spare server. `B=/var/backups/habesha-wedding/<stamp>`

1. Start the database only: `docker compose -f infra/docker-compose.yml up -d postgres`
2. Database: `docker compose -f infra/docker-compose.yml exec -T postgres pg_restore -U wedding -d wedding --clean --if-exists < $B/db.dump`
3. Start everything (`up -d`), then put the photos back and fix their owner:
   ```
   docker compose -f infra/docker-compose.yml cp $B/media/. app:/app/storage
   docker compose -f infra/docker-compose.yml exec -u root app chown -R app:app /app/storage
   ```
4. Open a published wedding page and check its photo, an RSVP list and a card download.
5. Note how long it took: that's your recovery time.
