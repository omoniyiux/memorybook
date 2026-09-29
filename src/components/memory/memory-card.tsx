import Link from "next/link";
import { MapPin } from "lucide-react";
import { MediaCollage } from "@/components/media/media-collage";
import { Pill } from "@/components/ui/pill";
import { Sticker } from "@/components/ui/sticker";
import { StickerStrip } from "@/components/memory/sticker-strip";
import { MOOD_STICKER, milestoneSticker } from "@/lib/stickers";
import { moodMeta } from "@/lib/moods";
import { ageAt, formatLongDate } from "@/lib/dates";
import type { MemoryCardData } from "@/lib/queries/memories";
import { cn } from "@/lib/utils/cn";

/**
 * One entry in the story. The photograph comes first, then the words, then
 * the quiet details — and the whole card is one link, so reading it is a
 * single tap on a phone.
 */
export function MemoryCard({
  memory,
  birthDate,
  babyName,
  showDate = true,
  priority,
  className,
}: {
  memory: MemoryCardData;
  birthDate: Date;
  babyName: string;
  showDate?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const age = ageAt(birthDate, memory.occurredOn);
  const mood = moodMeta(memory.mood);
  const excerpt = memory.body?.trim();

  return (
    <article className={cn("group", className)}>
      <Link href={`/memory/${memory.id}`} className="block focus-visible:outline-none">
        {showDate && (
          <div className="mb-3 flex items-baseline gap-3">
            <span className="marker">{age.marker}</span>
            <span className="caption">{formatLongDate(memory.occurredOn)}</span>
          </div>
        )}

        {memory.media.length > 0 && (
          <MediaCollage
            media={memory.media}
            total={memory.mediaCount}
            alt={`${babyName}, ${age.label}`}
            priority={priority}
            className="transition-all duration-500 ease-[var(--ease-gentle)] group-hover:brightness-[1.03] group-hover:scale-[1.008]"
          />
        )}

        {(memory.title || excerpt) && (
          <div className={cn(memory.media.length > 0 && "mt-4")}>
            {memory.title && <h3 className="display-sm">{memory.title}</h3>}
            {excerpt && (
              <p
                className={cn(
                  "text-[1.0625rem] leading-relaxed text-ink/90",
                  memory.title && "mt-1.5",
                  memory.media.length > 0 ? "line-clamp-3" : "line-clamp-6",
                )}
              >
                {excerpt}
              </p>
            )}
          </div>
        )}

        {memory.stickers.length > 0 && (
          <StickerStrip stickers={memory.stickers} size={36} className="mt-3" animateOnHover />
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          {memory.kind === "MILESTONE" && (
            <Pill tone="honey">
              <Sticker name={milestoneSticker(null)} size={15} />
              A first
            </Pill>
          )}
          {mood && (
            <Pill tone={mood.tone}>
              <Sticker name={MOOD_STICKER[mood.value]} size={15} />
              {mood.label}
            </Pill>
          )}
          {memory.location && (
            <span className="caption inline-flex items-center gap-1">
              <MapPin size={12} strokeWidth={1.8} aria-hidden="true" />
              {memory.location.name}
            </span>
          )}
        </div>
      </Link>
    </article>
  );
}
