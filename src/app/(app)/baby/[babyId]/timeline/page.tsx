import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import {
  countMemories,
  getPeopleForFilter,
  getYearCounts,
  hasFilters,
  searchMemories,
} from "@/lib/queries/memories";
import { parseFilters, filtersToQuery, type FilterParams } from "@/lib/filters";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Timeline } from "@/components/memory/timeline";
import { TimelineFilters } from "@/components/memory/timeline-filters";
import { YearRail } from "@/components/memory/year-rail";
import { UndoRemoval } from "@/components/memory/undo-removal";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Timeline" };

export default async function TimelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ babyId: string }>;
  searchParams: Promise<FilterParams & { undo?: string }>;
}) {
  const user = await requireUser();
  const { babyId } = await params;
  const query = await searchParams;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { baby, role } = context;
  const basePath = `/baby/${baby.id}/timeline`;
  const filters = parseFilters(query);
  const filtered = hasFilters(filters);

  const [first, years, people, total, justRemoved] = await Promise.all([
    searchMemories(baby.id, filters, null),
    getYearCounts(baby.id),
    getPeopleForFilter(baby.id),
    filtered ? countMemories(baby.id, filters) : Promise.resolve(null),
    query.undo
      ? db.memory.findFirst({
          where: { id: query.undo, babyId: baby.id, deletedAt: { not: null } },
          select: { id: true, title: true },
        })
      : Promise.resolve(null),
  ]);

  // An archive with nothing in it at all is a different screen from a search
  // that found nothing — one is a beginning, the other is a dead end. Either
  // way the undo stays: removing your only memory must not remove the way
  // back to it.
  const nothingAtAll = first.memories.length === 0 && !filtered;

  if (nothingAtAll) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
        {justRemoved && <UndoRemoval memoryId={justRemoved.id} babyId={baby.id} className="mb-8" />}
        <EmptyState
          sticker="footprint"
          title="The timeline is waiting."
          description={`Everything you keep for ${baby.name} will line up here, from the day they arrived onwards.`}
          action={
            can(role, "contribute") ? (
              <ButtonLink href={`/baby/${baby.id}/new`} size="lg">
                Add your first memory
              </ButtonLink>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
      <header className="mb-10 text-center">
        <h1 className="display-lg">{baby.name}&rsquo;s story</h1>
        <p className="mt-3 text-[0.9375rem] text-muted">
          Newest first. Keep scrolling to go back to the beginning.
        </p>
      </header>

      {justRemoved && <UndoRemoval memoryId={justRemoved.id} babyId={baby.id} className="mb-8" />}

      <TimelineFilters
        basePath={basePath}
        state={{
          q: filters.query ?? null,
          person: filters.personId ?? null,
          mood: filters.mood ?? null,
          firsts: Boolean(filters.milestonesOnly),
          has: filters.has ?? null,
          year: filters.year ?? null,
          month: filters.month ?? null,
        }}
        people={people}
        resultCount={total}
        className="mb-6"
      />

      <YearRail
        basePath={basePath}
        years={years}
        currentYear={filters.year ?? null}
        currentMonth={filters.month ?? null}
        className="mb-12"
      />

      {first.memories.length === 0 ? (
        <EmptyState
          sticker="star"
          title="Nothing matches that."
          description="Try fewer words, or clear the filters to see the whole story again."
          action={
            <ButtonLink href={basePath} variant="secondary">
              Show everything
            </ButtonLink>
          }
          className="py-16"
        />
      ) : (
        <Timeline
          // A different set of filters is a different list, so it starts
          // fresh rather than appending to what was on screen before.
          key={filtersToQuery(filters)}
          babyId={baby.id}
          babyName={baby.name}
          birthDate={baby.birthDate.toISOString()}
          initialMemories={first.memories}
          initialCursor={first.nextCursor}
          query={filtersToQuery(filters)}
        />
      )}
    </div>
  );
}
