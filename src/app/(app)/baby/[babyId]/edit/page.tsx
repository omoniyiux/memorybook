import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { ForbiddenError, NotFoundError, requireBaby } from "@/lib/permissions";
import { toDateInputValue, todayAsPlainDate } from "@/lib/dates";
import { EditBabyForm } from "./form";

export const metadata: Metadata = { title: "Edit profile" };

export default async function EditBabyPage({ params }: { params: Promise<{ babyId: string }> }) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "manage");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof ForbiddenError) {
      return (
        <div className="mx-auto max-w-md px-6 py-24 text-center">
          <p className="display-sm">Only a family owner can change this</p>
        </div>
      );
    }
    throw error;
  }

  const { baby } = context;

  return (
    <div className="mx-auto max-w-lg px-6 py-10 sm:py-14">
      <EditBabyForm
        babyId={baby.id}
        defaults={{
          name: baby.name,
          birthDate: toDateInputValue(baby.birthDate),
          birthTime: baby.birthTime ?? "",
          birthPlace: baby.birthPlace ?? "",
          birthWeightGrams: baby.birthWeightGrams?.toString() ?? "",
          birthHeightCm: baby.birthHeightCm?.toString() ?? "",
          bio: baby.bio ?? "",
        }}
        hasAvatar={Boolean(baby.avatarKey)}
        today={toDateInputValue(todayAsPlainDate())}
      />
    </div>
  );
}
