import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { listFamilies } from "@/lib/permissions";

/**
 * There is no dashboard listing everybody's archives — signing in takes you
 * straight to a child's story.
 */
export default async function HomeRedirect() {
  const user = await requireUser();
  const families = await listFamilies(user.id);

  for (const membership of families) {
    const baby = membership.family.babies[0];
    if (baby) redirect(`/baby/${baby.id}`);
  }

  redirect("/onboarding/new-baby");
}
