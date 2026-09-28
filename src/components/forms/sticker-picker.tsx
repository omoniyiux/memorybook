"use client";

import { useState } from "react";
import { Sticker } from "@/components/ui/sticker";
import {
  MAX_STICKERS_PER_MEMORY,
  STICKER_GROUPS,
  STICKER_LABELS,
  type StickerName,
} from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

/**
 * Decorating a memory, the way you'd decorate a scrapbook page.
 *
 * Chosen stickers show large at the top so the effect is visible while you
 * pick, and the whole thing is plain buttons — a child sitting on a parent's
 * lap should be able to tap one.
 */
export function StickerPicker({
  name = "stickers",
  defaultValue = [],
}: {
  name?: string;
  defaultValue?: StickerName[];
}) {
  const [chosen, setChosen] = useState<StickerName[]>(defaultValue);
  const [open, setOpen] = useState(defaultValue.length > 0);

  const full = chosen.length >= MAX_STICKERS_PER_MEMORY;

  function toggle(sticker: StickerName) {
    setChosen((current) => {
      if (current.includes(sticker)) return current.filter((entry) => entry !== sticker);
      if (current.length >= MAX_STICKERS_PER_MEMORY) return current;
      return [...current, sticker];
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex items-center gap-2 self-start text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
      >
        <Sticker
          name="star"
          size={18}
          className="transition-transform duration-300 ease-[var(--ease-pop)] group-hover:rotate-[20deg] group-hover:scale-125"
        />
        Add stickers
      </button>
    );
  }

  return (
    <div>
      <p className="text-sm font-medium text-ink">
        Stickers <span className="ml-1 text-xs font-normal text-muted">Optional</span>
      </p>

      {chosen.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] bg-shade px-4 py-3">
          {chosen.map((sticker) => (
            <button
              key={sticker}
              type="button"
              onClick={() => toggle(sticker)}
              aria-label={`Remove ${STICKER_LABELS[sticker]}`}
              className="animate-pop transition-transform duration-200 ease-[var(--ease-pop)] hover:scale-110 hover:rotate-6 active:scale-90"
            >
              <Sticker name={sticker} size={40} />
            </button>
          ))}
          <span className="caption ml-1">Tap one to take it off</span>
        </div>
      ) : (
        <p className="caption mt-2">Pick up to {MAX_STICKERS_PER_MEMORY}.</p>
      )}

      <div className="mt-4 flex flex-col gap-4">
        {STICKER_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="marker">{group.label}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {group.stickers.map((sticker) => {
                const active = chosen.includes(sticker);
                const disabled = full && !active;

                return (
                  <button
                    key={sticker}
                    type="button"
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() => toggle(sticker)}
                    title={STICKER_LABELS[sticker]}
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-[var(--radius-sm)] border press hover-wiggle",
                      active
                        ? "border-ink bg-shade scale-110"
                        : "border-transparent hover:border-line hover:bg-shade/60",
                      disabled && "opacity-35",
                    )}
                  >
                    <Sticker name={sticker} size={32} />
                    <span className="sr-only">{STICKER_LABELS[sticker]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {chosen.map((sticker) => (
        <input key={sticker} type="hidden" name={name} value={sticker} />
      ))}
    </div>
  );
}
