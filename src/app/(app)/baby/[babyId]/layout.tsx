import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { db } from "@/lib/db";
import { TopNav } from "@/components/nav/top-nav";
import { BottomNav } from "@/components/nav/bottom-nav";

export default async function BabyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ babyId: string }>;
}) {
  const user = await requireUser();
  const { babyId } = await params;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const siblings = await db.baby.findMany({
    where: { familyId: context.familyId, archivedAt: null },
    orderBy: { birthDate: "asc" },
    select: { id: true, name: true, avatarKey: true },
  });

  return (
    <div className="flex min-h-dvh flex-col">
      <TopNav
        baby={{ id: context.baby.id, name: context.baby.name, hasAvatar: Boolean(context.baby.avatarKey) }}
        siblings={siblings.map((sibling) => ({
          id: sibling.id,
          name: sibling.name,
          hasAvatar: Boolean(sibling.avatarKey),
        }))}
        userName={user.name}
        canContribute={can(context.role, "contribute")}
      />
      <main id="content" className="flex-1 pb-24 md:pb-16">{children}</main>
      <BottomNav babyId={context.baby.id} canContribute={can(context.role, "contribute")} />
    </div>
  );
}
