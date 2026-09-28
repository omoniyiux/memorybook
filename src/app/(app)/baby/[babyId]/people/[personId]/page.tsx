import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getMemoriesWithPerson } from "@/lib/queries/memories";
import { Avatar } from "@/components/media/avatar";
import { personAvatarUrl } from "@/lib/media/urls";
import { MemoryCard } from "@/components/memory/memory-card";

export const metadata: Metadata = { title: "A person" };

export default async function PersonPage({
  params,
}: {
  params: Promise<{ babyId: string; personId: string }>;
}) {
  const user = await requireUser();
  const { babyId, personId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const { baby } = context;

  const person = await db.person.findFirst({
    where: { id: personId, familyId: context.familyId },
    select: { id: true, name: true, relation: true, avatarKey: true },
  });
  if (!person) notFound();

  const canEdit = can(context.role, "contribute");

  const memories = await getMemoriesWithPerson(baby.id, person.id);

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 sm:py-14">
      <Link
        href={`/baby/${baby.id}/people`}
        className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
        People
      </Link>

      <header className="mt-10 flex flex-col items-center text-center">
        <Avatar name={person.name} src={person.avatarKey ? personAvatarUrl(person.id) : null} size={88} />
        <h1 className="display-lg mt-5">{person.name}</h1>
        {person.relation && <p className="caption mt-2">{person.relation}</p>}
        <p className="mt-2 text-[0.9375rem] text-muted">
          {memories.length === 0
            ? `Not in ${baby.name}'s story yet`
            : `${memories.length} ${memories.length === 1 ? "memory" : "memories"} with ${baby.name}`}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
          <Link
            href={`/baby/${baby.id}/timeline?person=${person.id}`}
            className="text-sm underline underline-offset-4 hover:text-ink"
          >
            Everything with {person.name}
          </Link>
          {canEdit && (
            <Link
              href={`/baby/${baby.id}/people/${person.id}/edit`}
              className="text-sm text-muted underline underline-offset-4 hover:text-ink"
            >
              Edit
            </Link>
          )}
        </div>
      </header>

      <div className="mt-14 flex flex-col">
        {memories.map((memory) => (
          <div key={memory.id} className="border-b border-line pb-12 last:border-b-0 [&:not(:first-child)]:pt-12">
            <MemoryCard memory={memory} birthDate={baby.birthDate} babyName={baby.name} />
          </div>
        ))}
      </div>
    </div>
  );
}
