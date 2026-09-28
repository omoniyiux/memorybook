import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { listFamilies } from "@/lib/permissions";
import { db } from "@/lib/db";
import { signOut } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/forms/submit-button";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/media/avatar";
import { babyAvatarUrl } from "@/lib/media/urls";
import { currentAge, formatLongDate } from "@/lib/dates";
import { FamilyAccess } from "@/components/settings/family-access";
import { AccountSecurity } from "@/components/settings/account-security";
import { ArchiveSafety } from "@/components/settings/archive-safety";
import { LeaveFamily } from "@/components/settings/leave-family";
import { storage } from "@/lib/storage";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const memberships = await listFamilies(user.id);

  const owned = memberships.filter((membership) => membership.role === "OWNER");

  const invitations = owned.length
    ? await db.invitation.findMany({
        where: {
          familyId: { in: owned.map((membership) => membership.family.id) },
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, role: true, familyId: true, expiresAt: true },
      })
    : [];

  const members = await db.familyMember.findMany({
    where: { familyId: { in: memberships.map((membership) => membership.family.id) } },
    orderBy: { joinedAt: "asc" },
    select: {
      id: true,
      role: true,
      familyId: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });

  const firstBaby = memberships.flatMap((membership) => membership.family.babies)[0];

  // What the archive is actually holding, and where. A family that can see
  // this can tell at a glance whether their photographs are somewhere that
  // will still exist next year.
  const [fileCount, fileSize, removedCount] = await Promise.all([
    db.media.count({ where: { baby: { family: { members: { some: { userId: user.id } } } } } }),
    db.media.aggregate({
      where: { baby: { family: { members: { some: { userId: user.id } } } } },
      _sum: { sizeBytes: true },
    }),
    db.media.count({
      where: { deletedAt: { not: null }, baby: { family: { members: { some: { userId: user.id } } } } },
    }),
  ]);

  return (
    <main id="content" className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12">
      {firstBaby && (
        <Link
          href={`/baby/${firstBaby.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={15} strokeWidth={1.8} aria-hidden="true" />
          Back to {firstBaby.name}
        </Link>
      )}

      <h1 className="display-lg mt-10">Settings</h1>

      {/* You -------------------------------------------------------------- */}
      <section className="mt-14 border-t border-line pt-8">
        <h2 className="marker">Your account</h2>
        <div className="mt-5 flex items-center gap-4">
          <Avatar name={user.name} size={52} />
          <div className="min-w-0">
            <p className="truncate text-[1.0625rem]">{user.name}</p>
            <p className="caption mt-0.5 truncate">{user.email}</p>
          </div>
        </div>
        <form action={signOut} className="mt-6">
          <SubmitButton variant="secondary" size="sm" pendingLabel="Signing out…">
            Sign out
          </SubmitButton>
        </form>

        <AccountSecurity email={user.email} className="mt-8 border-t border-line pt-6" />
      </section>

      {/* The children ----------------------------------------------------- */}
      {memberships.map((membership) => (
        <section key={membership.family.id} className="mt-12 border-t border-line pt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="marker">{membership.family.name}</h2>
            <span className="caption">{roleLabel(membership.role)}</span>
          </div>

          <ul className="mt-6 flex flex-col gap-5">
            {membership.family.babies.map((baby) => (
              <li key={baby.id} className="flex items-center gap-4">
                <Avatar name={baby.name} src={baby.avatarKey ? babyAvatarUrl(baby.id) : null} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[1.0625rem]">{baby.name}</p>
                  <p className="caption mt-0.5">
                    Born {formatLongDate(baby.birthDate)} · {currentAge(baby.birthDate).label}
                  </p>
                </div>
                {membership.role === "OWNER" && (
                  <Link
                    href={`/baby/${baby.id}/edit`}
                    className="shrink-0 text-sm text-muted underline underline-offset-4 hover:text-ink"
                  >
                    Edit
                  </Link>
                )}
              </li>
            ))}
          </ul>

          {membership.role === "OWNER" && (
            <div className="mt-6">
              <ButtonLink href="/onboarding/new-baby" variant="secondary" size="sm">
                Add another child
              </ButtonLink>
            </div>
          )}

          {membership.role === "OWNER" && (
            <div className="mt-6">
              <ButtonLink
                href={`/baby/${membership.family.babies[0]?.id ?? ""}/removed`}
                variant="secondary"
                size="sm"
              >
                Recently removed
              </ButtonLink>
            </div>
          )}

          <FamilyAccess
            familyId={membership.family.id}
            canManage={membership.role === "OWNER"}
            currentUserId={user.id}
            members={members
              .filter((member) => member.familyId === membership.family.id)
              .map((member) => ({
                id: member.id,
                role: member.role,
                name: member.user.name,
                email: member.user.email,
                isYou: member.user.id === user.id,
              }))}
            invitations={invitations
              .filter((invitation) => invitation.familyId === membership.family.id)
              .map((invitation) => ({ id: invitation.id, email: invitation.email, role: invitation.role }))}
            className="mt-10"
          />

          {membership.role !== "OWNER" && (
            <div className="mt-8">
              <LeaveFamily familyId={membership.family.id} familyName={membership.family.name} />
            </div>
          )}
        </section>
      ))}

      {/* What's yours ------------------------------------------------------ */}
      <ArchiveSafety
        className="mt-12 border-t border-line pt-8"
        driver={storage.name}
        fileCount={fileCount}
        totalBytes={fileSize._sum.sizeBytes ?? 0}
        removedCount={removedCount}
        babies={memberships
          .filter((membership) => membership.role === "OWNER")
          .flatMap((membership) => membership.family.babies)
          .map((baby) => ({ id: baby.id, name: baby.name }))}
      />
    </main>
  );
}

function roleLabel(role: "OWNER" | "CONTRIBUTOR" | "VIEWER"): string {
  if (role === "OWNER") return "You own this archive";
  if (role === "CONTRIBUTOR") return "You can add memories";
  return "You can view memories";
}
