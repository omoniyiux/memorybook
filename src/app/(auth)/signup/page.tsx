import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./form";

export const metadata: Metadata = { title: "Start your archive" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ invitation?: string; email?: string }>;
}) {
  const { invitation, email } = await searchParams;

  return (
    <div className="animate-rise">
      <h1 className="display-md">Start your archive</h1>
      <p className="mt-3 text-[0.9375rem] text-muted">
        {invitation
          ? "Create your account to join the family archive you've been invited to."
          : "A private place to keep your child's story, from the very beginning."}
      </p>

      <SignUpForm invitation={invitation} email={email} className="mt-8" />

      <p className="mt-8 text-sm text-muted">
        Already have an account?{" "}
        <Link
          href={invitation ? `/login?invitation=${encodeURIComponent(invitation)}` : "/login"}
          className="text-ink underline underline-offset-4 hover:text-muted"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
