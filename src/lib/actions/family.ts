"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, recordAudit, requireFamilyRole } from "@/lib/permissions";
import { createInvitation } from "@/lib/invitations";
import { fieldErrorsFrom, formError, text, type FormState } from "@/lib/forms";

const inviteSchema = z.object({
  familyId: z.string().min(1),
  email: z.string().min(1, "Who are you inviting?").email("That doesn't look like an email address"),
  role: z.enum(["VIEWER", "CONTRIBUTOR"]),
});

export type InviteState = FormState & { link?: string };

/**
 * Creates an invitation and hands the link back to whoever is inviting.
 *
 * There is no email provider wired up, and inventing a "we've sent them an
 * email" message for a mail that never leaves would be a lie the parent only
 * discovers when their mother never arrives. So the link is shown, ready to
 * send however they already talk to each other. Adding a provider later only
 * changes where this string goes.
 */
export async function inviteToFamily(_previous: InviteState, form: FormData): Promise<InviteState> {
  const user = await requireUser();

  const parsed = inviteSchema.safeParse({
    familyId: text(form, "familyId"),
    email: text(form, "email").toLowerCase(),
    role: text(form, "role") === "CONTRIBUTOR" ? "CONTRIBUTOR" : "VIEWER",
  });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  try {
    await requireFamilyRole(user, parsed.data.familyId, "manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return formError(error.message);
    if (error instanceof NotFoundError) return formError("That family isn't here");
    throw error;
  }

  const alreadyIn = await db.familyMember.findFirst({
    where: { familyId: parsed.data.familyId, user: { email: parsed.data.email } },
    select: { id: true },
  });
  if (alreadyIn) {
    return formError("Please check the details below", { email: "They already have access to this archive" });
  }

  const invitation = await createInvitation({
    familyId: parsed.data.familyId,
    email: parsed.data.email,
    role: parsed.data.role,
    invitedById: user.id,
  });

  await recordAudit({
    familyId: parsed.data.familyId,
    actorId: user.id,
    action: "invitation.created",
    targetType: "invitation",
    targetId: invitation.id,
    metadata: { email: parsed.data.email, role: parsed.data.role },
  });

  revalidatePath("/settings");

  return { status: "success", message: `Invitation ready for ${parsed.data.email}`, link: invitation.link };
}

export async function revokeInvitation(form: FormData): Promise<void> {
  const user = await requireUser();
  const invitationId = text(form, "invitationId");

  const invitation = await db.invitation.findUnique({
    where: { id: invitationId },
    select: { id: true, familyId: true, acceptedAt: true },
  });
  if (!invitation || invitation.acceptedAt) return;

  await requireFamilyRole(user, invitation.familyId, "manage");

  await db.invitation.update({ where: { id: invitation.id }, data: { revokedAt: new Date() } });

  await recordAudit({
    familyId: invitation.familyId,
    actorId: user.id,
    action: "invitation.revoked",
    targetType: "invitation",
    targetId: invitation.id,
  });

  revalidatePath("/settings");
}

export async function changeMemberRole(form: FormData): Promise<void> {
  const user = await requireUser();
  const memberId = text(form, "memberId");
  const role = text(form, "role");

  if (role !== "VIEWER" && role !== "CONTRIBUTOR" && role !== "OWNER") return;

  const member = await db.familyMember.findUnique({
    where: { id: memberId },
    select: { id: true, familyId: true, userId: true, role: true },
  });
  if (!member) return;

  await requireFamilyRole(user, member.familyId, "manage");

  // An archive without an owner belongs to nobody and can never be changed
  // again, so the last one can't step down or be demoted.
  if (member.role === "OWNER" && role !== "OWNER") {
    const owners = await db.familyMember.count({ where: { familyId: member.familyId, role: "OWNER" } });
    if (owners <= 1) throw new ForbiddenError("An archive needs at least one owner");
  }

  await db.familyMember.update({ where: { id: member.id }, data: { role } });

  await recordAudit({
    familyId: member.familyId,
    actorId: user.id,
    action: "member.role_changed",
    targetType: "familyMember",
    targetId: member.id,
    metadata: { from: member.role, to: role },
  });

  revalidatePath("/settings");
}

export async function removeMember(form: FormData): Promise<void> {
  const user = await requireUser();
  const memberId = text(form, "memberId");

  const member = await db.familyMember.findUnique({
    where: { id: memberId },
    select: { id: true, familyId: true, userId: true, role: true },
  });
  if (!member) return;

  await requireFamilyRole(user, member.familyId, "manage");

  if (member.role === "OWNER") {
    const owners = await db.familyMember.count({ where: { familyId: member.familyId, role: "OWNER" } });
    if (owners <= 1) throw new ForbiddenError("An archive needs at least one owner");
  }

  await db.familyMember.delete({ where: { id: member.id } });

  await recordAudit({
    familyId: member.familyId,
    actorId: user.id,
    action: "member.removed",
    targetType: "familyMember",
    targetId: member.id,
    metadata: { userId: member.userId },
  });

  revalidatePath("/settings");
}
