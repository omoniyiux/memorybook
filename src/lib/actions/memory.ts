"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, canDelete, recordAudit, requireBaby } from "@/lib/permissions";
import { parseDateInput, todayAsPlainDate } from "@/lib/dates";
import { fieldErrorsFrom, formError, optionalText, text, textList, type FormState } from "@/lib/forms";
import { suggestedTitle } from "@/lib/milestones";
import { sanitiseStickers } from "@/lib/stickers";
import { storage } from "@/lib/storage";

const MOODS = ["HAPPY", "EMOTIONAL", "FUNNY", "DIFFICULT", "SPECIAL"] as const;
const KINDS = ["MOMENT", "MILESTONE", "VOICE"] as const;

const memorySchema = z.object({
  babyId: z.string().min(1),
  body: z.string().max(20000, "That's a long one. Try splitting it into two memories").nullable(),
  title: z.string().max(140).nullable(),
  occurredOn: z.string().min(1, "When did this happen?"),
  mood: z.enum(MOODS).nullable(),
  kind: z.enum(KINDS),
  locationName: z.string().max(120).nullable(),
  milestoneKey: z.string().max(80).nullable(),
});

export async function createMemory(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();

  const parsed = memorySchema.safeParse(readMemoryForm(form));
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  let context;
  try {
    context = await requireBaby(user, parsed.data.babyId, "contribute");
  } catch (error) {
    return failure(error);
  }

  const occurredOn = parseDateInput(parsed.data.occurredOn);
  if (!occurredOn) return formError("Please check the details below", { occurredOn: "That date doesn't look right" });
  if (occurredOn.getTime() > todayAsPlainDate().getTime()) {
    return formError("Please check the details below", { occurredOn: "That day hasn't happened yet" });
  }

  const draftId = optionalText(form, "draftId");
  const ownedMedia = await claimableMedia({
    mediaIds: textList(form, "mediaIds"),
    draftId,
    babyId: context.baby.id,
    userId: user.id,
  });

  // A memory is a photo, a video, a recording, or words. It can't be nothing.
  if (!parsed.data.body && ownedMedia.length === 0) {
    return formError("Add a photo, a recording, or a few words, otherwise there's nothing to remember.");
  }

  const locationId = await resolveLocation(context.familyId, parsed.data.locationName);
  const peopleIds = await resolvePeople(context.familyId, textList(form, "people"));

  const memory = await db.memory.create({
    data: {
      babyId: context.baby.id,
      authorId: user.id,
      kind: parsed.data.kind,
      title: parsed.data.title,
      body: parsed.data.body,
      occurredOn,
      mood: parsed.data.mood,
      locationId,
      stickers: sanitiseStickers(textList(form, "stickers")),
      people: { createMany: { data: peopleIds.map((personId) => ({ personId })) } },
    },
    select: { id: true },
  });

  if (ownedMedia.length > 0) {
    await db.$transaction(
      ownedMedia.map((media, index) =>
        db.media.update({
          where: { id: media.id },
          data: { memoryId: memory.id, draftId: null, position: index, occurredOn },
        }),
      ),
    );
  }

  if (parsed.data.kind === "MILESTONE") {
    await attachMilestone({
      babyId: context.baby.id,
      memoryId: memory.id,
      key: parsed.data.milestoneKey,
      fallbackTitle: parsed.data.title ?? "A first",
      achievedOn: occurredOn,
    });
  }

  // The draft has become a memory, so there is nothing unfinished left to
  // come back to. Its files moved above; only the sheet of paper is thrown.
  if (draftId) {
    await db.memoryDraft.deleteMany({ where: { id: draftId, authorId: user.id } });
  }

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "memory.created",
    targetType: "memory",
    targetId: memory.id,
    metadata: { mediaCount: ownedMedia.length, kind: parsed.data.kind },
  });

  revalidateBaby(context.baby.id);
  redirect(`/memory/${memory.id}?new=1`);
}

