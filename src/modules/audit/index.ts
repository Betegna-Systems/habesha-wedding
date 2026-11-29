import "server-only";
import { db, schema } from "@/lib/db";
import { newId } from "@/lib/crypto";

export async function audit(entry: {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string;
  ip?: string;
  details?: Record<string, unknown>;
}) {
  await db.insert(schema.auditLogs).values({ id: newId(), ...entry });
}
