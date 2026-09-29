"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveDraft, type DraftInput } from "@/lib/actions/draft";

export type DraftStatus = "clean" | "saving" | "saved" | "local";

const CHECK_EVERY_MS = 2500;

/**
 * Keeps an unfinished memory safe while it's being written.
 *
 * It watches the form rather than every control, comparing what's in it to
 * what was last saved — which means a sticker picked, a person added or a
 * mood chosen is caught the same way a typed sentence is, without every
 * control in the tree having to know autosave exists.
 *
 * The words go to the server, so they survive the phone as well as the tab.
 * They are mirrored into this device's storage too, so a parent writing in a
 * lift with no signal doesn't lose the sentence they're in the middle of; the
 * mirror is only ever read when it is newer than what the server has.
 */
export function useDraftAutosave(params: {
  draftId: string;
  formRef: React.RefObject<HTMLFormElement | null>;
  /** When the server last saw this draft, so a local copy knows if it's ahead. */
  serverUpdatedAt: number;
}) {
  const { draftId, formRef, serverUpdatedAt } = params;

  const [status, setStatus] = useState<DraftStatus>("clean");
  const lastSaved = useRef<string | null>(null);
  const inFlight = useRef(false);

  const read = useCallback((): DraftInput | null => {
    const form = formRef.current;
    if (!form) return null;

    const data = new FormData(form);
    const list = (key: string) =>
      data
        .getAll(key)
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean);

    const value = (key: string) => {
      const raw = data.get(key);
      const text = typeof raw === "string" ? raw.trim() : "";
      return text.length > 0 ? text : null;
    };

    const mood = value("mood");
    const kind = value("kind");

    return {
      draftId,
      title: value("title"),
      body: value("body"),
      occurredOn: value("occurredOn"),
      mood: (mood as DraftInput["mood"]) ?? null,
      kind: kind === "MILESTONE" || kind === "VOICE" || kind === "MOMENT" ? kind : "MOMENT",
      stickers: list("stickers"),
      people: list("people"),
      locationName: value("locationName"),
      milestoneKey: value("milestoneKey"),
    };
  }, [draftId, formRef]);

  const push = useCallback(
    async (force = false) => {
      if (inFlight.current) return;

      const input = read();
      if (!input) return;

      const serialised = JSON.stringify(input);
      if (!force && serialised === lastSaved.current) return;

      // Nothing worth saving yet — an add screen somebody just opened.
      if (lastSaved.current === null && isEmpty(input)) {
        lastSaved.current = serialised;
        return;
      }

      inFlight.current = true;
      setStatus("saving");
      mirror(draftId, serialised);

      try {
        const result = await saveDraft(input);
        lastSaved.current = serialised;
        setStatus(result.ok ? "saved" : "local");
      } catch {
        // Offline, most likely. The device still has it, and the next tick
        // will try again — which is why this says "on this device" and not
        // something reassuring that isn't true.
        setStatus("local");
      } finally {
        inFlight.current = false;
      }
    },
    [draftId, read],
  );

  useEffect(() => {
    const timer = setInterval(() => void push(), CHECK_EVERY_MS);

    // A phone backgrounding the tab is the most common way work is lost, so
    // that moment is saved on rather than waited through.
    const onHide = () => void push();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, [push]);

  /** A copy this device holds that the server hasn't seen. */
  const pendingLocal = useCallback((): DraftInput | null => {
    const stored = readMirror(draftId);
    if (!stored) return null;
    if (stored.at <= serverUpdatedAt) return null;
    return stored.input;
  }, [draftId, serverUpdatedAt]);

  const clear = useCallback(() => clearMirror(draftId), [draftId]);

  return { status, save: push, pendingLocal, clear };
}

function isEmpty(input: DraftInput): boolean {
  return (
    !input.body &&
    !input.title &&
    !input.locationName &&
    !input.mood &&
    !input.milestoneKey &&
    (input.stickers?.length ?? 0) === 0 &&
    (input.people?.length ?? 0) === 0
  );
}

const mirrorKey = (draftId: string) => `memorybook.draft.${draftId}`;

function mirror(draftId: string, serialised: string) {
  try {
    localStorage.setItem(mirrorKey(draftId), JSON.stringify({ at: Date.now(), input: JSON.parse(serialised) }));
  } catch {
    // Private browsing, or a full quota. The server copy is the real one.
  }
}

function readMirror(draftId: string): { at: number; input: DraftInput } | null {
  try {
    const raw = localStorage.getItem(mirrorKey(draftId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; input: DraftInput };
    return typeof parsed?.at === "number" && parsed.input ? parsed : null;
  } catch {
    return null;
  }
}

function clearMirror(draftId: string) {
  try {
    localStorage.removeItem(mirrorKey(draftId));
  } catch {
    // Nothing to do; a stale mirror is only ever used when it is newer.
  }
}
