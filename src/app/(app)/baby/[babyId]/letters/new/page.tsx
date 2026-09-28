import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requireBaby } from "@/lib/permissions";
import { LetterForm } from "./form";
import { toDateInputValue, todayAsPlainDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Write a letter" };

export default async function NewLetterPage({ params }: { params: Promise<{ babyId: string }> }) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "contribute");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) {
      return (
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <p className="display-sm">You have view-only access</p>
          <p className="mt-3 text-[0.9375rem] text-muted">Ask the archive&rsquo;s owner to make you a contributor.</p>
        </div>
      );
    }
    throw error;
  }

  // Offered as the obvious "seal it until" date.
  const eighteenth = new Date(context.baby.birthDate);
  eighteenth.setUTCFullYear(eighteenth.getUTCFullYear() + 18);

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 sm:py-14">
      <LetterForm
        babyId={context.baby.id}
        babyName={context.baby.name}
        today={toDateInputValue(todayAsPlainDate())}
        eighteenthBirthday={toDateInputValue(eighteenth)}
      />
    </div>
  );
}
