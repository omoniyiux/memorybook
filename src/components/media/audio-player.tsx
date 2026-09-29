import { Mic } from "lucide-react";
import { mediaUrl } from "@/lib/media/urls";
import { formatDuration } from "@/lib/utils/duration";

/**
 * A recording of someone's voice is treated as a memory in its own right,
 * not an attachment — so it gets a frame of its own rather than a file name
 * with a paperclip beside it.
 */
export function AudioPlayer({ mediaId, durationMs }: { mediaId: string; durationMs: number | null }) {
  const duration = formatDuration(durationMs);

  return (
    <figure className="rounded-[var(--radius-md)] border border-line bg-surface p-5">
      <figcaption className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-soft">
          <Mic size={15} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="text-sm">A recording{duration ? ` · ${duration}` : ""}</span>
      </figcaption>

      <audio controls preload="metadata" src={mediaUrl(mediaId)} className="mt-4 w-full">
        Your browser can&rsquo;t play this recording.
      </audio>
    </figure>
  );
}
