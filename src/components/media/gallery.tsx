"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import { Photo } from "@/components/media/photo";
import { MediaViewer, type ViewerItem } from "@/components/media/media-viewer";
import { mediaUrl } from "@/lib/media/urls";
import { formatMonthYear } from "@/lib/dates";
import { formatDuration } from "@/lib/utils/duration";
import type { GalleryFilter, GalleryItem } from "@/lib/queries/memories";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

type Cursor = { occurredOn: string; id: string } | null;
type RawItem = Omit<GalleryItem, "occurredOn"> & { occurredOn: string | null };

const FILTERS: { value: GalleryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "photos", label: "Photos" },
  { value: "videos", label: "Videos" },
];

/**
 * A wall of pictures, grouped by the month they happened in. The columns are
 * a CSS grid rather than a masonry library: every thumbnail is square, which
 * keeps the rhythm steady while scrolling past hundreds of them. Full
 * proportions are honoured where they matter — on a memory's own page, and
 * in the viewer.
 */
export function Gallery({
  babyId,
  babyName,
  filter,
  initialItems,
  initialCursor,
}: {
  babyId: string;
  babyName: string;
  filter: GalleryFilter;
  initialItems: GalleryItem[];
  initialCursor: Cursor;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState<Cursor>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      const query = new URLSearchParams({ filter, before: cursor.occurredOn, id: cursor.id });
      const response = await fetch(`/api/babies/${babyId}/gallery?${query}`);
      if (!response.ok) throw new Error("Failed");

      const page = (await response.json()) as { items: RawItem[]; nextCursor: Cursor };
      setItems((current) => [
        ...current,
        ...page.items.map((item) => ({ ...item, occurredOn: item.occurredOn ? new Date(item.occurredOn) : null })),
      ]);
      setCursor(page.nextCursor);
    } catch {
      // Said out loud rather than swallowed: a wall of photographs that
      // silently stops loading looks like the end of the archive.
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [babyId, cursor, filter, loading]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !cursor) return;

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void loadMore();
    }, { rootMargin: "800px" });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, loadMore]);

  const viewerItems: ViewerItem[] = items.map((item) => ({
    id: item.id,
    kind: item.kind,
    width: item.width,
    height: item.height,
    placeholder: item.placeholder,
    durationMs: item.durationMs,
  }));

  const groups = withOffsets(groupByMonth(items));

  return (
    <div>
      <nav aria-label="Filter the gallery" className="flex gap-1.5">
        {FILTERS.map((option) => (
          <Link
            key={option.value}
            href={option.value === "all" ? `/baby/${babyId}/gallery` : `/baby/${babyId}/gallery?filter=${option.value}`}
            aria-current={filter === option.value ? "true" : undefined}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm press",
              filter === option.value
                ? "bg-ink text-paper"
                : "border border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
            )}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="py-20 text-center text-[0.9375rem] text-muted">
          No {filter === "videos" ? "videos" : "photos"} yet.
        </p>
      ) : (
        groups.map((group) => {
          const startIndex = group.offset;

          return (
            <section key={group.key} className="mt-12">
              <h2 className="marker mb-4">{group.label}</h2>
              <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
                {group.items.map((item, index) => (
                  <li key={item.id} className="stagger-in" style={{ "--i": index % 12 } as React.CSSProperties}>
                    <button
                      type="button"
                      onClick={() => setOpenIndex(startIndex + index)}
                      className="group relative block w-full cursor-zoom-in overflow-hidden rounded-[var(--radius-sm)] press"
                      aria-label={`View ${item.kind === "VIDEO" ? "video" : "photo"}`}
                    >
                      <Photo
                        src={mediaUrl(item.id, "thumb")}
                        alt=""
                        placeholder={item.placeholder}
                        aspect={1}
                        sizes="(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 200px"
                        imgClassName="transition-transform duration-[600ms] ease-[var(--ease-gentle)] group-hover:scale-[1.06]"
                      />
                      {item.kind === "VIDEO" && (
                        <>
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink/55 text-paper">
                              <Play size={13} strokeWidth={2} fill="currentColor" aria-hidden="true" />
                            </span>
                          </span>
                          {formatDuration(item.durationMs) && (
                            <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-full bg-ink/60 px-1.5 py-0.5 text-[0.625rem] font-medium text-paper">
                              {formatDuration(item.durationMs)}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <div ref={sentinelRef} className="pt-10 text-center">
        {cursor && (
          <Button type="button" variant="secondary" onClick={() => void loadMore()} disabled={loading}>
            {loading ? "Loading…" : failed ? "That didn't load. Try again" : "Show more"}
          </Button>
        )}
        {failed && (
          <p role="status" className="caption mt-3">
            Nothing is lost. The rest of the gallery is still there.
          </p>
        )}
      </div>

      {openIndex !== null && (
        <MediaViewer
          items={viewerItems}
          index={openIndex}
          caption={items[openIndex]?.memory ? captionFor(items[openIndex]!, babyName) : babyName}
          onClose={() => setOpenIndex(null)}
          onIndexChange={setOpenIndex}
        />
      )}
    </div>
  );
}

function captionFor(item: GalleryItem, babyName: string): string {
  const memory = item.memory;
  if (!memory) return babyName;
  if (memory.title) return memory.title;
  const body = memory.body?.trim();
  if (!body) return babyName;
  return body.length > 110 ? `${body.slice(0, 110).trimEnd()}…` : body;
}

/**
 * Each group carries where it starts in the flat list, so the viewer can be
 * opened at the right index without counting through the groups at render
 * time.
 */
function withOffsets<T extends { items: unknown[] }>(groups: T[]): (T & { offset: number })[] {
  let offset = 0;
  return groups.map((group) => {
    const withOffset = { ...group, offset };
    offset += group.items.length;
    return withOffset;
  });
}

function groupByMonth(items: GalleryItem[]) {
  const groups: { key: string; label: string; items: GalleryItem[] }[] = [];

  for (const item of items) {
    const key = item.occurredOn
      ? `${item.occurredOn.getUTCFullYear()}-${item.occurredOn.getUTCMonth()}`
      : "undated";
    const last = groups[groups.length - 1];

    if (last && last.key === key) {
      last.items.push(item);
      continue;
    }

    groups.push({
      key,
      label: item.occurredOn ? formatMonthYear(item.occurredOn) : "Undated",
      items: [item],
    });
  }

  return groups;
}
