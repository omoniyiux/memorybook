import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/queries/letters";
import { buttonClass } from "@/components/ui/button";
import { ageAt, formatLongDate, timeUntil } from "@/lib/dates";

export const metadata: Metadata = { title: "A letter" };

export default async function LetterPage({ params }: { params: Promise<{ letterId: string }> }) {
  const user = await requireUser();
  const { letterId } = await params;

  const letter = await getLetter(letterId, user.id);
  if (!letter) notFound();

  const age = ageAt(letter.baby.birthDate, letter.writtenOn);
  const isAuthor = letter.authorId === user.id;

  return (
    <article className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
      <Link
        href={`/baby/${letter.baby.id}/letters`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
        Letters
      </Link>

      {letter.locked ? (
        <div className="mt-24 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-shade">
            <Lock size={22} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h1 className="display-md mt-7 text-balance">{letter.title}</h1>
          <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-muted">
            {letter.authorName} wrote this for {letter.baby.name} on {formatLongDate(letter.writtenOn)}.
          </p>
          {letter.unlockOn && (
            <>
              <p className="display-sm mt-6">{timeUntil(letter.unlockOn)}</p>
              <p className="caption mt-1.5">It opens on {formatLongDate(letter.unlockOn)}</p>
            </>
          )}
        </div>
      ) : (
        <>
          <header className="mt-12 animate-rise">
            <p className="marker">{formatLongDate(letter.writtenOn)}</p>
            <h1 className="display-lg mt-4 text-balance">{letter.title}</h1>
          </header>

          <div className="prose-memory mt-10">{letter.body}</div>

          <footer className="mt-14 border-t border-line pt-8">
            <p className="text-[0.9375rem]">From {letter.authorName}</p>
            <p className="caption mt-1.5">
              {letter.baby.name} was {age.label}.
            </p>
            {letter.unlockOn && (
              <p className="caption mt-4">
                Sealed until {formatLongDate(letter.unlockOn)} for everyone else. That&rsquo;s {timeUntil(letter.unlockOn)}.
              </p>
            )}

            {isAuthor && (
              <div className="mt-8">
                <Link
                  href={`/baby/${letter.baby.id}/letters/${letter.id}/edit`}
                  className={buttonClass("secondary", "sm")}
                >
                  Edit this letter
                </Link>
              </div>
            )}
          </footer>
        </>
      )}
    </article>
  );
}
