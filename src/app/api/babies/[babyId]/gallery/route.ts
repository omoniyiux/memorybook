import { getCurrentUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { getGalleryPage, type GalleryFilter } from "@/lib/queries/memories";

export async function GET(request: Request, { params }: { params: Promise<{ babyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { babyId } = await params;

  try {
    await requireBaby(user, babyId, "view");
  } catch (error) {
    if (error instanceof NotFoundError) return new Response("Not found", { status: 404 });
    throw error;
  }

  const url = new URL(request.url);
  const filterParam = url.searchParams.get("filter");
  const filter: GalleryFilter = filterParam === "photos" || filterParam === "videos" ? filterParam : "all";

  const occurredOn = url.searchParams.get("before");
  const id = url.searchParams.get("id");

  const page = await getGalleryPage(babyId, filter, occurredOn && id ? { occurredOn, id } : null);
  return Response.json(page);
}
