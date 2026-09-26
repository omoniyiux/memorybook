import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { serveStoredObject } from "@/lib/media/serve";

export async function GET(request: Request, { params }: { params: Promise<{ babyId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { babyId } = await params;

  const baby = await db.baby.findFirst({
    where: { id: babyId, family: { members: { some: { userId: user.id } } } },
    select: { avatarKey: true },
  });

  if (!baby?.avatarKey) return new Response("Not found", { status: 404 });

  return serveStoredObject(baby.avatarKey, "image/jpeg", request);
}
