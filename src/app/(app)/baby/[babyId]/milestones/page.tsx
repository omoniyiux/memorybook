import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { SUGGESTED_MILESTONES } from "@/lib/milestones";
import { ageAt, formatLongDate } from "@/lib/dates";
import { ButtonLink } from "@/components/ui/button";
import { Sticker } from "@/components/ui/sticker";
import { milestoneSticker } from "@/lib/stickers";

export const metadata: Metadata = { title: "Milestones" };

type Row = {
  key: string | null;
  title: string;
  achievedOn: Date | null;
  memoryId: string | null;
};

export default async function MilestonesPage({ params }: { params: Promise<{ babyId: string }> }) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { baby, role } = context;
  const contributor = can(role, "contribute");

  const recorded = await db.milestone.findMany({
    where: { babyId: baby.id },
    orderBy: [{ achievedOn: "asc" }, { createdAt: "asc" }],
    select: { key: true, title: true, achievedOn: true, memoryId: true },
  });

  const recordedByKey = new Map(recorded.filter((entry) => entry.key).map((entry) => [entry.key!, entry]));
  const custom = recorded.filter((entry) => !entry.key);

  // Everything that has happened, oldest first, then the firsts still to come.
  const happened: Row[] = recorded.filter((entry) => entry.achievedOn);
  const waiting: Row[] = [
    ...SUGGESTED_MILESTONES.filter((suggestion) => !recordedByKey.has(suggestion.key)).map((suggestion) => ({
      key: suggestion.key,
      title: suggestion.title,
      achievedOn: null,
      memoryId: null,
    })),
    ...custom.filter((entry) => !entry.achievedOn),
  ];

  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
      <header className="flex flex-col items-center text-center">
        {happened.length === 0 && <Sticker name="first-steps" size={80} className="mb-6" />}
        <h1 className="display-lg">{baby.name}&rsquo;s firsts</h1>
        <p className="mt-3 text-[0.9375rem] text-muted">
          {happened.length === 0
            ? "The firsts are waiting to happen."
            : `${happened.length} so far, and plenty still ahead.`}
        </p>
      </header>

      {happened.length > 0 && (
        <ul className="mt-14 flex flex-col">
          {happened.map((milestone, index) => {
            const age = milestone.achievedOn ? ageAt(baby.birthDate, milestone.achievedOn) : null;

            const content = (
              <>
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-honey-soft transition-transform duration-300 ease-[var(--ease-pop)] group-hover/first:scale-110 group-hover/first:rotate-6">
                  <Sticker name={milestoneSticker(milestone.key)} size={36} />
                </span>
                <span className="min-w-0 self-center">
                  <span className="block text-[1.0625rem]">{milestone.title}</span>
                  {milestone.achievedOn && age && (
                    <span className="caption mt-1 block">
                      {formatLongDate(milestone.achievedOn)} · {age.label}
                    </span>
                  )}
                </span>
              </>
            );

            return (
              <li
                key={`${milestone.key ?? milestone.title}`}
                className="border-b border-line last:border-b-0 stagger-in"
                style={{ "--i": index } as React.CSSProperties}
              >
                {milestone.memoryId ? (
                  <Link
                    href={`/memory/${milestone.memoryId}`}
                    className="group/first flex gap-4 py-5 transition-opacity duration-200 hover:opacity-80"
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="group/first flex gap-4 py-5">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {waiting.length > 0 && (
        <section className="mt-16">
          <h2 className="marker">Still to come</h2>
          <ul className="mt-6 flex flex-col">
            {waiting.map((milestone) => (
              <li
                key={milestone.key ?? milestone.title}
                className="group/soon border-b border-line last:border-b-0"
              >
                <div className="flex items-center gap-4 py-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong transition-colors duration-300 group-hover/soon:border-line-strong">
                    <Sticker
                      name={milestoneSticker(milestone.key)}
                      size={32}
                      className="opacity-30 saturate-0 transition-all duration-500 ease-[var(--ease-gentle)] group-hover/soon:opacity-100 group-hover/soon:saturate-100"
                    />
                  </span>
                  <span className="flex-1 text-[1.0625rem] text-muted">{milestone.title}</span>
                  {contributor && milestone.key && (
                    <Link
                      href={`/baby/${baby.id}/new?kind=MILESTONE&milestone=${milestone.key}`}
                      className="shrink-0 text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink"
                    >
                      It happened
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {contributor && (
        <div className="mt-14 text-center">
          <ButtonLink href={`/baby/${baby.id}/new?kind=MILESTONE`} variant="secondary">
            Add a first of your own
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
