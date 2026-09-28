import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { Avatar } from "@/components/media/avatar";
import { personAvatarUrl } from "@/lib/media/urls";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage({ params }: { params: Promise<{ babyId: string }> }) {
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

  // People belong to the family, but the count is per child — the number
  // that means something is "how much of Amara's story you were in".
  const people = await db.person.findMany({
    where: { familyId: context.familyId },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      relation: true,
      avatarKey: true,
      _count: { select: { memories: { where: { memory: { babyId: baby.id, deletedAt: null } } } } },
    },
  });

  const appearing = people.filter((person) => person._count.memories > 0);
  const rest = people.filter((person) => person._count.memories === 0);

  if (people.length === 0) {
    return (
      <EmptyState
        sticker="teddy"
        title="No one here yet."
        description="Add people to a memory and they'll gather here: everyone who was part of the story."
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
      <header className="text-center">
        <h1 className="display-lg">{baby.name}&rsquo;s people</h1>
      </header>

      <ul className="mt-14 grid gap-x-6 gap-y-8 sm:grid-cols-2">
        {[...appearing, ...rest].map((person) => (
          <li key={person.id}>
            <Link
              href={`/baby/${baby.id}/people/${person.id}`}
              className="flex items-center gap-4 transition-opacity hover:opacity-70"
            >
              <Avatar
                name={person.name}
                src={person.avatarKey ? personAvatarUrl(person.id) : null}
                size={56}
              />
              <span className="min-w-0">
                <span className="block truncate text-[1.0625rem]">{person.name}</span>
                <span className="caption mt-0.5 block truncate">
                  {person.relation ? `${person.relation} · ` : ""}
                  {person._count.memories === 0
                    ? "Not in a memory yet"
                    : `${person._count.memories} ${person._count.memories === 1 ? "memory" : "memories"} together`}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
