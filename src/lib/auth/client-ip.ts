import { headers } from "next/headers";

/**
 * Best-effort client address for rate-limit bucketing. Behind Vercel this is
 * set by the platform; locally it falls back to a constant, which simply
 * means one shared bucket in development.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return h.get("x-real-ip") ?? "local";
}
