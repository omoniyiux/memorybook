"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth/session";
import { burnTime, hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/client-ip";
import { ForbiddenError, recordAudit } from "@/lib/permissions";
import { fieldErrorsFrom, formError, text, type FormState } from "@/lib/forms";

/**
 * Everything a person can do to their own account.
 *
 * Settings held sign-out and nothing else, which meant a parent who suspected
 * their password was known had no way to change it, and somebody sharing a
 * laptop had no way to turn off the sessions they left behind. Both of those
 * are one-line changes to the row and several careful lines here: every one
 * of them asks for the current password first, because an unattended tab
 * should not be enough to take an account over.
 */

const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters. A short sentence works well.")
  .max(200, "That password is too long");

export async function changePassword(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const ip = await clientIp();

  const limit = rateLimit(`password-change:${user.id}:${ip}`, 8, 15 * 60 * 1000);
  if (!limit.ok) return formError("Too many attempts. Please wait a few minutes and try again.");

  const parsed = z
    .object({ current: z.string().min(1, "Enter your current password"), next: passwordSchema })
    .safeParse({ current: text(form, "currentPassword"), next: text(form, "newPassword") });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row) return formError("Please sign in again");

  if (!(await verifyPassword(parsed.data.current, row.passwordHash))) {
    await burnTime(parsed.data.current);
    return formError("That isn't your current password", { currentPassword: "That doesn't match" });
  }

  if (parsed.data.current === parsed.data.next) {
    return formError("That's the password you already have", { newPassword: "Pick a different one" });
  }

  const passwordHash = await hashPassword(parsed.data.next);

  // Everything signed in anywhere stops working, and this browser is handed a
  // fresh cookie — a password change that left the old sessions alive would
  // be theatre.
  await db.user.update({
    where: { id: user.id },
    data: { passwordHash, sessionsFrom: new Date() },
  });
  await createSession(user.id);

  revalidatePath("/settings");
  return { status: "success", message: "Password changed. Everywhere else has been signed out." };
}

export async function changeEmail(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = z
    .object({
      email: z.string().min(1, "We need an email address").email("That doesn't look like an email address"),
      password: z.string().min(1, "Enter your password to confirm"),
    })
    .safeParse({ email: text(form, "email").toLowerCase(), password: text(form, "password") });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row) return formError("Please sign in again");

  if (!(await verifyPassword(parsed.data.password, row.passwordHash))) {
    await burnTime(parsed.data.password);
    return formError("That password doesn't match", { password: "That doesn't match" });
  }

  if (parsed.data.email === user.email) {
    return formError("That's the address you already use", { email: "Nothing to change" });
  }

  const taken = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true } });
  if (taken) return formError("That address is already in use", { email: "Already in use" });

  await db.user.update({ where: { id: user.id }, data: { email: parsed.data.email } });

  revalidatePath("/settings");
  return { status: "success", message: "That's your address now. Use it next time you sign in." };
}

/** Turns off every session, including this one. */
export async function signOutEverywhere(): Promise<void> {
  const user = await requireUser();

  await db.user.update({ where: { id: user.id }, data: { sessionsFrom: new Date() } });
  await destroySession();

  redirect("/login");
}

/**
 * Leaving a family's archive.
 *
 * Everything this person added stays exactly where it is — the archive
 * belongs to the child, not to whoever happened to type it in. The last owner
 * cannot leave, because an archive with no owner could never be changed
 * again by anybody.
 */
export async function leaveFamily(form: FormData): Promise<void> {
  const user = await requireUser();
  const familyId = text(form, "familyId");

  const membership = await db.familyMember.findUnique({
    where: { familyId_userId: { familyId, userId: user.id } },
    select: { id: true, role: true },
  });
  if (!membership) return;

  if (membership.role === "OWNER") {
    const owners = await db.familyMember.count({ where: { familyId, role: "OWNER" } });
    if (owners <= 1) {
      throw new ForbiddenError(
        "You're the only owner of this archive. Make someone else an owner first, so it always belongs to somebody.",
      );
    }
  }

  await db.familyMember.delete({ where: { id: membership.id } });

  await recordAudit({
    familyId,
    actorId: user.id,
    action: "family.left",
    targetType: "familyMember",
    targetId: membership.id,
  });

  revalidatePath("/settings");
  redirect("/home");
}

/**
 * Closing an account.
 *
 * The memories, photographs and letters stay, and so does the name on them.
 * That is deliberate and it is the whole product: an archive that outlives
 * the account that created it is the point of keeping one, and "Kept by
 * Adaeze" has to keep meaning something long after Adaeze has stopped using
 * the app. What ends is the ability to sign in, and the memberships that let
 * this person read other families' archives.
 *
 * An owner has to hand their archive over first. Otherwise a child's whole
 * story would be left with nobody able to add to it or share it.
 */
export async function closeAccount(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = z
    .object({
      password: z.string().min(1, "Enter your password to confirm"),
      confirm: z.string(),
    })
    .safeParse({ password: text(form, "password"), confirm: text(form, "confirm") });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  if (parsed.data.confirm.toLowerCase() !== "close my account") {
    return formError("Type “close my account” to confirm", { confirm: "That doesn't match" });
  }

  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row) return formError("Please sign in again");

  if (!(await verifyPassword(parsed.data.password, row.passwordHash))) {
    await burnTime(parsed.data.password);
    return formError("That password doesn't match", { password: "That doesn't match" });
  }

  const soleOwnerships = await db.family.findMany({
    where: {
      members: { some: { userId: user.id, role: "OWNER" } },
    },
    select: {
      id: true,
      name: true,
      _count: { select: { members: { where: { role: "OWNER" } } } },
    },
  });

  const stuck = soleOwnerships.filter((family) => family._count.members <= 1);
  if (stuck.length > 0) {
    return formError(
      `You're the only owner of ${stuck.map((family) => family.name).join(", ")}. Make someone else an owner first, otherwise nobody could ever add to that archive again.`,
    );
  }

  await db.familyMember.deleteMany({ where: { userId: user.id } });

  // The row survives for attribution, with nothing left on it to sign in
  // with: a dead address nobody can receive mail at, a hash of a secret that
  // exists nowhere, and every live session refused from this moment.
  await db.user.update({
    where: { id: user.id },
    data: {
      email: `closed-${user.id}@accounts.invalid`,
      passwordHash: await hashPassword(randomUUID() + randomUUID()),
      sessionsFrom: new Date(),
      closedAt: new Date(),
    },
  });

  await destroySession();
  redirect("/");
}
