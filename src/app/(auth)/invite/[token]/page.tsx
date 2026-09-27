import type { Metadata } from "next";
import Link from "next/link";
import { peekInvitation } from "@/lib/invitations";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "An invitation" };

/**
 * The link only tells you which family you've been invited to. Redeeming it
 * happens when you sign in or sign up with the address it was sent to —
 * a forwarded link doesn't let somebody else walk in.
 */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invitation = await peekInvitation(token);

  if (!invitation) {
    return (
      <div className="animate-rise text-center">
        <h1 className="display-md">This invitation has expired</h1>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted">
          Invitations last two weeks, and each one can only be used once. Ask whoever sent it to make you a new one.
        </p>
        <div className="mt-8">
          <ButtonLink href="/login" variant="secondary">
            Sign in
          </ButtonLink>
        </div>
      </div>
    );
  }

  const query = `invitation=${encodeURIComponent(token)}&email=${encodeURIComponent(invitation.email)}`;

  return (
    <div className="animate-rise">
      <p className="marker">An invitation</p>
      <h1 className="display-md mt-3 text-balance">
        {invitation.invitedByName} would like you to see the {invitation.familyName} archive
      </h1>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted">
        {invitation.role === "CONTRIBUTOR"
          ? "You'll be able to look through it and add memories of your own."
          : "You'll be able to look through everything they've kept."}
      </p>
      <p className="caption mt-4">Sent to {invitation.email}.</p>

      <div className="mt-8 flex flex-col gap-3">
        <ButtonLink href={`/signup?${query}`} size="lg">
          Create an account
        </ButtonLink>
        <Link
          href={`/login?invitation=${encodeURIComponent(token)}`}
          className="text-center text-sm text-muted underline underline-offset-4 hover:text-ink"
        >
          I already have one
        </Link>
      </div>
    </div>
  );
}
