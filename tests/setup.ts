process.env.DATABASE_URL ??= "postgres://postgres@localhost:5432/wedding_test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
process.env.STORAGE_DIR ??= mkdtempSync(path.join(tmpdir(), "wedding-storage-"));
process.env.EMAIL_OUTBOX_DIR ??= mkdtempSync(path.join(tmpdir(), "wedding-outbox-"));
