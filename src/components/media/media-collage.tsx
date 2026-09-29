import { Mic, Play } from "lucide-react";
import { Photo } from "@/components/media/photo";
import { mediaUrl } from "@/lib/media/urls";
import { formatDuration } from "@/lib/utils/duration";
import { cn } from "@/lib/utils/cn";
import type { MediaKind } from "@/generated/prisma/enums";

export type CollageMedia = {
  id: string;
  kind: MediaKind;
  width: number | null;
  height: number | null;
  placeholder: string | null;
  durationMs: number | null;
};

/**
 * Lays photographs out the way a scrapbook page would.
 *
 * A single photo keeps its own proportions — a portrait of a sleeping
 * newborn is not cropped square to satisfy a grid. Several photos fall into
 * an arrangement that stays calm at any width.
 */
export function MediaCollage({
  media,
  total,
  alt,
  className,
  priority,
}: {
  media: CollageMedia[];
  total: number;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  if (media.length === 0) return null;

  const shown = media.slice(0, 4);
  const overflow = total - shown.length;

  if (shown.length === 1) {
    const only = shown[0]!;
    const aspect = only.width && only.height ? only.width / only.height : null;

    return (
      <Tile
        media={only}
        alt={alt}
        priority={priority}
        className={cn("rounded-[var(--radius-md)]", className)}
        aspect={aspect ? Math.max(0.62, Math.min(aspect, 1.9)) : 4 / 3}
        sizes="(max-width: 768px) 100vw, 720px"
      />
    );
  }

  if (shown.length === 2) {
    return (
      <div className={cn("grid grid-cols-2 gap-1.5 overflow-hidden rounded-[var(--radius-md)]", className)}>
        {shown.map((item) => (
          <Tile key={item.id} media={item} alt={alt} aspect={1} sizes="(max-width: 768px) 50vw, 360px" />
        ))}
      </div>
    );
  }

  if (shown.length === 3) {
    return (
      <div className={cn("grid grid-cols-3 gap-1.5 overflow-hidden rounded-[var(--radius-md)]", className)}>
        <Tile
          media={shown[0]!}
          alt={alt}
          aspect={1}
          className="col-span-2 row-span-2 h-full"
          sizes="(max-width: 768px) 66vw, 480px"
        />
        <Tile media={shown[1]!} alt={alt} aspect={1} sizes="(max-width: 768px) 33vw, 240px" />
        <Tile media={shown[2]!} alt={alt} aspect={1} sizes="(max-width: 768px) 33vw, 240px" />
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-2 gap-1.5 overflow-hidden rounded-[var(--radius-md)]", className)}>
      {shown.map((item, index) => (
        <Tile
          key={item.id}
          media={item}
          alt={alt}
          aspect={1}
          sizes="(max-width: 768px) 50vw, 360px"
          overflow={index === 3 && overflow > 0 ? overflow : undefined}
        />
      ))}
    </div>
  );
}

function Tile({
  media,
  alt,
  aspect,
  className,
  sizes,
  priority,
  overflow,
}: {
  media: CollageMedia;
  alt: string;
  aspect: number;
  className?: string;
  sizes?: string;
  priority?: boolean;
  overflow?: number;
}) {
  const duration = formatDuration(media.durationMs);

  if (media.kind === "AUDIO") {
    return (
      <div
        className={cn("flex items-center gap-3 bg-sage-soft px-5 py-6", className)}
        style={{ aspectRatio: aspect }}
      >
        <Mic size={18} strokeWidth={1.7} aria-hidden="true" />
        <span className="text-sm">A recording{duration ? ` · ${duration}` : ""}</span>
      </div>
    );
  }

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <Photo
        src={mediaUrl(media.id, "thumb")}
        alt={alt}
        placeholder={media.placeholder}
        aspect={aspect}
        priority={priority}
        sizes={sizes}
        className="h-full w-full"
      />

      {media.kind === "VIDEO" && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink/55 text-paper backdrop-blur-sm">
            <Play size={16} strokeWidth={2} fill="currentColor" aria-hidden="true" />
          </span>
        </span>
      )}

      {media.kind === "VIDEO" && duration && (
        <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-ink/60 px-2 py-0.5 text-[0.6875rem] font-medium text-paper">
          {duration}
        </span>
      )}

      {overflow !== undefined && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/45">
          <span className="font-display text-2xl text-paper">+{overflow}</span>
        </span>
      )}
    </div>
  );
}
