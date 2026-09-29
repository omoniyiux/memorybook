"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, listFamilies, recordAudit, requireBaby } from "@/lib/permissions";
import { parseDateInput, todayAsPlainDate } from "@/lib/dates";
import { fieldErrorsFrom, formError, optionalText, text, type FormState } from "@/lib/forms";
import { buildStorageKey } from "@/lib/storage";
import { claimStagedAvatar } from "@/lib/media/avatars";

const babySchema = z.object({
  name: z.string().min(1, "What's their name?").max(80, "That name is a little long"),
  birthDate: z.string().min(1, "When were they born?"),
  birthTime: z.string().nullable(),
  birthPlace: z.string().max(120).nullable(),
  birthWeightGrams: z.number().int().min(200).max(12000).nullable(),
  birthHeightCm: z.number().min(10).max(120).nullable(),
  bio: z.string().max(2000).nullable(),
});

export async function createBaby(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = babySchema.safeParse(readBabyForm(form));
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const birthDate = parseDateInput(parsed.data.birthDate);
  if (!birthDate) return formError("Please check the details below", { birthDate: "That date doesn't look right" });
  if (birthDate.getTime() > todayAsPlainDate().getTime() + 86_400_000 * 300) {
    return formError("Please check the details below", { birthDate: "That date is a long way off" });
  }

  // A brand new account already has a family; someone adding a second child
  // uses the family they own.
  const families = await listFamilies(user.id);
  const owned = families.find((membership) => membership.role === "OWNER");

  const familyId =
    owned?.family.id ??
    (
      await db.family.create({
        data: { name: `${parsed.data.name} family`, members: { create: { userId: user.id, role: "OWNER" } } },
        select: { id: true },
      })
    ).id;

  const baby = await db.baby.create({
    data: {
      familyId,
      name: parsed.data.name,
      birthDate,
      birthTime: parsed.data.birthTime,
      birthPlace: parsed.data.birthPlace,
      birthWeightGrams: parsed.data.birthWeightGrams,
      birthHeightCm: parsed.data.birthHeightCm,
      bio: parsed.data.bio,
    },
    select: { id: true, familyId: true },
  });

  const avatarKey = await claimAvatar(optionalText(form, "avatarKey"), user.id, baby.familyId, baby.id);
  if (avatarKey) {
    await db.baby.update({ where: { id: baby.id }, data: { avatarKey } });
  }

  await recordAudit({
    familyId: baby.familyId,
    actorId: user.id,
    action: "baby.created",
    targetType: "baby",
    targetId: baby.id,
  });

  redirect(`/baby/${baby.id}`);
}

export async function updateBaby(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const babyId = text(form, "babyId");

  let context;
  try {
    context = await requireBaby(user, babyId, "manage");
  } catch (error) {
    if (error instanceof ForbiddenError) return formError(error.message);
    if (error instanceof NotFoundError) return formError("That archive isn't here");
    throw error;
  }

  const parsed = babySchema.safeParse(readBabyForm(form));
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const birthDate = parseDateInput(parsed.data.birthDate);
  if (!birthDate) return formError("Please check the details below", { birthDate: "That date doesn't look right" });

  const avatarKey = await claimAvatar(
    optionalText(form, "avatarKey"),
    user.id,
    context.familyId,
    context.baby.id,
  );

  await db.baby.update({
    where: { id: context.baby.id },
    data: {
      name: parsed.data.name,
      birthDate,
      birthTime: parsed.data.birthTime,
      birthPlace: parsed.data.birthPlace,
      birthWeightGrams: parsed.data.birthWeightGrams,
      birthHeightCm: parsed.data.birthHeightCm,
      bio: parsed.data.bio,
      ...(avatarKey ? { avatarKey } : {}),
    },
  });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "baby.updated",
    targetType: "baby",
    targetId: context.baby.id,
  });

  revalidatePath(`/baby/${context.baby.id}`);
  revalidatePath("/settings");

  return { status: "success", message: "Saved" };
}

function readBabyForm(form: FormData) {
  return {
    name: text(form, "name"),
    birthDate: text(form, "birthDate"),
    birthTime: optionalText(form, "birthTime"),
    birthPlace: optionalText(form, "birthPlace"),
    birthWeightGrams: numberOrNull(optionalText(form, "birthWeightGrams")),
    birthHeightCm: numberOrNull(optionalText(form, "birthHeightCm")),
    bio: optionalText(form, "bio"),
  };
}

function numberOrNull(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Moves a staged avatar into the child's own folder. */
async function claimAvatar(
  stagedKey: string | null,
  userId: string,
  familyId: string,
  babyId: string,
): Promise<string | null> {
  return claimStagedAvatar(
    stagedKey,
    userId,
    buildStorageKey({ familyId, babyId, on: todayAsPlainDate(), extension: "jpg", variant: "thumb" }),
  );
}
