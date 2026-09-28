import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { cache } from "react";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

const COOKIE_NAME = "memorybook_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const key = new TextEncoder().encode(env.AUTH_SECRET);

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarKey: string | null;
};

export async function createSession(userId: string): Promise<void> {
  // The session carries the account's current epoch rather than a timestamp
  // to compare against. Moving the epoch — a password change, or signing out
  // everywhere — makes every cookie that quotes the old one stop working,
  // and comparing two exact values means the app's clock and the database's
  // clock never have to agree about anything.
  const account = await db.user.findUnique({ where: { id: userId }, select: { sessionsFrom: true } });

  const token = await new SignJWT({ sub: userId, epoch: account?.sessionsFrom.getTime() ?? 0 })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(key);

  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

/**
 * Resolves the signed-in user, or null. Memoised per request so that a page
 * rendering a dozen server components still only hits Postgres once.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;

    const user = await db.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, avatarKey: true, sessionsFrom: true, closedAt: true },
    });
    if (!user || user.closedAt) return null;

    // A cookie quoting a superseded epoch is refused, which is what makes
    // "sign out everywhere" mean something on a phone somebody has lost.
    if (payload.epoch !== user.sessionsFrom.getTime()) return null;

    return { id: user.id, email: user.email, name: user.name, avatarKey: user.avatarKey };
  } catch {
    // Expired, tampered with, or signed by a rotated secret.
    return null;
  }
});

/** Throws if nobody is signed in. Route handlers should catch and 401. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthenticatedError();
  return user;
}

export class UnauthenticatedError extends Error {
  constructor() {
    super("Not signed in");
    this.name = "UnauthenticatedError";
  }
}
