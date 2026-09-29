import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { YearCount } from "@/lib/queries/memories";
import { formatMonthName } from "@/lib/dates";

/**
 * A way back to 2019 that isn't scrolling.
 *
 * The rail is the one piece of chrome on the timeline that exists purely
 * because archives get long. It is a row of links, so it works from a
 * keyboard, survives a reload, and can be shared — and it shows how much is
 * in each year, which is its own quiet record of a life getting busier.
 */
export function YearRail({
  basePath,
  years,
  currentYear,
  currentMonth,
  className,
}: {
  basePath: string;
  years: YearCount[];
  currentYear: number | null;
  currentMonth: number | null;
  className?: string;
}) {
  if (years.length < 2) return null;

  return (
    <nav aria-label="Jump to a year" className={className}>
      <div className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 pb-1">
        <RailLink href={basePath} active={currentYear === null}>
          All
        </RailLink>

        {years.map((entry) => (
          <RailLink key={entry.year} href={`${basePath}?year=${entry.year}`} active={currentYear === entry.year}>
            {entry.year}
            <span className={cn("text-xs", currentYear === entry.year ? "text-paper/60" : "text-muted")}>
              {entry.count}
            </span>
          </RailLink>
        ))}
      </div>

      {currentYear && (
        <div className="no-scrollbar -mx-6 mt-2 flex gap-1.5 overflow-x-auto px-6 pb-1">
          {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
            <Link
              key={month}
              href={
                currentMonth === month
                  ? `${basePath}?year=${currentYear}`
                  : `${basePath}?year=${currentYear}&month=${month}`
              }
              aria-current={currentMonth === month ? "true" : undefined}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-1 text-xs press",
                currentMonth === month ? "bg-shade text-ink" : "text-muted hover:bg-shade/60 hover:text-ink",
              )}
            >
              {formatMonthName(month).slice(0, 3)}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}

function RailLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm press",
        active
          ? "border-ink bg-ink text-paper"
          : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}
