"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, recordAudit, requireBaby } from "@/lib/permissions";
import { parseDateInput, todayAsPlainDate } from "@/lib/dates";
import { fieldErrorsFrom, formError, optionalText, text, type FormState } from "@/lib/forms";

const letterSchema = z.object({
  babyId: z.string().min(1),
  title: z.string().min(1, "Give the letter a title").max(140, "That title is a little long"),
  body: z.string().min(1, "A letter needs something in it").max(50000),
  writtenOn: z.string().min(1),
  unlockOn: z.string().nullable(),
});

export async function createLetter(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = letterSchema.safeParse({
    babyId: text(form, "babyId"),
    title: text(form, "title"),
    body: String(form.get("body") ?? "").trim(),
    writtenOn: text(form, "writtenOn"),
    unlockOn: optionalText(form, "unlockOn"),
  });

  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  let context;
  try {
    context = await requireBaby(user, parsed.data.babyId, "contribute");
  } catch (error) {
    if (error instanceof ForbiddenError) return formError(error.message);
    if (error instanceof NotFoundError) return formError("That archive isn't here");
    throw error;
  }

  const writtenOn = parseDateInput(parsed.data.writtenOn);
  if (!writtenOn) return formError("Please check the details below", { writtenOn: "That date doesn't look right" });

  let unlockOn: Date | null = null;
  if (parsed.data.unlockOn) {
    unlockOn = parseDateInput(parsed.data.unlockOn);
    if (!unlockOn) return formError("Please check the details below", { unlockOn: "That date doesn't look right" });
    if (unlockOn.getTime() <= todayAsPlainDate().getTime()) {
      return formError("Please check the details below", { unlockOn: "Pick a day in the future to seal it until" });
    }
  }

  const letter = await db.letter.create({
    data: {
      babyId: context.baby.id,
      authorId: user.id,
      title: parsed.data.title,
      body: parsed.data.body,
      writtenOn,
      unlockOn,
    },
    select: { id: true },
  });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "letter.created",
    targetType: "letter",
    targetId: letter.id,
    metadata: { sealed: Boolean(unlockOn) },
  });

  revalidatePath(`/baby/${context.baby.id}/letters`);
  redirect(`/baby/${context.baby.id}/letters/${letter.id}`);
}

/**
 * Revising a letter.
 *
 * Only the person who wrote it, ever — not even an owner. A letter is one
 * person's voice speaking to a child, and somebody else editing those words
 * while leaving the name at the bottom would be a forgery.
 */
export async function updateLetter(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const letterId = text(form, "letterId");

  const existing = await db.letter.findFirst({
    where: { id: letterId, deletedAt: null },
    select: { id: true, babyId: true, authorId: true },
  });
  if (!existing) return formError("That letter isn't here any more");

  if (existing.authorId !== user.id) {
    return formError("Only the person who wrote this letter can change it");
  }

  let context;
  try {
    context = await requireBaby(user, existing.babyId, "contribute");
  } catch (error) {
    if (error instanceof ForbiddenError) return formError(error.message);
    if (error instanceof NotFoundError) return formError("That archive isn't here");
    throw error;
  }

  const parsed = letterSchema.safeParse({
    babyId: existing.babyId,
    title: text(form, "title"),
    body: String(form.get("body") ?? "").trim(),
    writtenOn: text(form, "writtenOn"),
    unlockOn: optionalText(form, "unlockOn"),
  });
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const writtenOn = parseDateInput(parsed.data.writtenOn);
  if (!writtenOn) return formError("Please check the details below", { writtenOn: "That date doesn't look right" });

  let unlockOn: Date | null = null;
  if (parsed.data.unlockOn) {
    unlockOn = parseDateInput(parsed.data.unlockOn);
    if (!unlockOn) return formError("Please check the details below", { unlockOn: "That date doesn't look right" });
  }

  await db.letter.update({
    where: { id: existing.id },
    data: { title: parsed.data.title, body: parsed.data.body, writtenOn, unlockOn },
  });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "letter.updated",
    targetType: "letter",
    targetId: existing.id,
  });

  revalidatePath(`/baby/${context.baby.id}/letters`);
  revalidatePath(`/baby/${context.baby.id}/letters/${existing.id}`);
  redirect(`/baby/${context.baby.id}/letters/${existing.id}`);
}

/**
 * Putting a letter away. Like everything else here it is hidden rather than
 * destroyed — the words stay in the database, and an owner can bring the
 * letter back from the removed screen.
 */
export async function deleteLetter(form: FormData): Promise<void> {
  const user = await requireUser();
  const letterId = text(form, "letterId");

  const existing = await db.letter.findFirst({
    where: { id: letterId, deletedAt: null },
    select: { id: true, babyId: true, authorId: true },
  });
  if (!existing) return;

  const context = await requireBaby(user, existing.babyId, "contribute");
  if (context.role !== "OWNER" && existing.authorId !== user.id) {
    throw new ForbiddenError("Only a family owner can remove someone else's letter");
  }

  await db.letter.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "letter.deleted",
    targetType: "letter",
    targetId: existing.id,
  });

  revalidatePath(`/baby/${context.baby.id}/letters`);
  revalidatePath(`/baby/${context.baby.id}/removed`);
  redirect(`/baby/${context.baby.id}/letters`);
}

export async function restoreLetter(form: FormData): Promise<void> {
  const user = await requireUser();
  const letterId = text(form, "letterId");

  const existing = await db.letter.findFirst({
    where: { id: letterId, deletedAt: { not: null } },
    select: { id: true, babyId: true, authorId: true },
  });
  if (!existing) return;

  const context = await requireBaby(user, existing.babyId, "contribute");
  if (context.role !== "OWNER" && existing.authorId !== user.id) {
    throw new ForbiddenError("Only a family owner can restore someone else's letter");
  }

  await db.letter.update({ where: { id: existing.id }, data: { deletedAt: null } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "letter.restored",
    targetType: "letter",
    targetId: existing.id,
  });

  revalidatePath(`/baby/${context.baby.id}/letters`);
  revalidatePath(`/baby/${context.baby.id}/removed`);
}
