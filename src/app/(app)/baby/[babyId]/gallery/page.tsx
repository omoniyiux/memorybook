import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { NotFoundError, can, requireBaby } from "@/lib/permissions";
import { getGalleryPage, type GalleryFilter } from "@/lib/queries/memories";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { Gallery } from "@/components/media/gallery";

export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage({
  params,
  searchParams,
}: {
  params: Promise<{ babyId: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const user = await requireUser();
  const { babyId } = await params;
  const { filter: filterParam } = await searchParams;

  let context;
  try {
    context = await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }

  const filter: GalleryFilter = filterParam === "photos" || filterParam === "videos" ? filterParam : "all";
  const first = await getGalleryPage(context.baby.id, filter, null);

  if (first.items.length === 0 && filter === "all") {
    return (
      <EmptyState
        sticker="camera"
        title="Your first photos will live here."
        description="Every picture you add to a memory shows up in this gallery, newest first."
        action={
          can(context.role, "contribute") ? (
            <ButtonLink href={`/baby/${context.baby.id}/new`} size="lg">
              Add a memory
            </ButtonLink>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <header className="mb-8">
        <h1 className="display-md">{context.baby.name}&rsquo;s gallery</h1>
      </header>

      <Gallery
        babyId={context.baby.id}
        babyName={context.baby.name}
        filter={filter}
        initialItems={first.items}
        initialCursor={first.nextCursor}
      />
    </div>
  );
}
