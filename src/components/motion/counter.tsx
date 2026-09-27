"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Counts up to a number once it scrolls into view.
 *
 * "127 memories" landing one digit at a time says *look how much of this
 * you've kept* in a way a static number doesn't. It settles in well under a
 * second — this is a flourish, not a loading bar — and anyone who has asked
 * for less motion just gets the number.
 */
export function Counter({ value, duration = 900 }: { value: number; duration?: number }) {
  // Until the count begins, the real number is what's rendered — which is
  // also what the server sends, what a reduced-motion viewer sees, and what
  // is there if IntersectionObserver never fires.
  const [display, setDisplay] = useState(0);
  const [started, setStarted] = useState(false);
  const frame = useRef<number | undefined>(undefined);

  const attach = useCallback((node: HTMLSpanElement | null) => {
    if (!node || typeof IntersectionObserver === "undefined") return;

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );

    observer.observe(node);
  }, []);

  useEffect(() => {
    if (!started || value === 0) return;

    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      // Ease out, so it decelerates into the final number.
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };

    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [started, value, duration]);

  return (
    <span ref={attach} className="tabular-nums">
      {(started ? display : value).toLocaleString()}
    </span>
  );
}
