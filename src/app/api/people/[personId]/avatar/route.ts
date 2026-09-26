import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { serveStoredObject } from "@/lib/media/serve";

export async function GET(request: Request, { params }: { params: Promise<{ personId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { personId } = await params;

  const person = await db.person.findFirst({
    where: { id: personId, family: { members: { some: { userId: user.id } } } },
    select: { avatarKey: true },
  });

  if (!person?.avatarKey) return new Response("Not found", { status: 404 });

  return serveStoredObject(person.avatarKey, "image/jpeg", request);
}
