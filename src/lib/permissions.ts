import "server-only";
import { db } from "@/lib/db";
import type { FamilyRole } from "@/generated/prisma/enums";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Every read and write in Memorybook passes through this module.
 *
 * The rule is simple and never bent: a user can touch a baby's archive only
 * because a FamilyMember row says so. Route handlers and server actions ask
 * for a capability, and get either a scoped context or an error — they never
 * receive an id they haven't been cleared for. The UI hides what you can't
 * do; this is what actually stops you doing it.
 */

export type Capability =
  | "view"       // read memories, media, letters, milestones
  | "contribute" // add memories, letters, milestones, people
  | "manage";    // edit the baby, invite family, delete anything

const RANK: Record<FamilyRole, number> = { VIEWER: 0, CONTRIBUTOR: 1, OWNER: 2 };
const REQUIRED: Record<Capability, number> = { view: 0, contribute: 1, manage: 2 };

export function can(role: FamilyRole, capability: Capability): boolean {
  return RANK[role] >= REQUIRED[capability];
}

export class ForbiddenError extends Error {
  constructor(message = "You don't have access to this") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends Error {
  constructor(message = "Not found") {
    super(message);
    this.name = "NotFoundError";
  }
}

export type BabyContext = {
  baby: {
    id: string;
    familyId: string;
    name: string;
    birthDate: Date;
    avatarKey: string | null;
    bio: string | null;
    birthTime: string | null;
    birthPlace: string | null;
    birthWeightGrams: number | null;
    birthHeightCm: number | null;
  };
  familyId: string;
  role: FamilyRole;
  user: SessionUser;
};

const BABY_FIELDS = {
  id: true,
  familyId: true,
  name: true,
  birthDate: true,
  avatarKey: true,
  bio: true,
  birthTime: true,
  birthPlace: true,
  birthWeightGrams: true,
  birthHeightCm: true,
} as const;

/**
 * Loads a baby only if this user is a member of the owning family with at
 * least the given capability. A baby the user cannot see is reported as
 * missing rather than forbidden, so the app never confirms that someone
 * else's child exists.
 */
export async function requireBaby(user: SessionUser, babyId: string, capability: Capability): Promise<BabyContext> {
  const baby = await db.baby.findFirst({
    where: { id: babyId, archivedAt: null },
    select: { ...BABY_FIELDS, family: { select: { members: { where: { userId: user.id }, select: { role: true } } } } },
  });

  if (!baby || baby.family.members.length === 0) throw new NotFoundError("That archive isn't here");

  const role = baby.family.members[0]!.role;
  if (!can(role, capability)) throw new ForbiddenError(capabilityMessage(capability));

  return {
    baby: {
      id: baby.id,
      familyId: baby.familyId,
      name: baby.name,
      birthDate: baby.birthDate,
      avatarKey: baby.avatarKey,
      bio: baby.bio,
      birthTime: baby.birthTime,
      birthPlace: baby.birthPlace,
      birthWeightGrams: baby.birthWeightGrams,
      birthHeightCm: baby.birthHeightCm,
    },
    familyId: baby.familyId,
    role,
    user,
  };
}

export async function requireFamilyRole(user: SessionUser, familyId: string, capability: Capability): Promise<FamilyRole> {
  const membership = await db.familyMember.findUnique({
    where: { familyId_userId: { familyId, userId: user.id } },
    select: { role: true },
  });
  if (!membership) throw new NotFoundError("That family isn't here");
  if (!can(membership.role, capability)) throw new ForbiddenError(capabilityMessage(capability));
  return membership.role;
}

function capabilityMessage(capability: Capability): string {
  if (capability === "manage") return "Only a family owner can do that";
  return "You have view-only access to this archive";
}

/**
 * Deleting is the one action that can destroy something irreplaceable, so it
 * is narrower than "contribute": an owner may remove anything, a contributor
 * may only take back something they added themselves.
 */
export function canDelete(role: FamilyRole, authorId: string, userId: string): boolean {
  if (role === "OWNER") return true;
  if (role === "CONTRIBUTOR") return authorId === userId;
  return false;
}

/** The families this user belongs to, owner-first, oldest-first. */
export async function listFamilies(userId: string) {
  const memberships = await db.familyMember.findMany({
    where: { userId },
    select: {
      role: true,
      family: {
        select: {
          id: true,
          name: true,
          babies: {
            where: { archivedAt: null },
            orderBy: { birthDate: "asc" },
            select: { id: true, name: true, birthDate: true, avatarKey: true },
          },
        },
      },
    },
    orderBy: { joinedAt: "asc" },
  });
  return memberships;
}

export async function recordAudit(params: {
  familyId: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}) {
  await db.auditEvent.create({
    data: {
      familyId: params.familyId,
      actorId: params.actorId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      metadata: params.metadata as never,
    },
  });
}
