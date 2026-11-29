"use server";

import { refresh } from "next/cache";
import { currentUser } from "@/modules/identity";
import { audit } from "@/modules/audit";
import { deleteMessage, moderateMessage, type ModerationAction } from "./service";

export async function moderateAction(messageId: string, action: ModerationAction | "delete"): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  try {
    if (action === "delete") await deleteMessage(user, messageId);
    else await moderateMessage(user, messageId, action);
    if (action === "hide" || action === "delete") {
      await audit({ actorId: user.id, action: `message.${action}`, targetType: "message", targetId: messageId });
    }
    refresh();
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
