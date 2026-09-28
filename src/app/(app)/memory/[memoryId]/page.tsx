import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { canDelete, requireFamilyRole } from "@/lib/permissions";
import { getMemoryDetail, getMemoryNeighbours } from "@/lib/queries/memories";
import { ageAt, formatLongDate } from "@/lib/dates";
import { moodMeta } from "@/lib/moods";
import { Pill } from "@/components/ui/pill";
import { Sticker } from "@/components/ui/sticker";
import { StickerStrip } from "@/components/memory/sticker-strip";
import { MOOD_STICKER, milestoneSticker } from "@/lib/stickers";
import { MemoryMedia } from "@/components/memory/memory-media";
import { MemoryActions } from "@/components/memory/memory-actions";

export const metadata: Metadata = { title: "A memory" };

export default async function MemoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>;
  searchParams: Promise<{ new?: string }>;
}) {
  const user = await requireUser();
  const { memoryId } = await params;
  const { new: isNew } = await searchParams;

  const memory = await getMemoryDetail(memoryId, user.id);
  if (!memory) notFound();

  const role = await requireFamilyRole(user, memory.baby.familyId, "view");
  const neighbours = await getMemoryNeighbours(memory.baby.id, memory.occurredOn, memory.id);
  const age = ageAt(memory.baby.birthDate, memory.occurredOn);
  const mood = moodMeta(memory.mood);
  const people = memory.people.map((entry) => entry.person);
  const heading = memory.title ?? memory.milestone?.title ?? null;

  return (
    <main id="content">
      <article className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
        <Link
          href={`/baby/${memory.baby.id}/timeline`}
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
          {memory.baby.name}&rsquo;s timeline
        </Link>

        {isNew && (
          <p className="mt-6 rounded-[var(--radius-button)] bg-sage-soft px-4 py-3 text-sm" role="status">
            Kept. It&rsquo;s in {memory.baby.name}&rsquo;s timeline now.
          </p>
        )}

        {/* Dateline ---------------------------------------------------------- */}
        <header className="mt-10 animate-rise">
          <p className="marker">{age.marker}</p>

          {heading ? (
            <>
              <p className="mt-2 text-[0.9375rem] text-muted">{formatLongDate(memory.occurredOn)}</p>
              <div className="mt-5 flex items-start gap-4">
                {memory.milestone && (
                  <Sticker name={milestoneSticker(memory.milestone.key)} size={52} className="mt-1 shrink-0" />
                )}
                <h1 className="display-lg text-balance">{heading}</h1>
              </div>
            </>
          ) : (
            // Untitled is the common case — a photo and a sentence. The day it
            // happened is then the name of the page, rather than leaving the
            // document with no heading at all.
            <h1 className="mt-2 text-[0.9375rem] font-normal text-muted">{formatLongDate(memory.occurredOn)}</h1>
          )}
        </header>

        {memory.media.length > 0 && (
          <div className="mt-10">
            <MemoryMedia media={memory.media} caption={`${memory.baby.name}, ${age.label}`} />
          </div>
        )}

        {memory.body && <div className="prose-memory mt-10">{memory.body}</div>}

        {memory.stickers.length > 0 && <StickerStrip stickers={memory.stickers} size={52} className="mt-10 gap-3" />}

        {/* The quiet details ------------------------------------------------- */}
        <footer className="mt-14 border-t border-line pt-8">
          <div className="flex flex-col gap-6">
            {(memory.kind === "MILESTONE" || mood) && (
              <div className="flex flex-wrap gap-2">
                {memory.kind === "MILESTONE" && (
                  <Pill tone="honey">
                    <Sticker name={milestoneSticker(memory.milestone?.key ?? null)} size={15} />
                    A first
                  </Pill>
                )}
                {mood && (
                  <Pill tone={mood.tone}>
                    <Sticker name={MOOD_STICKER[mood.value]} size={15} />
                    {mood.label}
                  </Pill>
                )}
              </div>
            )}

            {people.length > 0 && (
              <div>
                <h2 className="marker">Who was there</h2>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                  {people.map((person) => (
                    <li key={person.id}>
                      <Link
                        href={`/baby/${memory.baby.id}/people/${person.id}`}
                        className="text-[0.9375rem] underline-offset-4 hover:underline"
                      >
                        {person.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {memory.location && (
              <p className="inline-flex items-center gap-1.5 text-[0.9375rem] text-muted">
                <MapPin size={14} strokeWidth={1.8} aria-hidden="true" />
                {memory.location.name}
              </p>
            )}

            <p className="caption">Kept by {memory.author.name}</p>
          </div>

          <MemoryActions
            memoryId={memory.id}
            babyId={memory.baby.id}
            canEdit={role === "OWNER" || memory.authorId === user.id}
            canRemove={canDelete(role, memory.authorId, user.id)}
            className="mt-10"
          />
        </footer>

        {/* Turning the page. Reading a memory and having to go back to the
            timeline to find your place is not how a book works. */}
        {(neighbours.older || neighbours.newer) && (
          <nav aria-label="Nearby memories" className="mt-12 grid gap-3 border-t border-line pt-8 sm:grid-cols-2">
            {neighbours.older ? (
              <Link
                href={`/memory/${neighbours.older.id}`}
                className="group rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3.5 press hover:border-line-strong"
              >
                <span className="marker flex items-center gap-1.5">
                  <ArrowLeft size={12} strokeWidth={2} aria-hidden="true" />
                  Earlier
                </span>
                <span className="mt-1.5 block truncate text-[0.9375rem]">
                  {neighbours.older.title ?? formatLongDate(neighbours.older.occurredOn)}
                </span>
              </Link>
            ) : (
              <span />
            )}

            {neighbours.newer && (
              <Link
                href={`/memory/${neighbours.newer.id}`}
                className="group rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3.5 text-right press hover:border-line-strong sm:col-start-2"
              >
                <span className="marker flex items-center justify-end gap-1.5">
                  Later
                  <ArrowRight size={12} strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="mt-1.5 block truncate text-[0.9375rem]">
                  {neighbours.newer.title ?? formatLongDate(neighbours.newer.occurredOn)}
                </span>
              </Link>
            )}
          </nav>
        )}
      </article>
    </main>
  );
}
