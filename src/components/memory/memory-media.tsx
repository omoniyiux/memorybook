"use client";

import { useState } from "react";
import { Photo } from "@/components/media/photo";
import { VideoPlayer } from "@/components/media/video-player";
import { AudioPlayer } from "@/components/media/audio-player";
import { MediaViewer, type ViewerItem } from "@/components/media/media-viewer";
import { mediaUrl } from "@/lib/media/urls";

/**
 * The media on a memory page, stacked down the page at reading width rather
 * than packed into a grid. Photos keep their own shape; tapping one opens it
 * full-bleed.
 */
export function MemoryMedia({ media, caption }: { media: ViewerItem[]; caption: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const viewable = media.filter((item) => item.kind !== "AUDIO");

  return (
    <>
      <div className="flex flex-col gap-4">
        {media.map((item) => {
          if (item.kind === "AUDIO") {
            return <AudioPlayer key={item.id} mediaId={item.id} durationMs={item.durationMs} />;
          }

          if (item.kind === "VIDEO") {
            return (
              <VideoPlayer
                key={item.id}
                mediaId={item.id}
                hasPoster
                aspect={item.width && item.height ? item.width / item.height : 16 / 9}
              />
            );
          }

          const viewerIndex = viewable.findIndex((candidate) => candidate.id === item.id);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setOpenIndex(viewerIndex)}
              className="block w-full cursor-zoom-in overflow-hidden rounded-[var(--radius-md)]"
              aria-label="View this photo larger"
            >
              <Photo
                src={mediaUrl(item.id)}
                alt={caption}
                placeholder={item.placeholder}
                aspect={item.width && item.height ? item.width / item.height : null}
                sizes="(max-width: 768px) 100vw, 680px"
                className="w-full"
                imgClassName="object-contain"
              />
            </button>
          );
        })}
      </div>

      {openIndex !== null && (
        <MediaViewer
          items={viewable}
          index={openIndex}
          caption={caption}
          onClose={() => setOpenIndex(null)}
          onIndexChange={setOpenIndex}
        />
      )}
    </>
  );
}
