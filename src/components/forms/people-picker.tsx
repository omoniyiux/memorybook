"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * People are typed, not managed. Whoever was there gets a name, and the name
 * quietly joins the family's cast — no separate screen to visit first.
 */
export function PeoplePicker({
  suggestions,
  defaultValue = [],
  name = "people",
}: {
  suggestions: string[];
  defaultValue?: string[];
  name?: string;
}) {
  const [chosen, setChosen] = useState<string[]>(defaultValue);
  const [draft, setDraft] = useState("");

  const add = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setChosen((current) => (current.some((entry) => entry.toLowerCase() === trimmed.toLowerCase()) ? current : [...current, trimmed]));
    setDraft("");
  };

  const unchosen = suggestions.filter(
    (suggestion) => !chosen.some((entry) => entry.toLowerCase() === suggestion.toLowerCase()),
  );

  return (
    <div>
      <p className="text-sm font-medium text-ink">
        Who was there? <span className="ml-1 text-xs font-normal text-muted">Optional</span>
      </p>

      {chosen.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {chosen.map((person) => (
            <li key={person}>
              <span className="inline-flex animate-pop items-center gap-1.5 rounded-full bg-shade py-1.5 pl-3 pr-1.5 text-sm">
                {person}
                <button
                  type="button"
                  onClick={() => setChosen((current) => current.filter((entry) => entry !== person))}
                  aria-label={`Remove ${person}`}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-muted transition-colors hover:bg-line hover:text-ink"
                >
                  <X size={12} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </span>
              <input type="hidden" name={name} value={person} />
            </li>
          ))}
        </ul>
      )}

      {unchosen.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {unchosen.slice(0, 8).map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => add(suggestion)}
              className="press inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-ink"
            >
              <Plus size={13} strokeWidth={2} aria-hidden="true" />
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === ",") {
              event.preventDefault();
              add(draft);
            }
          }}
          placeholder="Add someone"
          aria-label="Add someone who was there"
          className={cn(
            "w-full max-w-64 rounded-[var(--radius-button)] border border-line bg-surface px-3.5 py-2 text-sm",
            "placeholder:text-muted/60 hover:border-line-strong focus:border-ink focus:outline-none",
          )}
        />
        {draft.trim() && (
          <button
            type="button"
            onClick={() => add(draft)}
            className="rounded-[var(--radius-button)] border border-line px-3.5 text-sm transition-colors hover:border-line-strong"
          >
            Add
          </button>
        )}
      </div>
    </div>
  );
}
