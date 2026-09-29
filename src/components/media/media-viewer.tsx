"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { mediaUrl } from "@/lib/media/urls";
import { VideoPlayer } from "./video-player";
import type { MediaKind } from "@/generated/prisma/enums";

export type ViewerItem = {
  id: string;
  kind: MediaKind;
  width: number | null;
  height: number | null;
  placeholder: string | null;
  durationMs: number | null;
};

/** Past this many pixels, a drag is a decision rather than a wobble. */
const SWIPE_THRESHOLD = 60;

/**
 * Full-bleed viewing, on a dark ground so nothing competes with the photo.
 *
 * Escape closes it, the arrow keys move through, a flick of the thumb moves
 * through too — this is a phone product, and reaching for an 44px chevron
 * while holding a baby is not how anyone looks at photographs. A double tap
 * zooms in and drags around, because the whole reason to open a picture full
 * screen is often one small face in the corner of it.
 *
 * Focus is returned to whatever opened it: a lightbox that traps a keyboard
 * is worse than none.
 */
export function MediaViewer({
  items,
  index,
  onClose,
  onIndexChange,
  caption,
}: {
  items: ViewerItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  caption?: string;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusTo = useRef<Element | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [drag, setDrag] = useState(0);
  const gesture = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const current = items[index];

  const go = useCallback(
    (delta: number) => {
      const next = index + delta;
      if (next >= 0 && next < items.length) {
        setZoomed(false);
        onIndexChange(next);
      }
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    restoreFocusTo.current = document.activeElement;
    dialogRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      (restoreFocusTo.current as HTMLElement | null)?.focus?.();
    };
  }, [go, onClose]);

  if (!current) return null;

  const isVideo = current.kind === "VIDEO";

  // A zoomed photo is being dragged around, not flicked past; a video's own
  // controls own the gestures over it.
  const swipeable = !zoomed && !isVideo && items.length > 1;

  function onPointerDown(event: React.PointerEvent) {
    if (!swipeable) return;
    gesture.current = { x: event.clientX, y: event.clientY, moved: false };
  }

  function onPointerMove(event: React.PointerEvent) {
    const start = gesture.current;
    if (!start) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;

    // Vertical intent is a scroll, not a swipe. Let it go.
    if (!start.moved && Math.abs(dy) > Math.abs(dx)) {
      gesture.current = null;
      return;
    }

    start.moved = true;
    setDrag(dx);
  }

  function onPointerUp() {
    const start = gesture.current;
    gesture.current = null;
    if (!start?.moved) return;

    if (drag <= -SWIPE_THRESHOLD) go(1);
    else if (drag >= SWIPE_THRESHOLD) go(-1);
    setDrag(0);
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={caption ?? "Photo"}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-ink/96 animate-fade backdrop-blur-sm focus:outline-none"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-paper/70">
        <span className="text-sm tabular-nums">
          {index + 1} of {items.length}
        </span>

        <div className="flex items-center gap-1">
          {/* A family should always be able to get their own picture out,
              full size, without exporting the whole archive. */}
          <a
            href={`${mediaUrl(current.id)}${mediaUrl(current.id).includes("?") ? "&" : "?"}download=1`}
            download
            aria-label="Save this to your device"
            className="flex h-10 w-10 items-center justify-center rounded-full press hover:bg-paper/10 hover:text-paper"
          >
            <Download size={18} strokeWidth={1.8} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full press hover:bg-paper/10 hover:text-paper"
          >
            <X size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className="flex flex-1 items-center justify-center overflow-hidden px-4 pb-4"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ touchAction: zoomed ? "auto" : "pan-y" }}
      >
        {isVideo ? (
          <VideoPlayer
            mediaId={current.id}
            hasPoster
            autoPlay
            className="max-h-[80dvh] w-auto max-w-full rounded-none"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.id}
            src={mediaUrl(current.id)}
            alt={caption ?? ""}
            onDoubleClick={() => setZoomed((value) => !value)}
            className={`max-h-[80dvh] max-w-full animate-rise object-contain transition-transform duration-300 ease-[var(--ease-gentle)] ${
              zoomed ? "scale-[2] cursor-zoom-out" : "cursor-zoom-in"
            }`}
            style={drag ? { transform: `translateX(${drag}px)`, transition: "none" } : undefined}
            decoding="async"
            draggable={false}
          />
        )}
      </div>

      {caption && <p className="px-6 pb-2 text-center text-sm text-paper/70">{caption}</p>}

      <p className="pb-5 text-center text-[0.75rem] text-paper/35">
        {items.length > 1 ? "Swipe or use the arrow keys" : "Double tap to zoom"}
      </p>

      {items.length > 1 && (
        <>
          <ViewerArrow side="left" disabled={index === 0} onClick={() => go(-1)} />
          <ViewerArrow side="right" disabled={index === items.length - 1} onClick={() => go(1)} />
        </>
      )}
    </div>
  );
}

function ViewerArrow({
  side,
  disabled,
  onClick,
}: {
  side: "left" | "right";
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Previous" : "Next"}
      className={`absolute top-1/2 ${side === "left" ? "left-2" : "right-2"} hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-paper/10 text-paper transition-all duration-200 ease-[var(--ease-gentle)] hover:scale-110 hover:bg-paper/20 active:scale-95 disabled:opacity-0 sm:flex`}
    >
      <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}
