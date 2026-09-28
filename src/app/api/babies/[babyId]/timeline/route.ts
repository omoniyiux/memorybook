import { getCurrentUser } from "@/lib/auth/session";
import { NotFoundError, requireBaby } from "@/lib/permissions";
import { hasFilters, searchMemories } from "@/lib/queries/memories";
import { parseFilters } from "@/lib/filters";

/**
 * Feeds the timeline's "keep reading" button, filtered exactly the way the
 * page that rendered the first slice was — the query string is the single
 * description of what is being read, so page two can never quietly be a
 * different list from page one.
 */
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
  const occurredOn = url.searchParams.get("before");
  const id = url.searchParams.get("id");

  const cursor = occurredOn && id ? { occurredOn, id } : null;
  const filters = parseFilters(url.searchParams);
  const page = await searchMemories(babyId, filters, cursor);

  return Response.json({ ...page, filtered: hasFilters(filters) });
}
