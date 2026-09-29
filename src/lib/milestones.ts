/**
 * The firsts a parent is most likely to be waiting for.
 *
 * These live in code rather than as empty rows in the database: a milestone
 * becomes a record the moment it actually happens. The list is a prompt, not
 * a checklist to be completed — nothing in the UI treats a blank one as a
 * task overdue, and families can add their own.
 */
export type SuggestedMilestone = { key: string; title: string };

export const SUGGESTED_MILESTONES: SuggestedMilestone[] = [
  { key: "first-smile", title: "First smile" },
  { key: "first-laugh", title: "First laugh" },
  { key: "first-bath", title: "First bath" },
  { key: "naming-ceremony", title: "Naming ceremony" },
  { key: "first-night-home", title: "First night at home" },
  { key: "first-tooth", title: "First tooth" },
  { key: "first-word", title: "First word" },
  { key: "first-crawl", title: "First crawl" },
  { key: "first-steps", title: "First steps" },
  { key: "first-haircut", title: "First haircut" },
  { key: "first-birthday", title: "First birthday" },
  { key: "first-christmas", title: "First Christmas" },
  { key: "first-day-of-school", title: "First day of school" },
];

export function suggestedTitle(key: string): string | null {
  return SUGGESTED_MILESTONES.find((milestone) => milestone.key === key)?.title ?? null;
}
