import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { listFamilies } from "@/lib/permissions";
import { NewBabyForm } from "./form";

export const metadata: Metadata = { title: "Add a child" };

export default async function NewBabyPage() {
  const user = await requireUser();
  const families = await listFamilies(user.id);
  const hasChildren = families.some((membership) => membership.family.babies.length > 0);

  return (
    <div className="mx-auto max-w-lg px-6 py-16 sm:py-24">
      <div className="animate-rise">
        <p className="marker">{hasChildren ? "Another story" : "Your story begins here"}</p>
        <h1 className="display-lg mt-3 text-balance">
          {hasChildren ? "Who else should we remember?" : "Who are we remembering?"}
        </h1>
        <p className="mt-4 text-[0.9375rem] text-muted">
          Just a name and a birthday to start. Everything else can wait.
        </p>
      </div>

      <NewBabyForm className="mt-10" />
    </div>
  );
}
