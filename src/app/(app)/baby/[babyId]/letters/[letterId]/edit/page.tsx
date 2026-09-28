import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getLetter } from "@/lib/queries/letters";
import { toDateInputValue, todayAsPlainDate } from "@/lib/dates";
import { EditLetterForm } from "./form";

export const metadata: Metadata = { title: "Edit a letter" };

export default async function EditLetterPage({
  params,
}: {
  params: Promise<{ babyId: string; letterId: string }>;
}) {
  const user = await requireUser();
  const { babyId, letterId } = await params;

  const letter = await getLetter(letterId, user.id);
  if (!letter) notFound();

  // Only the author, ever. A letter is one person's voice; anyone else
  // editing the words under that name would be writing in their handwriting.
  if (letter.authorId !== user.id) notFound();

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
      <Link
        href={`/baby/${babyId}/letters/${letter.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
        Back to the letter
      </Link>

      <EditLetterForm
        letterId={letter.id}
        babyId={babyId}
        babyName={letter.baby.name}
        today={toDateInputValue(todayAsPlainDate())}
        defaultTitle={letter.title}
        defaultBody={letter.body ?? ""}
        defaultWrittenOn={toDateInputValue(letter.writtenOn)}
        defaultUnlockOn={letter.unlockOn ? toDateInputValue(letter.unlockOn) : ""}
      />
    </div>
  );
}
