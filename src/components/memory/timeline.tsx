"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MemoryCardData } from "@/lib/queries/memories";
import { MemoryCard } from "@/components/memory/memory-card";
import { Reveal } from "@/components/motion/reveal";
import { groupByMonth } from "./timeline-groups";
import { Button } from "@/components/ui/button";

type Cursor = { occurredOn: string; id: string } | null;

type RawMemory = Omit<MemoryCardData, "occurredOn"> & { occurredOn: string };

/**
 * The timeline pages in as it's read. The first page is rendered on the
 * server so the story is there immediately; the rest arrive when the reader
 * nears the bottom, which keeps a long archive from ever loading itself all
 * at once. There is a button as well as the observer, because "load more"
 * that only works on scroll is unusable from a keyboard.
 */
export function Timeline({
  babyId,
  babyName,
  birthDate,
  initialMemories,
  initialCursor,
  query = "",
}: {
  babyId: string;
  babyName: string;
  birthDate: string;
  initialMemories: MemoryCardData[];
  initialCursor: Cursor;
  /** The filters this list was built with, so page two matches page one. */
  query?: string;
}) {
  const [memories, setMemories] = useState(initialMemories);
  const [cursor, setCursor] = useState<Cursor>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const birth = new Date(birthDate);

  const loadMore = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    setFailed(false);

    try {
      const search = new URLSearchParams(query);
      search.set("before", cursor.occurredOn);
      search.set("id", cursor.id);
      const response = await fetch(`/api/babies/${babyId}/timeline?${search}`);
      if (!response.ok) throw new Error("Failed");

      const page = (await response.json()) as { memories: RawMemory[]; nextCursor: Cursor };
      setMemories((current) => [
        ...current,
        ...page.memories.map((memory) => ({ ...memory, occurredOn: new Date(memory.occurredOn) })),
      ]);
      setCursor(page.nextCursor);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [babyId, cursor, loading, query]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !cursor) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "600px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, loadMore]);

  // Worked out before rendering rather than by mutating a counter inside the
  // map: which groups open a new year, and which memory is first on screen.
  const groups = groupByMonth(memories).map((group, index, all) => ({
    ...group,
    showYear: index === 0 || group.year !== all[index - 1]!.year,
    isFirstGroup: index === 0,
  }));

  return (
    <div>
      {groups.map((group) => {
        return (
          <section key={group.key} aria-label={`${group.monthLabel} ${group.year}`}>
            {group.showYear && (
              <Reveal>
                <h2 className="display-md mb-2 mt-16 first:mt-0 text-center">{group.year}</h2>
              </Reveal>
            )}
            <Reveal>
              <h3 className="marker mb-10 mt-8 text-center first:mt-0">{group.monthLabel}</h3>
            </Reveal>

            <div className="flex flex-col">
              {group.memories.map((memory, index) => (
                <Reveal
                  key={memory.id}
                  className="border-b border-line pb-12 last:border-b-0 [&:not(:first-child)]:pt-12"
                >
                  <MemoryCard
                    memory={memory}
                    birthDate={birth}
                    babyName={babyName}
                    priority={index === 0 && group.isFirstGroup}
                  />
                </Reveal>
              ))}
            </div>
          </section>
        );
      })}

      <div ref={sentinelRef} className="pt-12 text-center">
        {cursor ? (
          <Button type="button" variant="secondary" onClick={() => void loadMore()} disabled={loading}>
            {loading ? "Going further back…" : failed ? "That didn't load. Try again" : "Keep going back"}
          </Button>
        ) : query ? (
          <p className="marker">That&rsquo;s everything matching</p>
        ) : (
          <p className="marker">The beginning</p>
        )}
      </div>
    </div>
  );
}
