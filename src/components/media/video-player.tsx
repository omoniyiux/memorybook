"use client";

import { mediaUrl } from "@/lib/media/urls";
import { cn } from "@/lib/utils/cn";

/**
 * Videos stream from the same authorised route as everything else. The
 * poster captured at upload time means the frame is filled before a single
 * byte of video is requested, and `preload="metadata"` keeps a timeline full
 * of videos from quietly downloading hundreds of megabytes.
 */
export function VideoPlayer({
  mediaId,
  hasPoster,
  aspect,
  className,
  autoPlay,
}: {
  mediaId: string;
  hasPoster: boolean;
  aspect?: number | null;
  className?: string;
  autoPlay?: boolean;
}) {
  return (
    <video
      controls
      playsInline
      preload="metadata"
      autoPlay={autoPlay}
      poster={hasPoster ? mediaUrl(mediaId, "thumb") : undefined}
      src={mediaUrl(mediaId)}
      style={{ aspectRatio: aspect ? `${aspect}` : undefined }}
      className={cn("w-full rounded-[var(--radius-md)] bg-ink", className)}
    >
      Your browser can&rsquo;t play this video.
    </video>
  );
}
