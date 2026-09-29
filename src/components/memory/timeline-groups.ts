import { formatMonthName, toPlainDate } from "@/lib/dates";
import type { MemoryCardData } from "@/lib/queries/memories";

export type TimelineGroup = {
  key: string;
  year: number;
  month: number;
  monthLabel: string;
  memories: MemoryCardData[];
};

/**
 * Splits a run of memories into the months they happened in.
 *
 * Grouping happens over a page at a time, so the caller has to stitch the
 * last group of one page to the first of the next — which is why the year
 * and month travel with the group rather than being derived again later.
 */
export function groupByMonth(memories: MemoryCardData[]): TimelineGroup[] {
  const groups: TimelineGroup[] = [];

  for (const memory of memories) {
    const { year, month } = toPlainDate(memory.occurredOn);
    const key = `${year}-${month}`;
    const last = groups[groups.length - 1];

    if (last && last.key === key) {
      last.memories.push(memory);
      continue;
    }

    groups.push({ key, year, month, monthLabel: formatMonthName(month), memories: [memory] });
  }

  return groups;
}
