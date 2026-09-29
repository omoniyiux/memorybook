import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import type { FamilyRole } from "@/generated/prisma/enums";

const TOKEN_TTL_DAYS = 14;

/**
 * The invitation link is the credential, so the database only ever holds its
 * hash. A leaked backup therefore can't be used to walk into a family's
 * archive, and the plain token exists only in the message the parent sends.
 */
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function invitationLink(token: string): string {
  return `${env.AUTH_URL.replace(/\/$/, "")}/invite/${token}`;
}

export async function createInvitation(params: {
  familyId: string;
  email: string;
  role: FamilyRole;
  invitedById: string;
}): Promise<{ token: string; link: string; id: string }> {
  const token = randomBytes(32).toString("base64url");

  const invitation = await db.invitation.create({
    data: {
      familyId: params.familyId,
      email: params.email.toLowerCase(),
      role: params.role,
      tokenHash: hashToken(token),
      invitedById: params.invitedById,
      expiresAt: new Date(Date.now() + TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
    },
    select: { id: true },
  });

  return { token, link: invitationLink(token), id: invitation.id };
}

export type PendingInvitation = {
  id: string;
  email: string;
  role: FamilyRole;
  familyName: string;
  invitedByName: string;
};

/** Looks up a live invitation without consuming it, for the landing screen. */
export async function peekInvitation(token: string): Promise<PendingInvitation | null> {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      family: { select: { name: true } },
      invitedBy: { select: { name: true } },
    },
  });

  if (!invitation) return null;
  if (invitation.acceptedAt || invitation.revokedAt) return null;
  if (invitation.expiresAt.getTime() < Date.now()) return null;

  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    familyName: invitation.family.name,
    invitedByName: invitation.invitedBy.name,
  };
}

/**
 * Redeems an invitation for a signed-in user. The address on the invitation
 * must be the address they signed in with, so a forwarded link can't be used
 * by whoever happens to open it.
 */
export async function acceptInvitationForUser(
  token: string,
  user: { id: string; email: string },
): Promise<boolean> {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, familyId: true, email: true, role: true, expiresAt: true, acceptedAt: true, revokedAt: true },
  });

  if (!invitation) return false;
  if (invitation.acceptedAt || invitation.revokedAt) return false;
  if (invitation.expiresAt.getTime() < Date.now()) return false;
  if (!sameEmail(invitation.email, user.email)) return false;

  await db.$transaction([
    db.familyMember.upsert({
      where: { familyId_userId: { familyId: invitation.familyId, userId: user.id } },
      create: { familyId: invitation.familyId, userId: user.id, role: invitation.role },
      update: {},
    }),
    db.invitation.update({ where: { id: invitation.id }, data: { acceptedAt: new Date() } }),
    db.auditEvent.create({
      data: {
        familyId: invitation.familyId,
        actorId: user.id,
        action: "invitation.accepted",
        targetType: "invitation",
        targetId: invitation.id,
      },
    }),
  ]);

  return true;
}

function sameEmail(a: string, b: string): boolean {
  const left = Buffer.from(a.toLowerCase());
  const right = Buffer.from(b.toLowerCase());
  return left.length === right.length && timingSafeEqual(left, right);
}
