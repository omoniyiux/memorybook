"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth/session";
import { burnTime, hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { clientIp } from "@/lib/auth/client-ip";
import { fieldErrorsFrom, formError, text, type FormState } from "@/lib/forms";
import { acceptInvitationForUser, peekInvitation } from "@/lib/invitations";

const emailSchema = z.string().min(1, "We need an email address").email("That doesn't look like an email address");

const signUpSchema = z.object({
  name: z.string().min(1, "What should we call you?").max(80, "That name is a little long"),
  email: emailSchema,
  password: z
    .string()
    .min(10, "Use at least 10 characters. This archive is worth protecting.")
    .max(200, "That password is too long"),
});

const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "Enter your password") });

export async function signUp(_previous: FormState, form: FormData): Promise<FormState> {
  const ip = await clientIp();
  const invitationToken = text(form, "invitation");

  // Someone holding a live invitation has been vouched for, so they are
  // counted separately and far more generously. Otherwise a family all
  // joining from one house — grandma, an auntie, two uncles — would trip a
  // limit meant for people creating accounts in bulk.
  const invited = invitationToken ? Boolean(await peekInvitation(invitationToken)) : false;
  const limit = invited
    ? rateLimit(`signup-invited:${ip}`, 30, 60 * 60 * 1000)
    : rateLimit(`signup:${ip}`, 10, 60 * 60 * 1000);

  if (!limit.ok) return formError("Too many accounts from here just now. Try again in a little while.");

  const parsed = signUpSchema.safeParse({
    name: text(form, "name"),
    email: text(form, "email").toLowerCase(),
    password: String(form.get("password") ?? ""),
  });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const { name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return formError("Please check the details below", {
      email: "There's already an account with this email. Sign in instead.",
    });
  }

  const passwordHash = await hashPassword(password);

  const user = await db.user.create({
    data: { name, email, passwordHash },
    select: { id: true },
  });

  let destination = "/onboarding/new-baby";

  if (invitationToken) {
    // Someone arriving from an invitation joins that family rather than
    // starting an archive of their own.
    const joined = await acceptInvitationForUser(invitationToken, { id: user.id, email });
    if (joined) destination = "/home";
  }

  if (destination === "/onboarding/new-baby") {
    await db.family.create({
      data: {
        name: `${lastWord(name)} family`,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
    });
  }

  await createSession(user.id);
  redirect(destination);
}

export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  const ip = await clientIp();
  const email = text(form, "email").toLowerCase();

  // Bucketed by address as well as by network, so one account can't be
  // ground down from a rotating set of IPs.
  const byIp = rateLimit(`signin:ip:${ip}`, 20, 15 * 60 * 1000);
  const byEmail = rateLimit(`signin:email:${email}`, 8, 15 * 60 * 1000);
  if (!byIp.ok || !byEmail.ok) {
    return formError("Too many attempts. Please wait a few minutes and try again.");
  }

  const parsed = signInSchema.safeParse({ email, password: String(form.get("password") ?? "") });
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const user = await db.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, passwordHash: true, closedAt: true },
  });

  if (!user) {
    // Spend the same time we would have spent on a real hash, so the response
    // doesn't reveal whether this address has an account.
    await burnTime(parsed.data.password);
    return formError("That email and password don't match");
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) return formError("That email and password don't match");

  // A closed account is told the same thing a wrong password is, so this page
  // never becomes a way of finding out who used to have an account here.
  if (user.closedAt) return formError("That email and password don't match");

  const invitationToken = text(form, "invitation");
  if (invitationToken) {
    await acceptInvitationForUser(invitationToken, { id: user.id, email: parsed.data.email });
  }

  await createSession(user.id);
  redirect("/home");
}

export async function signOut() {
  await destroySession();
  redirect("/");
}

function lastWord(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] ?? name;
}
