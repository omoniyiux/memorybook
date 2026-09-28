"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Status = "idle" | "uploading" | "ready" | "failed";

/**
 * Uploads the chosen photo straight away and carries only its key in the
 * form. Server action bodies are capped at 1MB — smaller than any photo a
 * phone takes — so sending the file itself would break for exactly the
 * pictures people actually want to use.
 */
export function AvatarPicker({
  currentSrc,
  label = "A photo of them",
  hint = "You can add this later.",
  className,
}: {
  currentSrc?: string | null;
  label?: string;
  hint?: string;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setPreview((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(file);
    });
    setStatus("uploading");
    setError(null);

    const body = new FormData();
    body.set("file", file);

    try {
      const response = await fetch("/api/avatars", { method: "POST", body });
      const payload = (await response.json()) as { key?: string; error?: string };

      if (!response.ok || !payload.key) {
        throw new Error(payload.error ?? "That photo didn't upload");
      }

      setKey(payload.key);
      setStatus("ready");
    } catch (cause) {
      setKey(null);
      setStatus("failed");
      setError(cause instanceof Error ? cause.message : "That photo didn't upload");
    }
  }

  const shown = preview ?? currentSrc ?? null;

  return (
    <div className={cn("flex items-center gap-5", className)}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-full border border-line bg-shade transition-colors hover:border-line-strong"
        aria-label={shown ? "Choose a different photo" : "Choose a photo"}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-muted transition-colors group-hover:text-ink">
            <Camera size={22} strokeWidth={1.6} aria-hidden="true" />
          </span>
        )}

        {status === "uploading" && (
          <span className="absolute inset-0 flex items-center justify-center bg-paper/70">
            <span className="caption">Saving…</span>
          </span>
        )}
      </button>

      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p aria-live="polite" className="caption mt-1">
          {status === "uploading" && "Uploading…"}
          {status === "ready" && "Ready"}
          {status === "failed" && (error ?? "That photo didn't upload")}
          {status === "idle" && hint}
        </p>
      </div>

      {key && <input type="hidden" name="avatarKey" value={key} />}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void upload(file);
        }}
      />
    </div>
  );
}