export async function updateMemory(_previous: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const memoryId = text(form, "memoryId");

  const existing = await db.memory.findFirst({
    where: { id: memoryId, deletedAt: null },
    select: { id: true, babyId: true, authorId: true, kind: true },
  });
  if (!existing) return formError("That memory isn't here any more");

  let context;
  try {
    context = await requireBaby(user, existing.babyId, "contribute");
  } catch (error) {
    return failure(error);
  }

  // Contributors may revise what they wrote; owners may revise anything.
  if (context.role !== "OWNER" && existing.authorId !== user.id) {
    return formError("Only the person who added this memory can change it");
  }

  const parsed = memorySchema.safeParse({ ...readMemoryForm(form), babyId: existing.babyId });
  if (!parsed.success) return formError("Please check the details below", fieldErrorsFrom(parsed.error));

  const occurredOn = parseDateInput(parsed.data.occurredOn);
  if (!occurredOn) return formError("Please check the details below", { occurredOn: "That date doesn't look right" });

  const draftId = optionalText(form, "draftId");
  const newMedia = await claimableMedia({
    mediaIds: textList(form, "mediaIds"),
    draftId,
    babyId: context.baby.id,
    userId: user.id,
  });

  const locationId = await resolveLocation(context.familyId, parsed.data.locationName);
  const peopleIds = await resolvePeople(context.familyId, textList(form, "people"));

  await db.$transaction([
    db.memory.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        body: parsed.data.body,
        occurredOn,
        mood: parsed.data.mood,
        locationId,
        stickers: sanitiseStickers(textList(form, "stickers")),
      },
    }),
    db.memoryPerson.deleteMany({ where: { memoryId: existing.id } }),
    db.memoryPerson.createMany({ data: peopleIds.map((personId) => ({ memoryId: existing.id, personId })) }),
    ...newMedia.map((media, index) =>
      db.media.update({
        where: { id: media.id },
        data: { memoryId: existing.id, draftId: null, position: 100 + index, occurredOn },
      }),
    ),
    // The date can be corrected after the fact, and the gallery orders by it.
    db.media.updateMany({ where: { memoryId: existing.id }, data: { occurredOn } }),
  ]);

  if (draftId) {
    await db.memoryDraft.deleteMany({ where: { id: draftId, authorId: user.id } });
  }

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "memory.updated",
    targetType: "memory",
    targetId: existing.id,
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/memory/${existing.id}`);
  redirect(`/memory/${existing.id}`);
}

/**
 * Removing a memory hides it and nothing more.
 *
 * These are often the only copies a family has, so nothing in the app
 * destroys them: a removed memory keeps its photos, waits in "Recently
 * removed" for as long as the family wants it there, and is only ever
 * destroyed by somebody deliberately choosing to destroy it.
 */
export async function deleteMemory(form: FormData): Promise<void> {
  const user = await requireUser();
  const memoryId = text(form, "memoryId");

  const existing = await db.memory.findFirst({
    where: { id: memoryId, deletedAt: null },
    select: { id: true, babyId: true, authorId: true },
  });
  if (!existing) redirect("/home");

  const context = await requireBaby(user, existing.babyId, "contribute");

  if (!canDelete(context.role, existing.authorId, user.id)) {
    throw new ForbiddenError("Only a family owner can remove someone else's memory");
  }

  await db.memory.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "memory.deleted",
    targetType: "memory",
    targetId: existing.id,
  });

  revalidateBaby(context.baby.id);
  redirect(`/baby/${context.baby.id}/timeline?undo=${existing.id}`);
}

/** Puts a removed memory, and everything attached to it, back in the story. */
export async function restoreMemory(form: FormData): Promise<void> {
  const user = await requireUser();
  const memoryId = text(form, "memoryId");

  const existing = await db.memory.findFirst({
    where: { id: memoryId, deletedAt: { not: null } },
    select: { id: true, babyId: true, authorId: true },
  });
  if (!existing) return;

  const context = await requireBaby(user, existing.babyId, "contribute");
  if (!canDelete(context.role, existing.authorId, user.id)) {
    throw new ForbiddenError("Only a family owner can restore someone else's memory");
  }

  await db.memory.update({ where: { id: existing.id }, data: { deletedAt: null } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "memory.restored",
    targetType: "memory",
    targetId: existing.id,
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/baby/${context.baby.id}/removed`);
  revalidatePath(`/memory/${existing.id}`);
}

/**
 * The only thing in Memorybook that destroys anything. An owner, asking for
 * it deliberately, from the list of what was removed.
 */
