"use client";

import { useCallback, useState } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Fades a block in the first time it comes near the viewport, and then leaves
 * it alone — a timeline that re-animates every time you scroll back up would
 * be exhausting to read.
 *
 * The observer is attached through a ref callback rather than an effect, so
 * there is nothing to clean up on a list that is still paging in. If
 * IntersectionObserver isn't available the content simply starts visible.
 */
export function Reveal({
  children,
  delay = 0,
  as: Tag = "div",
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  as?: "div" | "section" | "li" | "article";
  className?: string;
}) {
  const [shown, setShown] = useState(false);

  const attach = useCallback((node: HTMLElement | null) => {
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );

    observer.observe(node);
  }, []);

  return (
    <Tag
      ref={attach as never}
      style={shown ? { transitionDelay: `${delay}ms` } : undefined}
      className={cn(
        "transition-[opacity,transform] duration-[600ms] ease-[var(--ease-gentle)] motion-reduce:transition-none",
        shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
