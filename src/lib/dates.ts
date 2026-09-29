/**
 * Calendar dates, not instants.
 *
 * A birthday and the day a memory happened are calendar facts: the 21st of
 * September is the 21st of September whether you read it in Lagos or Toronto.
 * Postgres stores both as `date`, and Prisma hands them back as a Date pinned
 * to UTC midnight. Every helper here therefore reads UTC components only —
 * using local-time date maths would silently shift a birthday by a day for
 * anyone west of Greenwich.
 */

export type PlainDate = { year: number; month: number; day: number };

const MS_PER_DAY = 86_400_000;

export function toPlainDate(value: Date): PlainDate {
  return { year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() };
}

export function fromPlainDate({ year, month, day }: PlainDate): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

/** Parses the `YYYY-MM-DD` value produced by `<input type="date">`. */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  // Rejects things like 2026-02-31, which Date would roll forward.
  if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) {
    return null;
  }
  return date;
}

/** Formats a date back into the `YYYY-MM-DD` an input element expects. */
export function toDateInputValue(value: Date): string {
  const { year, month, day } = toPlainDate(value);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Today, as a calendar date in the viewer's own timezone. */
export function todayAsPlainDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((b - a) / MS_PER_DAY);
}

/**
 * Whole months elapsed — the way a parent counts them. A baby born on the
 * 31st of January is one month old on the 28th of February, because there is
 * no 31st to wait for.
 */
export function monthsBetween(from: Date, to: Date): number {
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + (to.getUTCMonth() - from.getUTCMonth());
  const anniversary = clampDayOfMonth(to.getUTCFullYear(), to.getUTCMonth(), from.getUTCDate());
  if (to.getUTCDate() < anniversary) months -= 1;
  return months;
}

function clampDayOfMonth(year: number, monthIndex: number, day: number): number {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return Math.min(day, lastDay);
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function formatLongDate(value: Date): string {
  const { year, month, day } = toPlainDate(value);
  return `${MONTH_NAMES[month - 1]} ${day}, ${year}`;
}

export function formatMonthYear(value: Date): string {
  const { year, month } = toPlainDate(value);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatMonthName(monthNumber: number): string {
  return MONTH_NAMES[monthNumber - 1];
}

// ─── Age ───────────────────────────────────────────────────────────────────

export type AgeBucket = "unborn" | "day" | "week" | "month" | "year";

export type Age = {
  days: number;
  weeks: number;
  months: number;
  years: number;
  bucket: AgeBucket;
  /** Sentence-ready: "3 months old". */
  label: string;
  /** Timeline marker: "MONTH 3". */
  marker: string;
};

/**
 * Works out how old the child was on a given day, and picks the unit a person
 * would actually use. Nobody says "a 217 day old baby" — they say "7 months".
 *
 *   birth day .. day 13   → Day 1 … Day 14
 *   day 14 .. ~2 months   → 2 weeks old … 8 weeks old
 *   2 months .. 2 years   → 2 months old … 23 months old
 *   2 years and beyond    → 2 years old …
 */
export function ageAt(birthDate: Date, on: Date): Age {
  const days = daysBetween(birthDate, on);

  if (days < 0) {
    return { days, weeks: 0, months: 0, years: 0, bucket: "unborn", label: "Before you arrived", marker: "BEFORE" };
  }

  const weeks = Math.floor(days / 7);
  const months = monthsBetween(birthDate, on);
  const years = Math.floor(months / 12);

  if (days < 14) {
    const dayNumber = days + 1; // the day they were born is Day 1
    return { days, weeks, months, years, bucket: "day", label: `Day ${dayNumber}`, marker: `DAY ${dayNumber}` };
  }

  if (months < 2) {
    return { days, weeks, months, years, bucket: "week", label: `${weeks} weeks old`, marker: `WEEK ${weeks}` };
  }

  if (months < 24) {
    return {
      days,
      weeks,
      months,
      years,
      bucket: "month",
      label: months === 1 ? "1 month old" : `${months} months old`,
      marker: `MONTH ${months}`,
    };
  }

  return {
    days,
    weeks,
    months,
    years,
    bucket: "year",
    label: years === 1 ? "1 year old" : `${years} years old`,
    marker: `YEAR ${years}`,
  };
}

/** How old the child is right now. */
export function currentAge(birthDate: Date): Age {
  return ageAt(birthDate, todayAsPlainDate());
}

/**
 * How long until a sealed letter opens, in the unit a person would use.
 *
 * "It opens on 1 January 2044" is a fact; "in 17 years" is what it means.
 * A letter written for an eighteenth birthday should say so in a way that
 * lands, and on the morning it finally arrives it should say that too.
 */
export function timeUntil(target: Date, from: Date = todayAsPlainDate()): string {
  const days = daysBetween(from, target);

  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  if (days < 14) return `in ${days} days`;

  const months = monthsBetween(from, target);
  if (months < 2) return `in ${Math.round(days / 7)} weeks`;
  if (months < 24) return `in ${months} months`;

  const years = Math.floor(months / 12);
  const remainder = months % 12;
  if (remainder === 0) return `in ${years} years`;
  return `in ${years} years and ${remainder} ${remainder === 1 ? "month" : "months"}`;
}
