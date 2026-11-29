import "server-only";
import { headers } from "next/headers";

/**
 * Client IP as seen by the reverse proxy. Nginx sets X-Real-IP; we only trust it because
 * the app port is not exposed directly (see infra/docker-compose.yml).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

export async function userAgent(): Promise<string> {
  return (await headers()).get("user-agent")?.slice(0, 300) ?? "";
}
