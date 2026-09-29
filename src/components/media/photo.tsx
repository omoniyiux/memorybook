"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Private photos are served through an authorised route, so they can't go
 * through Next's image optimiser — it fetches without the viewer's cookies.
 * Thumbnails are generated at upload time instead, which is why a plain
 * <img> is the right tool here rather than a limitation.
 *
 * While the bytes are in flight the frame is filled with the photo's own
 * dominant colour, so a loading gallery looks like a gallery rather than a
 * grid of grey boxes.
 */
export function Photo({
  src,
  alt,
  placeholder,
  aspect,
  className,
  imgClassName,
  priority,
  sizes,
}: {
  src: string;
  alt: string;
  placeholder?: string | null;
  /** width / height. Omit to let the image keep its natural proportions. */
  aspect?: number | null;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  sizes?: string;
}) {
  // Tracked by src rather than as a bare boolean, so pointing this at a
  // different photo resets the fade without any effect to keep in sync.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const loaded = loadedSrc === src;
  const failed = failedSrc === src;

  /**
   * A cached image finishes decoding before React can attach onLoad, and
   * then that event never fires — which would leave the photo faded out
   * forever. Checking `complete` as the element attaches catches exactly
   * that case, and it's the common one: it happens on every revisit.
   */
  const attach = useCallback(
    (node: HTMLImageElement | null) => {
      if (node?.complete && node.naturalWidth > 0) setLoadedSrc(src);
    },
    [src],
  );

  return (
    <div
      className={cn("relative overflow-hidden bg-shade", className)}
      style={{
        backgroundColor: placeholder ?? undefined,
        aspectRatio: aspect ? `${aspect}` : undefined,
      }}
    >
      {!failed && (
        // See the note above on why this isn't next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={attach}
          src={src}
          alt={alt}
          sizes={sizes}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setFailedSrc(src)}
          className={cn(
            "h-full w-full object-cover transition-opacity duration-500 ease-[var(--ease-gentle)]",
            loaded ? "opacity-100" : "opacity-0",
            imgClassName,
          )}
        />
      )}
      {failed && (
        <div className="flex h-full w-full items-center justify-center p-4">
          <p className="caption text-center">This photo couldn&rsquo;t be loaded</p>
        </div>
      )}
    </div>
  );
}
