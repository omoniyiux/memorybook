import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { getRemovedLetters, getRemovedMedia, getRemovedMemories } from "@/lib/queries/removed";
import { formatLongDate } from "@/lib/dates";
import { EmptyState } from "@/components/ui/empty-state";
import { Photo } from "@/components/media/photo";
import { mediaUrl } from "@/lib/media/urls";
import { RestoreLetter, RestoreMemory, RestoreMediaItem } from "@/components/memory/restore-actions";

export const metadata: Metadata = { title: "Recently removed" };

/**
 * Nothing leaves this app quietly.
 *
 * Every memory and every photograph that stops being part of the story ends
 * up on this page instead of being destroyed, and stays here until somebody
 * deliberately says otherwise. There is no timer counting down at the top of
 * it, because a family that changes its mind in five weeks rather than four
 * has not done anything wrong.
 */
export default async function RemovedPage({ params }: { params: Promise<{ babyId: string }> }) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { baby, role } = context;
  const [memories, media, letters] = await Promise.all([
    getRemovedMemories(baby.id),
    getRemovedMedia(baby.id),
    getRemovedLetters(baby.id),
  ]);
  const isOwner = role === "OWNER";
  const empty = memories.length === 0 && media.length === 0 && letters.length === 0;

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
      <Link
        href={`/baby/${baby.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
        {baby.name}
      </Link>

      <header className="mt-10">
        <h1 className="display-lg">Recently removed</h1>
        <p className="mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-muted">
          Anything taken out of {baby.name}&rsquo;s story waits here. Nothing on this page is deleted on a
          timer. The files are still kept, exactly as they were.
        </p>
      </header>

      {empty ? (
        <EmptyState
          sticker="box"
          title="Nothing has been removed."
          description="If you ever take a memory or a photo out of the story, you'll find it here."
          className="py-16"
        />
      ) : (
        <>
          {memories.length > 0 && (
            <section className="mt-14 border-t border-line pt-8">
              <h2 className="marker">Memories</h2>
              <ul className="mt-6 flex flex-col divide-y divide-line">
                {memories.map((memory) => (
                  <li key={memory.id} className="flex items-start gap-4 py-5 first:pt-0">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-shade">
                      {memory.cover && (
                        <Photo
                          src={mediaUrl(memory.cover.id, "thumb")}
                          alt=""
                          placeholder={memory.cover.placeholder}
                          aspect={1}
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[0.9375rem]">
                        {memory.title ?? excerpt(memory.body) ?? formatLongDate(memory.occurredOn)}
                      </p>
                      <p className="caption mt-1">
                        {formatLongDate(memory.occurredOn)}
                        {memory.mediaCount > 0 && ` · ${memory.mediaCount} file${memory.mediaCount === 1 ? "" : "s"}`}
                        {` · removed ${formatDistanceToNow(memory.deletedAt, { addSuffix: true })}`}
                      </p>
                      <RestoreMemory memoryId={memory.id} canPurge={isOwner} className="mt-3" />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {letters.length > 0 && (
            <section className="mt-14 border-t border-line pt-8">
              <h2 className="marker">Letters</h2>
              <ul className="mt-6 flex flex-col divide-y divide-line">
                {letters.map((letter) => (
                  <li key={letter.id} className="py-5 first:pt-0">
                    <p className="text-[0.9375rem]">{letter.title}</p>
                    <p className="caption mt-1">
                      {letter.authorName} · {formatLongDate(letter.writtenOn)} · removed{" "}
                      {formatDistanceToNow(letter.deletedAt, { addSuffix: true })}
                    </p>
                    <RestoreLetter letterId={letter.id} className="mt-3" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {media.length > 0 && (
            <section className="mt-14 border-t border-line pt-8">
              <h2 className="marker">Photos, videos and recordings</h2>
              <p className="caption mt-3">
                Taken off a memory, or left behind by an unfinished one. Put one back and it returns to where it
                came from.
              </p>

              <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                {media.map((item) => (
                  <li key={item.id} className="flex flex-col gap-2">
                    <div className="aspect-square overflow-hidden rounded-[var(--radius-sm)] bg-shade">
                      {item.kind === "AUDIO" ? (
                        <span className="caption flex h-full w-full items-center justify-center">Recording</span>
                      ) : (
                        <Photo src={mediaUrl(item.id, "thumb")} alt="" placeholder={item.placeholder} aspect={1} />
                      )}
                    </div>
                    <p className="caption">
                      {item.memory?.title ?? kindLabel(item.kind)} · removed{" "}
                      {formatDistanceToNow(item.deletedAt, { addSuffix: true })}
                    </p>
                    <RestoreMediaItem mediaId={item.id} canPurge={isOwner} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {isOwner && (
            <p className="caption mt-14 border-t border-line pt-8">
              Only you, as the owner of this archive, can delete anything for good, and doing it destroys the
              file itself. Everyone else can restore, and nothing more.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function excerpt(body: string | null): string | null {
  if (!body) return null;
  const clean = body.trim();
  return clean.length > 80 ? `${clean.slice(0, 80).trimEnd()}…` : clean;
}

function kindLabel(kind: "IMAGE" | "VIDEO" | "AUDIO"): string {
  if (kind === "IMAGE") return "Photo";
  if (kind === "VIDEO") return "Video";
  return "Recording";
}
