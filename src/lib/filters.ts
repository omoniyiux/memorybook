import type { MediaKind, Mood } from "@/generated/prisma/enums";
import type { TimelineFilters } from "@/lib/queries/memories";

/**
 * Filters live in the URL, not in component state.
 *
 * A parent who finds the photo of the hospital by searching for "hospital"
 * can send that link to their partner, bookmark it, or hit back and land
 * where they were. This module is the one place that decides what the query
 * string means, so the page and the route handler that pages it can never
 * disagree about what is being asked for.
 */

const MOODS = ["HAPPY", "EMOTIONAL", "FUNNY", "DIFFICULT", "SPECIAL"] as const;
const KINDS = ["IMAGE", "VIDEO", "AUDIO"] as const;

export type FilterParams = {
  q?: string | string[];
  person?: string | string[];
  mood?: string | string[];
  firsts?: string | string[];
  has?: string | string[];
  year?: string | string[];
  month?: string | string[];
};

export function parseFilters(params: FilterParams | URLSearchParams): TimelineFilters {
  const read = (key: keyof FilterParams): string | null => {
    if (params instanceof URLSearchParams) return params.get(key) || null;
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    return first && first.length > 0 ? first : null;
  };

  const mood = read("mood");
  const has = read("has");
  const year = toNumber(read("year"), 1900, 2200);
  const month = toNumber(read("month"), 1, 12);

  return {
    query: read("q")?.slice(0, 120) ?? null,
    personId: read("person"),
    mood: mood && (MOODS as readonly string[]).includes(mood) ? (mood as Mood) : null,
    milestonesOnly: read("firsts") === "1",
    has: has && (KINDS as readonly string[]).includes(has) ? (has as MediaKind) : null,
    year,
    // A month on its own means nothing without a year to put it in.
    month: year ? month : null,
  };
}

/** Back to a query string, dropping everything that isn't set. */
export function filtersToQuery(filters: TimelineFilters): string {
  const query = new URLSearchParams();
  if (filters.query) query.set("q", filters.query);
  if (filters.personId) query.set("person", filters.personId);
  if (filters.mood) query.set("mood", filters.mood);
  if (filters.milestonesOnly) query.set("firsts", "1");
  if (filters.has) query.set("has", filters.has);
  if (filters.year) query.set("year", String(filters.year));
  if (filters.year && filters.month) query.set("month", String(filters.month));
  return query.toString();
}

function toNumber(value: string | null, min: number, max: number): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}
