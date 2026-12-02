"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Whatever broke, a parent doesn't need the stack trace — they need to know
 * their memories are fine and to be offered the way back.
 */
export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[memorybook]", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <p className="display-md text-balance">Something went wrong.</p>
      <p className="mt-3 max-w-sm text-[0.9375rem] text-muted">
        Nothing you&rsquo;ve saved has been lost. Try again in a moment.
      </p>
      <div className="mt-8">
        <Button type="button" onClick={reset} variant="secondary">
          Try again
        </Button>
      </div>
    </div>
  );
}
