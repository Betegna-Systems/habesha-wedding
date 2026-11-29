"use server";

import { refresh } from "next/cache";
import { currentUser } from "@/modules/identity";
import { resolveReport } from "./service";

export async function resolveReportAction(reportId: string, action: "hide" | "dismiss") {
  const user = await currentUser();
  if (!user || user.role !== "admin") return { ok: false };
  await resolveReport(user, reportId, action);
  refresh();
  return { ok: true };
}
