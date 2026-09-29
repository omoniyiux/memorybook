"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { audioDuration, capturePoster } from "./poster";
import { discardDraftMedia } from "@/lib/actions/memory";
import { mediaUrl } from "@/lib/media/urls";

export type UploadItem = {
  /** Stable key for React, distinct from the server's media id. */
  localId: string;
  file: File | null;
  /** An object URL for images, so the preview appears instantly. */
  previewUrl: string | null;
  name: string;
  kind: "image" | "video" | "audio" | "other";
  status: "pending" | "uploading" | "done" | "failed";
  progress: number;
  mediaId: string | null;
  error: string | null;
  /** Kept by an earlier visit to this unfinished memory, not this session. */
  restored: boolean;
};

export type RestoredMedia = {
  id: string;
  kind: "IMAGE" | "VIDEO" | "AUDIO";
  mimeType: string;
};

let counter = 0;
const nextLocalId = () => `upload-${++counter}-${Date.now()}`;

function kindOf(file: File): UploadItem["kind"] {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return "other";
}

const KIND_FROM_SERVER = { IMAGE: "image", VIDEO: "video", AUDIO: "audio" } as const;

/** How many times a dropped connection is retried before a parent is asked. */
const AUTO_RETRIES = 2;

/**
 * Uploads files one at a time, in the order they were chosen.
 *
 * Sequential rather than parallel on purpose: a parent on a phone uploading
 * eight photos over patchy mobile data gets steady, honest progress and one
 * clear failure to retry, instead of eight stalled requests competing for the
 * same connection. Nothing here reports success it didn't get from the server.
 *
 * Every file carries the id of the draft it belongs to, so the moment it
 * lands it is part of something the parent can come back to. Files already
 * kept for this draft are shown as such when the screen is reopened — on this
 * phone, another phone, or a week later.
 */
export function useUploads(
  babyId: string,
  options: { draftId?: string | null; restored?: RestoredMedia[] } = {},
) {
  const { draftId = null, restored } = options;

  const [items, setItems] = useState<UploadItem[]>(() =>
    (restored ?? []).map((media) => ({
      localId: `kept-${media.id}`,
      file: null,
      previewUrl: media.kind === "AUDIO" ? null : mediaUrl(media.id, "thumb"),
      name: media.kind === "IMAGE" ? "Photo" : media.kind === "VIDEO" ? "Video" : "Recording",
      kind: KIND_FROM_SERVER[media.kind],
      status: "done" as const,
      progress: 1,
      mediaId: media.id,
      error: null,
      restored: true,
    })),
  );
  const [online, setOnline] = useState(true);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  const update = useCallback((localId: string, patch: Partial<UploadItem>) => {
    setItems((current) => current.map((item) => (item.localId === localId ? { ...item, ...patch } : item)));
  }, []);

  const send = useCallback(
    async (item: UploadItem) => {
      if (!item.file) return;

      const form = new FormData();
      form.set("babyId", babyId);
      form.set("file", item.file);
      if (draftId) form.set("draftId", draftId);

      if (item.kind === "video") {
        const { poster, durationMs, width, height } = await capturePoster(item.file);
        if (poster) form.set("poster", new File([poster], "poster.jpg", { type: "image/jpeg" }));
        if (durationMs) form.set("durationMs", String(durationMs));
        if (width) form.set("width", String(width));
        if (height) form.set("height", String(height));
      } else if (item.kind === "audio") {
        const durationMs = await audioDuration(item.file);
        if (durationMs) form.set("durationMs", String(durationMs));
      }

      // A dropped connection is the usual reason a phone upload fails, and it
      // usually comes back. Trying again quietly beats asking a parent to tap
      // something while they are holding a baby.
      for (let attempt = 0; ; attempt += 1) {
        update(item.localId, { status: "uploading", progress: 0, error: null });

        try {
          const mediaId = await postWithProgress(form, (progress) => update(item.localId, { progress }));
          update(item.localId, { status: "done", progress: 1, mediaId });
          return;
        } catch (error) {
          const message = error instanceof Error ? error.message : "That upload didn't finish";

          if (attempt >= AUTO_RETRIES) {
            update(item.localId, { status: "failed", error: message });
            return;
          }

          update(item.localId, { status: "pending", progress: 0, error: null });
          await wait((attempt + 1) * 1500);
        }
      }
    },
    [babyId, draftId, update],
  );

  const enqueue = useCallback(
    (item: UploadItem) => {
      queueRef.current = queueRef.current.then(() => send(item));
    },
    [send],
  );

  const add = useCallback(
    (files: FileList | File[]) => {
      const incoming = Array.from(files).map<UploadItem>((file) => ({
        localId: nextLocalId(),
        file,
        previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
        name: file.name,
        kind: kindOf(file),
        status: "pending",
        progress: 0,
        mediaId: null,
        error: null,
        restored: false,
      }));

      setItems((current) => [...current, ...incoming]);
      for (const item of incoming) enqueue(item);
    },
    [enqueue],
  );

  const retry = useCallback(
    (localId: string) => {
      setItems((current) => {
        const item = current.find((candidate) => candidate.localId === localId);
        if (item) enqueue({ ...item, status: "pending", progress: 0, error: null });
        return current;
      });
    },
    [enqueue],
  );

  /**
   * Taking a file back off the list does not destroy it. If it reached the
   * server it moves to what was removed, where it can be restored — tidying
   * an upload list is not the same as wanting to lose a photograph.
   */
  const remove = useCallback((localId: string) => {
    setItems((current) => {
      const item = current.find((candidate) => candidate.localId === localId);
      if (item?.previewUrl && !item.restored) URL.revokeObjectURL(item.previewUrl);
      if (item?.mediaId) void discardDraftMedia(item.mediaId).catch(() => {});
      return current.filter((candidate) => candidate.localId !== localId);
    });
  }, []);

  const uploadedIds = items.filter((item) => item.mediaId).map((item) => item.mediaId!);
  const busy = items.some((item) => item.status === "pending" || item.status === "uploading");
  const failedCount = items.filter((item) => item.status === "failed").length;

  return { items, add, retry, remove, uploadedIds, busy, failedCount, online };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function postWithProgress(form: FormData, onProgress: (progress: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/uploads");
    request.responseType = "json";

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    });

    request.addEventListener("load", () => {
      const body = request.response as { media?: { id: string }; error?: string } | null;
      if (request.status >= 200 && request.status < 300 && body?.media?.id) {
        resolve(body.media.id);
      } else {
        reject(new Error(body?.error ?? "That upload didn't finish"));
      }
    });

    request.addEventListener("error", () => reject(new Error("The connection dropped before that finished")));
    request.addEventListener("abort", () => reject(new Error("That upload was cancelled")));

    request.send(form);
  });
}
