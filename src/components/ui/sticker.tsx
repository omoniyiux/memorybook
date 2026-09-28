import { STICKER_LABELS, stickerUrl, type StickerName } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

/**
 * Stickers are flat SVGs served as files, not inlined, so the browser caches
 * them once and a page full of firsts costs almost nothing.
 *
 * By default they are decoration and hidden from screen readers — a rainbow
 * beside the word "rainbow" is noise. Pass `decorative={false}` where the
 * sticker is carrying the meaning on its own.
 */
export function Sticker({
  name,
  size = 28,
  decorative = true,
  float,
  className,
}: {
  name: StickerName;
  size?: number;
  decorative?: boolean;
  /** Gentle bobbing, for a sticker standing alone on an otherwise empty page. */
  float?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={stickerUrl(name)}
      alt={decorative ? "" : STICKER_LABELS[name]}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={cn("inline-block select-none", float && "animate-float", className)}
      style={{ width: size, height: size }}
    />
  );
}
