"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, recordAudit, requireBaby } from "@/lib/permissions";
import { fieldErrorsFrom, formError, optionalText, text, type FormState } from "@/lib/forms";
import { buildFamilyKey, storage } from "@/lib/storage";
import { claimStagedAvatar } from "@/lib/media/avatars";

/**
 * The family's cast.
 *
 * People arrive by being typed into a memory, which is the right way in — but
 * it also means "Nana", "nana" and "Grandma Ada" can end up as three
 * different grandmothers. Until now nothing in the app could rename, merge or
 * remove one, and the avatar the schema has always had could not be set at
 * all. All three live here.
 */

const personSchema = z.object({
  name: z.string().min(1, "What are they called?").max(80, "That name is a little long"),
  relation: z.string().max(60, "Keep it short, like 'Grandma' or 'Uncle'").nullable(),
});

export async function updatePerson(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const personId = text(form, "personId");
  const babyId = text(form, "babyId");

  let context;
  try {
    context = await requireBaby(user, babyId, "contribute");
  } catch (error) {
    return failure(error);
  }

  const person = await db.person.findFirst({
    where: { id: personId, familyId: context.familyId },
    select: { id: true, name: true, avatarKey: true },
  });
  if (!person) return formError("That person isn't here any more");

  const parsed = personSchema.safeParse({
    name: text(form, "name"),
    relation: optionalText(form, "relation"),
  });
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  // Two people in one family can't share a name, so a rename onto somebody
  // else's name is offered as the merge it really is.
  const clash = await db.person.findFirst({
    where: {
      familyId: context.familyId,
      id: { not: person.id },
      name: { equals: parsed.data.name, mode: "insensitive" },
    },
    select: { id: true, name: true },
  });
  if (clash) {
    return formError(
      `${clash.name} is already here. Merge them instead, and everything from both will end up in one place.`,
      { name: "That name is taken" },
    );
  }

  const avatarKey = await claimStagedAvatar(
    optionalText(form, "avatarKey"),
    user.id,
    buildFamilyKey({ familyId: context.familyId, folder: "people", extension: "jpg" }),
  );

  await db.person.update({
    where: { id: person.id },
    data: {
      name: parsed.data.name,
      relation: parsed.data.relation,
      ...(avatarKey ? { avatarKey } : {}),
    },
  });

  if (avatarKey && person.avatarKey) await storage.remove(person.avatarKey).catch(() => {});

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "person.updated",
    targetType: "person",
    targetId: person.id,
  });

  revalidatePeople(babyId, person.id);
  redirect(`/baby/${babyId}/people/${person.id}`);
}

/**
 * Two names, one person. Every memory the duplicate appeared in is handed to
 * the one being kept, and nothing is lost on the way — a memory that already
 * had both keeps one link rather than failing on the unique key.
 */
export async function mergePeople(form: FormData): Promise<void> {
  const user = await requireUser();
  const babyId = text(form, "babyId");
  const keepId = text(form, "keepId");
  const mergeId = text(form, "mergeId");

  if (keepId === mergeId) return;

  const context = await requireBaby(user, babyId, "contribute");

  const [keep, merge] = await Promise.all([
    db.person.findFirst({ where: { id: keepId, familyId: context.familyId }, select: { id: true } }),
    db.person.findFirst({
      where: { id: mergeId, familyId: context.familyId },
      select: { id: true, name: true, avatarKey: true },
    }),
  ]);
  if (!keep || !merge) return;

  const [keptLinks, mergedLinks] = await Promise.all([
    db.memoryPerson.findMany({ where: { personId: keep.id }, select: { memoryId: true } }),
    db.memoryPerson.findMany({ where: { personId: merge.id }, select: { memoryId: true } }),
  ]);

  const already = new Set(keptLinks.map((link) => link.memoryId));
  const toMove = mergedLinks.filter((link) => !already.has(link.memoryId));

  await db.$transaction([
    ...toMove.map((link) =>
      db.memoryPerson.update({
        where: { memoryId_personId: { memoryId: link.memoryId, personId: merge.id } },
        data: { personId: keep.id },
      }),
    ),
    db.memoryPerson.deleteMany({ where: { personId: merge.id } }),
    db.person.delete({ where: { id: merge.id } }),
  ]);

  if (merge.avatarKey) await storage.remove(merge.avatarKey).catch(() => {});

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "person.merged",
    targetType: "person",
    targetId: keep.id,
    metadata: { mergedName: merge.name, memoriesMoved: toMove.length },
  });

  revalidatePeople(babyId, keep.id);
  redirect(`/baby/${babyId}/people/${keep.id}`);
}

/**
 * Taking somebody out of the cast. It removes them from the memories they
 * were tagged in and nothing else — no memory, no photograph and no word of
 * the story is touched.
 */
export async function removePerson(form: FormData): Promise<void> {
  const user = await requireUser();
  const babyId = text(form, "babyId");
  const personId = text(form, "personId");

  const context = await requireBaby(user, babyId, "manage");

  const person = await db.person.findFirst({
    where: { id: personId, familyId: context.familyId },
    select: { id: true, name: true, avatarKey: true },
  });
  if (!person) return;

  await db.person.delete({ where: { id: person.id } });
  if (person.avatarKey) await storage.remove(person.avatarKey).catch(() => {});

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "person.removed",
    targetType: "person",
    targetId: person.id,
    metadata: { name: person.name },
  });

  revalidatePeople(babyId, person.id);
  redirect(`/baby/${babyId}/people`);
}

function revalidatePeople(babyId: string, personId: string) {
  revalidatePath(`/baby/${babyId}/people`);
  revalidatePath(`/baby/${babyId}/people/${personId}`);
  revalidatePath(`/baby/${babyId}/timeline`);
}

function failure(error: unknown): FormState {
  if (error instanceof ForbiddenError) return formError(error.message);
  if (error instanceof NotFoundError) return formError("That archive isn't here");
  throw error;
}