export async function purgeMemory(form: FormData): Promise<void> {
  const user = await requireUser();
  const memoryId = text(form, "memoryId");

  const existing = await db.memory.findFirst({
    where: { id: memoryId, deletedAt: { not: null } },
    select: {
      id: true,
      babyId: true,
      media: { select: { id: true, storageKey: true, thumbnailKey: true } },
    },
  });
  if (!existing) return;

  const context = await requireBaby(user, existing.babyId, "manage");

  for (const media of existing.media) {
    await storage.remove(media.storageKey).catch(() => {});
    if (media.thumbnailKey) await storage.remove(media.thumbnailKey).catch(() => {});
  }
  await db.memory.delete({ where: { id: existing.id } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "memory.purged",
    targetType: "memory",
    targetId: existing.id,
    metadata: { mediaCount: existing.media.length },
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/baby/${context.baby.id}/removed`);
}

/**
 * Takes a single photo off a memory. The bytes stay exactly where they are —
 * it moves to "Recently removed", where it can be put back.
 */
export async function removeMedia(form: FormData): Promise<void> {
  const user = await requireUser();
  const mediaId = text(form, "mediaId");

  const media = await db.media.findFirst({
    where: { id: mediaId, deletedAt: null },
    select: { id: true, babyId: true, memoryId: true, uploadedById: true },
  });
  if (!media) return;

  const context = await requireBaby(user, media.babyId, "contribute");
  if (!canDelete(context.role, media.uploadedById, user.id)) {
    throw new ForbiddenError("Only a family owner can remove someone else's photo");
  }

  await db.media.update({ where: { id: media.id }, data: { deletedAt: new Date() } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "media.removed",
    targetType: "media",
    targetId: media.id,
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/baby/${context.baby.id}/removed`);
  if (media.memoryId) revalidatePath(`/memory/${media.memoryId}`);
}

export async function restoreMedia(form: FormData): Promise<void> {
  const user = await requireUser();
  const mediaId = text(form, "mediaId");

  const media = await db.media.findFirst({
    where: { id: mediaId, deletedAt: { not: null } },
    select: { id: true, babyId: true, memoryId: true, uploadedById: true },
  });
  if (!media) return;

  const context = await requireBaby(user, media.babyId, "contribute");
  if (!canDelete(context.role, media.uploadedById, user.id)) {
    throw new ForbiddenError("Only a family owner can restore someone else's photo");
  }

  await db.media.update({ where: { id: media.id }, data: { deletedAt: null } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "media.restored",
    targetType: "media",
    targetId: media.id,
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/baby/${context.baby.id}/removed`);
  if (media.memoryId) revalidatePath(`/memory/${media.memoryId}`);
}

/** Destroys one file's bytes. Owner only, and only from what was removed. */
export async function purgeMedia(form: FormData): Promise<void> {
  const user = await requireUser();
  const mediaId = text(form, "mediaId");

  const media = await db.media.findFirst({
    where: { id: mediaId, deletedAt: { not: null } },
    select: { id: true, babyId: true, storageKey: true, thumbnailKey: true },
  });
  if (!media) return;

  const context = await requireBaby(user, media.babyId, "manage");

  await storage.remove(media.storageKey).catch(() => {});
  if (media.thumbnailKey) await storage.remove(media.thumbnailKey).catch(() => {});
  await db.media.delete({ where: { id: media.id } });

  await recordAudit({
    familyId: context.familyId,
    actorId: user.id,
    action: "media.purged",
    targetType: "media",
    targetId: media.id,
  });

  revalidateBaby(context.baby.id);
  revalidatePath(`/baby/${context.baby.id}/removed`);
}

/**
 * Taking a file back off an unfinished memory, from the add screen. It is not
 * destroyed either — a parent tidying up their upload list is not asking to
 * lose a photograph, and they get it back from "Recently removed".
 */
export async function discardDraftMedia(mediaId: string): Promise<{ ok: boolean }> {
  const user = await requireUser();

  const media = await db.media.findFirst({
    where: { id: mediaId, uploadedById: user.id, memoryId: null, deletedAt: null },
    select: { id: true, babyId: true },
  });
  if (!media) return { ok: false };

  await db.media.update({ where: { id: media.id }, data: { deletedAt: new Date() } });
  revalidatePath(`/baby/${media.babyId}/removed`);
  return { ok: true };
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function readMemoryForm(form: FormData) {
  const mood = optionalText(form, "mood");
  const kind = optionalText(form, "kind");

  return {
    babyId: text(form, "babyId"),
    body: optionalText(form, "body"),
    title: optionalText(form, "title"),
    occurredOn: text(form, "occurredOn"),
    mood: mood && (MOODS as readonly string[]).includes(mood) ? (mood as (typeof MOODS)[number]) : null,
    kind: kind && (KINDS as readonly string[]).includes(kind) ? (kind as (typeof KINDS)[number]) : "MOMENT",
    locationName: optionalText(form, "locationName"),
    milestoneKey: optionalText(form, "milestoneKey"),
  };
}

/**
 * Which files this memory may claim.
 *
 * Everything still attached to the draft is claimed, in the order it was
 * uploaded — the draft is the record of what the parent gathered, and it
 * survives a dropped connection, a reload, or a different device. Ids sent by
 * the form are honoured too, for an upload that finished after the last
 * autosave, and are checked the same way: only rows belonging to this child,
 * uploaded by this person, attached to nothing else and not removed can be
 * claimed. An id guessed from another family's archive matches nothing.
 */
async function claimableMedia(params: {
  mediaIds: string[];
  draftId: string | null;
  babyId: string;
  userId: string;
}): Promise<{ id: string }[]> {
  const { mediaIds, draftId, babyId, userId } = params;

  const fromDraft = draftId
    ? await db.media.findMany({
        where: { draftId, babyId, uploadedById: userId, memoryId: null, letterId: null, deletedAt: null },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      })
    : [];

  const extraIds = mediaIds.filter((id) => !fromDraft.some((row) => row.id === id));

  const fromForm = extraIds.length
    ? await db.media.findMany({
        where: { id: { in: extraIds }, babyId, uploadedById: userId, memoryId: null, letterId: null, deletedAt: null },
        select: { id: true },
      })
    : [];

  // Preserve the order the parent arranged them in.
  const byId = new Map(fromForm.map((row) => [row.id, row]));
  const ordered = extraIds.map((id) => byId.get(id)).filter((row): row is { id: string } => Boolean(row));

  return [...fromDraft, ...ordered];
}

async function resolveLocation(familyId: string, name: string | null): Promise<string | null> {
  if (!name) return null;

  const existing = await db.location.findFirst({
    where: { familyId, name: { equals: name, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;

  const location = await db.location.upsert({
    where: { familyId_name: { familyId, name } },
    create: { familyId, name },
    update: {},
    select: { id: true },
  });
  return location.id;
}

/**
 * People are typed as names, not picked from a directory. A name that's new
 * quietly becomes part of the family's cast — but "Nana", "nana" and "NANA"
 * are one grandmother, so an existing name is matched regardless of case and
 * keeps whatever spelling the family first gave it.
 */
async function resolvePeople(familyId: string, names: string[]): Promise<string[]> {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))].slice(0, 20);
  if (unique.length === 0) return [];

  const existing = await db.person.findMany({
    where: { familyId, OR: unique.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) },
    select: { id: true, name: true },
  });
  const byLowerName = new Map(existing.map((person) => [person.name.toLowerCase(), person.id]));

  const ids: string[] = [];
  for (const name of unique) {
    const found = byLowerName.get(name.toLowerCase());
    if (found) {
      ids.push(found);
      continue;
    }
    const created = await db.person.upsert({
      where: { familyId_name: { familyId, name } },
      create: { familyId, name },
      update: {},
      select: { id: true },
    });
    byLowerName.set(name.toLowerCase(), created.id);
    ids.push(created.id);
  }

  return ids;
}

async function attachMilestone(params: {
  babyId: string;
  memoryId: string;
  key: string | null;
  fallbackTitle: string;
  achievedOn: Date;
}) {
  const title = (params.key ? suggestedTitle(params.key) : null) ?? params.fallbackTitle;

  if (params.key) {
    await db.milestone.upsert({
      where: { babyId_key: { babyId: params.babyId, key: params.key } },
      create: {
        babyId: params.babyId,
        key: params.key,
        title,
        achievedOn: params.achievedOn,
        memoryId: params.memoryId,
      },
      update: { achievedOn: params.achievedOn, memoryId: params.memoryId, title },
    });
    return;
  }

  await db.milestone.create({
    data: { babyId: params.babyId, title, achievedOn: params.achievedOn, memoryId: params.memoryId },
  });
}

function revalidateBaby(babyId: string) {
  revalidatePath(`/baby/${babyId}`);
  revalidatePath(`/baby/${babyId}/timeline`);
  revalidatePath(`/baby/${babyId}/gallery`);
  revalidatePath(`/baby/${babyId}/milestones`);
}

function failure(error: unknown): FormState {
  if (error instanceof ForbiddenError) return formError(error.message);
  if (error instanceof NotFoundError) return formError("That archive isn't here");
  throw error;
}
