import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { getBabyStats } from "@/lib/queries/memories";
import { countRemoved } from "@/lib/queries/removed";
import { getUnfinishedDrafts } from "@/lib/queries/drafts";
import { Sticker } from "@/components/ui/sticker";
import { Avatar } from "@/components/media/avatar";
import { babyAvatarUrl } from "@/lib/media/urls";
import { currentAge } from "@/lib/dates";
import type { StickerName } from "@/lib/stickers";

export const metadata: Metadata = { title: "More" };

/**
 * Everything the top bar shows on a wide screen.
 *
 * Milestones, letters and people used to be reachable only from a desktop
 * navigation that is hidden below `md` — which meant half the product did not
 * exist on the device it was designed for. This page is the phone's way in.
 */
export default async function MorePage({ params }: { params: Promise<{ babyId: string }> }) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { baby } = context;
  const [stats, removed, drafts] = await Promise.all([
    getBabyStats(baby.id),
    countRemoved(baby.id),
    getUnfinishedDrafts(baby.id, user.id),
  ]);

  const age = currentAge(baby.birthDate);

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-10 md:hidden">
      <header className="flex items-center gap-4">
        <Avatar
          name={baby.name}
          src={baby.avatarKey ? babyAvatarUrl(baby.id) : null}
          size={56}
        />
        <div className="min-w-0">
          <h1 className="display-sm truncate">{baby.name}</h1>
          <p className="caption mt-0.5">{age.label}</p>
        </div>
      </header>

      <nav aria-label="Sections" className="mt-10">
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          <Row
            href={`/baby/${baby.id}/milestones`}
            sticker="star"
            label="Milestones"
            detail={stats.milestones > 0 ? `${stats.milestones} kept` : "The firsts are waiting"}
          />
          <Row
            href={`/baby/${baby.id}/letters`}
            sticker="letter"
            label="Letters"
            detail={stats.letters > 0 ? `${stats.letters} written` : "Write one for later"}
          />
          <Row
            href={`/baby/${baby.id}/people`}
            sticker="heart"
            label="People"
            detail="Everyone in the story"
          />
          {drafts.length > 0 && (
            <Row
              href={`/baby/${baby.id}/new`}
              sticker="pencil"
              label="Unfinished memory"
              detail={
                drafts[0]!.mediaCount > 0
                  ? `${drafts[0]!.mediaCount} file${drafts[0]!.mediaCount === 1 ? "" : "s"} waiting`
                  : "Picked up where you left off"
              }
            />
          )}
          <Row
            href={`/baby/${baby.id}/removed`}
            sticker="box"
            label="Recently removed"
            detail={removed > 0 ? `${removed} kept, nothing deleted` : "Nothing removed"}
          />
        </ul>
      </nav>

      <div className="mt-10">
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          <Row href={`/baby/${baby.id}/edit`} sticker="teddy" label={`About ${baby.name}`} detail="Name, birthday, photo" />
          <Row href="/settings" sticker="sun" label="Settings" detail="Your account and who can see this" />
        </ul>
      </div>
    </div>
  );
}

function Row({
  href,
  sticker,
  label,
  detail,
}: {
  href: string;
  sticker: StickerName;
  label: string;
  detail: string;
}) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-4 py-4 press">
        <Sticker name={sticker} size={34} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block text-[1.0625rem]">{label}</span>
          <span className="caption mt-0.5 block truncate">{detail}</span>
        </span>
        <ChevronRight size={17} strokeWidth={1.7} aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}
