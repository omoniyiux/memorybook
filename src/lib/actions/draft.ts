"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { requireBaby } from "@/lib/permissions";
import { parseDateInput } from "@/lib/dates";
import { sanitiseStickers } from "@/lib/stickers";

/**
 * Autosave for an unfinished memory.
 *
 * This is the quiet half of the promise that nothing gets lost. The words are
 * kept on the server, not only in the tab, so a phone that dies mid-sentence,
 * a tab the browser evicts while a video uploads, or an accidental back-swipe
 * all cost nothing. The photos are already safe — they were attached to this
 * draft the moment they finished uploading.
 */

const MOODS = ["HAPPY", "EMOTIONAL", "FUNNY", "DIFFICULT", "SPECIAL"] as const;
const KINDS = ["MOMENT", "MILESTONE", "VOICE"] as const;

const draftSchema = z.object({
  draftId: z.string().min(1),
  kind: z.enum(KINDS).optional(),
  title: z.string().max(140).nullable().optional(),
  body: z.string().max(20000).nullable().optional(),
  occurredOn: z.string().nullable().optional(),
  mood: z.enum(MOODS).nullable().optional(),
  stickers: z.array(z.string()).optional(),
  people: z.array(z.string()).optional(),
  locationName: z.string().max(120).nullable().optional(),
  milestoneKey: z.string().max(80).nullable().optional(),
});

export type DraftInput = z.infer<typeof draftSchema>;

export type DraftSaveResult = { ok: boolean; savedAt: number };

export async function saveDraft(input: DraftInput): Promise<DraftSaveResult> {
  const user = await requireUser();

  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, savedAt: 0 };

  const draft = await db.memoryDraft.findFirst({
    where: { id: parsed.data.draftId, authorId: user.id },
    select: { id: true, babyId: true },
  });
  if (!draft) return { ok: false, savedAt: 0 };

  const occurredOn =
    parsed.data.occurredOn === undefined
      ? undefined
      : parsed.data.occurredOn
        ? parseDateInput(parsed.data.occurredOn)
        : null;

  await db.memoryDraft.update({
    where: { id: draft.id },
    data: {
      kind: parsed.data.kind,
      title: trimmed(parsed.data.title),
      body: trimmed(parsed.data.body),
      occurredOn,
      mood: parsed.data.mood,
      stickers: parsed.data.stickers ? sanitiseStickers(parsed.data.stickers) : undefined,
      people: parsed.data.people ? cleanNames(parsed.data.people) : undefined,
      locationName: trimmed(parsed.data.locationName),
      milestoneKey: trimmed(parsed.data.milestoneKey),
    },
  });

  return { ok: true, savedAt: Date.now() };
}

/**
 * Throwing away an unfinished memory does not throw away its photos. They
 * move to what was removed, where they can be restored for as long as the
 * family wants them — a parent discarding a half-written sentence is not
 * asking to destroy the pictures attached to it.
 */
export async function discardDraft(formData: FormData): Promise<void> {
  const user = await requireUser();
  const draftId = String(formData.get("draftId") ?? "");

  const draft = await db.memoryDraft.findFirst({
    where: { id: draftId, authorId: user.id },
    select: { id: true, babyId: true },
  });
  if (!draft) return;

  const context = await requireBaby(user, draft.babyId, "contribute");

  await db.$transaction([
    db.media.updateMany({
      where: { draftId: draft.id, deletedAt: null },
      data: { deletedAt: new Date() },
    }),
    db.memoryDraft.delete({ where: { id: draft.id } }),
  ]);

  revalidatePath(`/baby/${context.baby.id}`);
  revalidatePath(`/baby/${context.baby.id}/removed`);

  // Away from the add screen deliberately. Staying would re-render it with a
  // fresh draft while the browser still holds the old words in the textarea,
  // and autosave would dutifully write them back — the one thing somebody who
  // just threw this away does not want.
  redirect(`/baby/${context.baby.id}`);
}

function trimmed(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const clean = value.trim();
  return clean.length > 0 ? clean : null;
}

function cleanNames(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))].slice(0, 20);
}
