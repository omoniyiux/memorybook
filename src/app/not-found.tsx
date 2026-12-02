import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="display-md text-balance">This page isn&rsquo;t here.</p>
      <p className="mt-3 max-w-sm text-[0.9375rem] text-muted">
        It may have been removed, or it may belong to a family you&rsquo;re not part of.
      </p>
      <div className="mt-8">
        <ButtonLink href="/home" variant="secondary">
          Back to your archive
        </ButtonLink>
      </div>
    </div>
  );
}
