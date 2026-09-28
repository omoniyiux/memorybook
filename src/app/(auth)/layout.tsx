import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect("/home");

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="px-6 py-6 sm:px-10">
        <Link href="/" className="font-display text-xl tracking-tight">
          Memorybook
        </Link>
      </header>
      <main id="content" className="flex flex-1 items-start justify-center px-6 pb-24 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
