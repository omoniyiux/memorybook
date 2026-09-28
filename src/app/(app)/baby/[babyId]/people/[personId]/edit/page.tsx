import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { personAvatarUrl } from "@/lib/media/urls";
import { EditPersonForm } from "./form";

export const metadata: Metadata = { title: "Edit a person" };

export default async function EditPersonPage({
  params,
}: {
  params: Promise<{ babyId: string; personId: string }>;
}) {
  const user = await requireUser();
  const { babyId, personId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "contribute");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const person = await db.person.findFirst({
    where: { id: personId, familyId: context.familyId },
    select: { id: true, name: true, relation: true, avatarKey: true },
  });
  if (!person) notFound();

  // Everyone else in the family, so a duplicate can be merged away.
  const others = await db.person.findMany({
    where: { familyId: context.familyId, id: { not: person.id } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      _count: { select: { memories: true } },
    },
  });

  const appearances = await db.memoryPerson.count({ where: { personId: person.id } });

  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
      <Link
        href={`/baby/${babyId}/people/${person.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
        {person.name}
      </Link>

      <EditPersonForm
        babyId={babyId}
        person={{
          id: person.id,
          name: person.name,
          relation: person.relation ?? "",
          avatarSrc: person.avatarKey ? personAvatarUrl(person.id) : null,
        }}
        appearances={appearances}
        others={others.map((other) => ({ id: other.id, name: other.name, count: other._count.memories }))}
        canRemove={context.role === "OWNER"}
      />
    </div>
  );
}
