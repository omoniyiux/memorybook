import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { getBabyStats, getFeaturedMemory, getOnThisDay, getRecentMemories } from "@/lib/queries/memories";
import { getUnfinishedDrafts } from "@/lib/queries/drafts";
import { currentAge, formatLongDate, formatMonthYear, todayAsPlainDate } from "@/lib/dates";
import { Avatar } from "@/components/media/avatar";
import { MemoryCard } from "@/components/memory/memory-card";
import { MediaCollage } from "@/components/media/media-collage";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { babyAvatarUrl } from "@/lib/media/urls";
import { QuickAdd } from "@/components/memory/quick-add";
import { cn } from "@/lib/utils/cn";
import { Counter } from "@/components/motion/counter";
import { Reveal } from "@/components/motion/reveal";
import { Sticker } from "@/components/ui/sticker";
import { UnfinishedMemory } from "@/components/memory/unfinished-memory";

export async function generateMetadata({ params }: { params: Promise<{ babyId: string }> }): Promise<Metadata> {
  const user = await requireUser();
  const { babyId } = await params;
  try {
    const { baby } = await requireBaby(user, babyId, "view");
    return { title: baby.name };
  } catch {
    return { title: "Memorybook" };
  }
}

export default async function BabyHomePage({ params }: { params: Promise<{ babyId: string }> }) {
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

  const today = todayAsPlainDate();

  const [stats, featured, recent, onThisDay, drafts] = await Promise.all([
    getBabyStats(baby.id),
    getFeaturedMemory(baby.id),
    getRecentMemories(baby.id, 7),
    getOnThisDay(baby.id, today),
    contributor ? getUnfinishedDrafts(baby.id, user.id) : Promise.resolve([]),
  ]);

  const age = currentAge(baby.birthDate);
  const hasAnything = stats.memories > 0;

  return (
    <div className="mx-auto max-w-4xl px-6">
      {/* Who this is ------------------------------------------------------ */}
      <header className="flex flex-col items-center pb-12 pt-12 text-center sm:pt-16">
        <div className="animate-pop">
          <Avatar
            name={baby.name}
            src={baby.avatarKey ? babyAvatarUrl(baby.id) : null}
            size={112}
            className="shadow-[var(--shadow-card)]"
          />
        </div>
        <h1 className="display-lg mt-6 stagger-in" style={{ "--i": 1 } as React.CSSProperties}>
          {baby.name}
        </h1>
        <p className="mt-3 text-[0.9375rem] text-muted stagger-in" style={{ "--i": 2 } as React.CSSProperties}>
          Born {formatLongDate(baby.birthDate)}
        </p>
        <p className="mt-1 text-[0.9375rem] stagger-in" style={{ "--i": 3 } as React.CSSProperties}>
          {age.label}
        </p>
        {baby.bio && (
          <p
            className="mt-5 max-w-md text-balance text-[0.9375rem] leading-relaxed text-muted stagger-in"
            style={{ "--i": 4 } as React.CSSProperties}
          >
            {baby.bio}
          </p>
        )}
      </header>

      {drafts.length > 0 && (
        <UnfinishedMemory
          babyId={baby.id}
          draft={{
            id: drafts[0]!.id,
            body: drafts[0]!.body,
            title: drafts[0]!.title,
            mediaCount: drafts[0]!.mediaCount,
            updatedAt: drafts[0]!.updatedAt.toISOString(),
          }}
          className="mb-10"
        />
      )}

      {!hasAnything ? (
        <EmptyState
          sticker="star"
          title="Your story hasn't started yet."
          description={`The first memory is often the hardest to choose. It doesn't have to be a big one. ${baby.name} asleep on someone's chest will do.`}
          action={
            contributor ? (
              <ButtonLink href={`/baby/${baby.id}/new`} size="lg">
                Add your first memory
              </ButtonLink>
            ) : (
              <p className="caption">Nothing here yet.</p>
            )
          }
        />
      ) : (
        <>
          {/* What's been kept ---------------------------------------------- */}
          <Reveal as="section" aria-labelledby="story-so-far" className="border-y border-line py-10">
            <h2 id="story-so-far" className="marker text-center">
              Your story so far
            </h2>
            <dl
              className={cn(
                "mt-6 grid grid-cols-2 gap-y-8",
                stats.recordings > 0 ? "sm:grid-cols-5" : "sm:grid-cols-4",
              )}
            >
              <Stat value={stats.memories} label={stats.memories === 1 ? "memory" : "memories"} />
              <Stat value={stats.photos} label={stats.photos === 1 ? "photo" : "photos"} />
              <Stat value={stats.videos} label={stats.videos === 1 ? "video" : "videos"} />
              {stats.recordings > 0 && (
                <Stat value={stats.recordings} label={stats.recordings === 1 ? "recording" : "recordings"} />
              )}
              <Stat value={stats.milestones} label={stats.milestones === 1 ? "first" : "firsts"} />
            </dl>
          </Reveal>

          {/* The latest chapter -------------------------------------------- */}
          {featured && (
            <Reveal as="section" aria-labelledby="latest" className="py-14">
              <h2 id="latest" className="marker text-center">
                {formatMonthYear(featured.occurredOn)}
              </h2>

              <Link href={`/memory/${featured.id}`} className="group mt-6 block">
                <MediaCollage
                  media={featured.media}
                  total={featured.mediaCount}
                  alt={`${baby.name}`}
                  priority
                  className="transition-all duration-500 ease-[var(--ease-gentle)] group-hover:brightness-[1.03] group-hover:scale-[1.005]"
                />
                {featured.body && (
                  <p className="display-sm mx-auto mt-6 max-w-xl text-balance text-center">
                    {firstSentence(featured.body)}
                  </p>
                )}
                <p className="mt-4 text-center text-sm text-muted underline underline-offset-4">View memory</p>
              </Link>
            </Reveal>
          )}
        </>
      )}

      {/* On this day ------------------------------------------------------ */}
      {onThisDay.length > 0 && (
        <Reveal as="section" aria-labelledby="on-this-day" className="border-t border-line py-14">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="on-this-day" className="marker">
              On this day
            </h2>
            <p className="caption">
              {onThisDay.length === 1 ? "A year you'd forgotten" : `${onThisDay.length} earlier years`}
            </p>
          </div>

          <div className="mt-8 grid gap-10 sm:grid-cols-2">
            {onThisDay.slice(0, 4).map((memory, index) => (
              <Reveal key={memory.id} delay={index * 70}>
                <MemoryCard memory={memory} birthDate={baby.birthDate} babyName={baby.name} />
              </Reveal>
            ))}
          </div>
        </Reveal>
      )}

      {/* Quick add ------------------------------------------------------- */}
      {contributor && (
        <Reveal as="section" aria-labelledby="quick-add" className="border-t border-line py-10">
          <h2 id="quick-add" className="marker text-center">
            Quick add
          </h2>
          <QuickAdd babyId={baby.id} className="mt-6" />
        </Reveal>
      )}

      {/* The rest of the archive ------------------------------------------ */}
      <Reveal as="section" aria-labelledby="sections" className="border-t border-line py-12">
        <h2 id="sections" className="marker text-center">
          Everything else
        </h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-3">
          <SectionCard
            href={`/baby/${baby.id}/milestones`}
            sticker="star"
            label="Milestones"
            detail={stats.milestones > 0 ? `${stats.milestones} kept so far` : "The firsts are waiting"}
          />
          <SectionCard
            href={`/baby/${baby.id}/letters`}
            sticker="letter"
            label="Letters"
            detail={stats.letters > 0 ? `${stats.letters} written` : "Write one for later"}
          />
          <SectionCard
            href={`/baby/${baby.id}/people`}
            sticker="heart"
            label="People"
            detail="Everyone in the story"
          />
        </ul>
      </Reveal>

      {/* Recently --------------------------------------------------------- */}
      {recent.length > 1 && (
        <Reveal as="section" aria-labelledby="recent" className="border-t border-line py-14">
          <div className="flex items-baseline justify-between">
            <h2 id="recent" className="marker">
              Recently
            </h2>
            <Link href={`/baby/${baby.id}/timeline`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              The whole timeline
            </Link>
          </div>

          <div className="mt-8 grid gap-10 sm:grid-cols-2">
            {recent.map((memory, index) => (
              <Reveal key={memory.id} delay={index * 70}>
                <MemoryCard memory={memory} birthDate={baby.birthDate} babyName={baby.name} />
              </Reveal>
            ))}
          </div>
        </Reveal>
      )}
    </div>
  );
}

function SectionCard({
  href,
  sticker,
  label,
  detail,
}: {
  href: string;
  sticker: "star" | "letter" | "heart";
  label: string;
  detail: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex h-full items-center gap-3.5 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-4 press hover:border-line-strong"
      >
        <Sticker name={sticker} size={34} className="shrink-0" />
        <span className="min-w-0">
          <span className="block text-[0.9375rem]">{label}</span>
          <span className="caption mt-0.5 block truncate">{detail}</span>
        </span>
      </Link>
    </li>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="text-center">
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="display-md block">
          <Counter value={value} />
        </span>
        <span className="caption mt-1 block">{label}</span>
      </dd>
    </div>
  );
}

/** The home screen leads with a line, not a wall of text. */
function firstSentence(body: string): string {
  const trimmed = body.trim();
  const match = /^[^.!?]{1,160}[.!?]/.exec(trimmed);
  if (match) return match[0];
  return trimmed.length > 140 ? `${trimmed.slice(0, 140).trimEnd()}…` : trimmed;
}
