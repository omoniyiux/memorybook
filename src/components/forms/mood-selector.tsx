"use client";

import { useState } from "react";
import { MOODS } from "@/lib/moods";
import { Sticker } from "@/components/ui/sticker";
import { MOOD_STICKER } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

export function MoodSelector({ name = "mood", defaultValue }: { name?: string; defaultValue?: string | null }) {
  const [selected, setSelected] = useState<string | null>(defaultValue ?? null);

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">
        How did it feel? <span className="ml-1 text-xs font-normal text-muted">Optional</span>
      </legend>

      <div className="mt-3 flex flex-wrap gap-2">
        {MOODS.map((mood) => {
          const active = selected === mood.value;
          return (
            <button
              key={mood.value}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(active ? null : mood.value)}
              className={cn(
                "group inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm press",
                active
                  ? "border-ink bg-shade text-ink scale-[1.04]"
                  : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
              )}
            >
              <Sticker
                name={MOOD_STICKER[mood.value]}
                size={26}
                className={cn(
                  "transition-transform duration-300 ease-[var(--ease-pop)] group-hover:scale-115",
                  active && "scale-110",
                )}
              />
              {mood.label}
            </button>
          );
        })}
      </div>

      {selected && <input type="hidden" name={name} value={selected} />}
    </fieldset>
  );
}
