import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { listLetters } from "@/lib/queries/letters";
import { ageAt, formatLongDate, timeUntil } from "@/lib/dates";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Letters" };

export default async function LettersPage({ params }: { params: Promise<{ babyId: string }> }) {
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
  const letters = await listLetters(baby.id, user.id);

  if (letters.length === 0) {
    return (
      <EmptyState
        sticker="heart"
        title="Nothing written yet."
        description={`Some things are easier to write down than to say. When ${baby.name} is old enough, this is where they'll find them.`}
        action={
          contributor ? (
            <ButtonLink href={`/baby/${baby.id}/letters/new`} size="lg">
              Write the first letter
            </ButtonLink>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16">
      <header className="text-center">
        <h1 className="display-lg">Letters to you</h1>
        <p className="mt-3 text-[0.9375rem] text-muted">For {baby.name}, whenever they&rsquo;re ready.</p>
      </header>

      <ul className="mt-14 flex flex-col">
        {letters.map((letter) => {
          const age = ageAt(baby.birthDate, letter.writtenOn);

          return (
            <li key={letter.id} className="border-b border-line last:border-b-0">
              <Link href={`/baby/${baby.id}/letters/${letter.id}`} className="block py-7 transition-opacity hover:opacity-70">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="marker">{formatLongDate(letter.writtenOn)}</span>
                  <span className="caption shrink-0">{age.label}</span>
                </div>

                <h2 className="display-sm mt-3 flex items-center gap-2.5">
                  {letter.locked && <Lock size={16} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-muted" />}
                  {letter.title}
                </h2>

                {letter.locked ? (
                  <p className="mt-2 text-[0.9375rem] text-muted">
                    Sealed until {letter.unlockOn ? formatLongDate(letter.unlockOn) : "later"}.
                    {letter.unlockOn && ` Opens ${timeUntil(letter.unlockOn)}.`}
                  </p>
                ) : (
                  letter.preview && <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{letter.preview}</p>
                )}

                <p className="caption mt-3">From {letter.authorName}</p>
              </Link>
            </li>
          );
        })}
      </ul>

      {contributor && (
        <div className="mt-14 text-center">
          <ButtonLink href={`/baby/${baby.id}/letters/new`} variant="secondary">
            Write a letter
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
