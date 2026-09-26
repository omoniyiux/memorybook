import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invitation?: string }>;
}) {
  const { invitation } = await searchParams;

  return (
    <div className="animate-rise">
      <h1 className="display-md">Welcome back</h1>
      <p className="mt-3 text-[0.9375rem] text-muted">Your archive is where you left it.</p>

      <SignInForm invitation={invitation} className="mt-8" />

      <p className="mt-8 text-sm text-muted">
        New here?{" "}
        <Link
          href={invitation ? `/signup?invitation=${encodeURIComponent(invitation)}` : "/signup"}
          className="text-ink underline underline-offset-4 hover:text-muted"
        >
          Start your archive
        </Link>
      </p>
    </div>
  );
}
