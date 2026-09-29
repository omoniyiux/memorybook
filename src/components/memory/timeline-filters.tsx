"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { MOODS } from "@/lib/moods";
import { Sticker } from "@/components/ui/sticker";
import { MOOD_STICKER } from "@/lib/stickers";
import { cn } from "@/lib/utils/cn";

export type FilterState = {
  q: string | null;
  person: string | null;
  mood: string | null;
  firsts: boolean;
  has: string | null;
  year: number | null;
  month: number | null;
};

export type FilterPerson = { id: string; name: string; count: number };

/**
 * Finding one memory in eighteen years of them.
 *
 * Every choice here is a link or a URL change, never hidden state: what is on
 * screen is always describable by the address bar, so a search can be sent to
 * somebody, bookmarked, or left by pressing back.
 */
export function TimelineFilters({
  basePath,
  state,
  people,
  resultCount,
  className,
}: {
  basePath: string;
  state: FilterState;
  people: FilterPerson[];
  resultCount: number | null;
  className?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(state.q ?? "");
  const [open, setOpen] = useState(Boolean(state.person || state.mood || state.firsts || state.has));
  const firstRender = useRef(true);

  // Typing searches as you go, but only once you've stopped — a request per
  // keystroke would be slower and noisier than useful.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if ((state.q ?? "") === query.trim()) return;
      router.push(hrefFor(basePath, { ...state, q: query.trim() || null }));
    }, 350);
    return () => clearTimeout(timer);
  }, [query, router, basePath, state]);

  const active =
    Boolean(state.q) || Boolean(state.person) || Boolean(state.mood) || state.firsts || Boolean(state.has) || Boolean(state.year);

  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search this story…"
            aria-label="Search memories"
            className="h-11 w-full rounded-[var(--radius-button)] border border-line bg-surface pl-10 pr-3 text-[0.9375rem] placeholder:text-muted/80 focus:border-line-strong"
          />
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className={cn(
            "h-11 shrink-0 rounded-[var(--radius-button)] border px-4 text-sm press",
            open ? "border-ink bg-shade" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
          )}
        >
          Filters
        </button>
      </div>

      {open && (
        <div className="mt-4 flex flex-col gap-4 animate-fade">
          <Group label="Only">
            <Chip href={hrefFor(basePath, { ...state, firsts: !state.firsts })} active={state.firsts}>
              Firsts
            </Chip>
            <Chip
              href={hrefFor(basePath, { ...state, has: state.has === "IMAGE" ? null : "IMAGE" })}
              active={state.has === "IMAGE"}
            >
              With photos
            </Chip>
            <Chip
              href={hrefFor(basePath, { ...state, has: state.has === "VIDEO" ? null : "VIDEO" })}
              active={state.has === "VIDEO"}
            >
              With video
            </Chip>
            <Chip
              href={hrefFor(basePath, { ...state, has: state.has === "AUDIO" ? null : "AUDIO" })}
              active={state.has === "AUDIO"}
            >
              With a recording
            </Chip>
          </Group>

          <Group label="How it felt">
            {MOODS.map((mood) => (
              <Chip
                key={mood.value}
                href={hrefFor(basePath, { ...state, mood: state.mood === mood.value ? null : mood.value })}
                active={state.mood === mood.value}
              >
                <Sticker name={MOOD_STICKER[mood.value]} size={16} />
                {mood.label}
              </Chip>
            ))}
          </Group>

          {people.length > 0 && (
            <Group label="Who was there">
              {people.slice(0, 12).map((person) => (
                <Chip
                  key={person.id}
                  href={hrefFor(basePath, { ...state, person: state.person === person.id ? null : person.id })}
                  active={state.person === person.id}
                >
                  {person.name}
                  <span className="text-muted">{person.count}</span>
                </Chip>
              ))}
            </Group>
          )}
        </div>
      )}

      {active && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="caption">
            {resultCount === null
              ? ""
              : resultCount === 0
                ? "Nothing matches that yet."
                : `${resultCount} ${resultCount === 1 ? "memory" : "memories"}`}
          </p>
          <Link
            href={basePath}
            className="inline-flex items-center gap-1 text-sm text-muted underline underline-offset-4 hover:text-ink"
          >
            <X size={13} strokeWidth={2} aria-hidden="true" />
            Clear
          </Link>
        </div>
      )}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="marker mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm press",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

export function hrefFor(basePath: string, state: FilterState): string {
  const query = new URLSearchParams();
  if (state.q) query.set("q", state.q);
  if (state.person) query.set("person", state.person);
  if (state.mood) query.set("mood", state.mood);
  if (state.firsts) query.set("firsts", "1");
  if (state.has) query.set("has", state.has);
  if (state.year) query.set("year", String(state.year));
  if (state.year && state.month) query.set("month", String(state.month));
  const string = query.toString();
  return string ? `${basePath}?${string}` : basePath;
}
