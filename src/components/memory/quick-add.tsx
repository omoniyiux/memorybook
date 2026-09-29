import Link from "next/link";
import { Sticker } from "@/components/ui/sticker";
import type { StickerName } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

/**
 * Four ways in. They all land on the same screen — the difference is what's
 * already open when you get there, so nobody has to hunt for the camera.
 */
export function QuickAdd({ babyId, className }: { babyId: string; className?: string }) {
  const options: { href: string; label: string; sticker: StickerName }[] = [
    { href: `/baby/${babyId}/new`, label: "Photo", sticker: "camera" },
    { href: `/baby/${babyId}/new`, label: "Story", sticker: "music-note" },
    { href: `/baby/${babyId}/new?kind=MILESTONE`, label: "A first", sticker: "star" },
    { href: `/baby/${babyId}/letters/new`, label: "Letter", sticker: "heart" },
  ];

  return (
    <div className={cn("flex flex-wrap justify-center gap-2.5", className)}>
      {options.map((option) => (
        <Link
          key={option.label}
          href={option.href}
          className="group press inline-flex flex-col items-center gap-2 rounded-[var(--radius-md)] border border-line bg-surface px-6 py-4 text-sm hover:-translate-y-0.5 hover:border-line-strong hover:bg-shade/40 hover:shadow-[var(--shadow-card)]"
        >
          <Sticker
            name={option.sticker}
            size={40}
            className="transition-transform duration-300 ease-[var(--ease-pop)] group-hover:-rotate-6 group-hover:scale-115"
          />
          {option.label}
        </Link>
      ))}
    </div>
  );
}
