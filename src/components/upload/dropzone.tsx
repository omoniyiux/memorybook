"use client";

import { useRef, useState } from "react";
import { CloudOff, FileVideo, ImagePlus, Mic, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import type { UploadItem } from "./use-uploads";
import { UPLOAD_ACCEPT } from "@/lib/media/validate";

export function Dropzone({
  items,
  onAdd,
  onRetry,
  onRemove,
  online = true,
  className,
}: {
  items: UploadItem[];
  onAdd: (files: FileList | File[]) => void;
  onRetry: (localId: string) => void;
  onRemove: (localId: string) => void;
  online?: boolean;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className={className}>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (event.dataTransfer.files.length > 0) onAdd(event.dataTransfer.files);
        }}
        className={cn(
          "rounded-[var(--radius-md)] border border-dashed transition-all duration-300 ease-[var(--ease-gentle)]",
          dragging ? "scale-[1.01] border-ink bg-shade" : "border-line-strong bg-surface",
        )}
      >
        <div className="flex flex-col items-center gap-4 px-6 py-8 text-center">
          <p className="text-[0.9375rem] text-muted">
            {/* Two sentences, not one sentence split in half: the phone was
                reading "Add choose from your device". */}
            <span className="hidden sm:inline">
              Drop photos and videos here, or <span className="text-ink">choose from your device</span>
            </span>
            <span className="sm:hidden text-ink">Add from your device</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <PickerButton icon={ImagePlus} label="Photos" onClick={() => open(inputRef, "image/*")} />
            <PickerButton icon={FileVideo} label="Video" onClick={() => open(inputRef, "video/*")} />
            <PickerButton icon={Mic} label="Recording" onClick={() => open(inputRef, "audio/*")} />
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept={UPLOAD_ACCEPT}
          className="sr-only"
          onChange={(event) => {
            if (event.target.files?.length) onAdd(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      {!online && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-[var(--radius-button)] bg-honey-soft px-3.5 py-2.5 text-sm">
          <CloudOff size={15} strokeWidth={1.8} aria-hidden="true" />
          You&rsquo;re offline. Keep writing, and photos will finish uploading when you&rsquo;re back.
        </p>
      )}

      {items.length > 0 && <UploadList items={items} onRetry={onRetry} onRemove={onRemove} />}
    </div>
  );
}

function open(ref: React.RefObject<HTMLInputElement | null>, accept: string) {
  if (!ref.current) return;
  ref.current.accept = accept;
  ref.current.click();
}

function PickerButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press inline-flex items-center gap-2 rounded-[var(--radius-button)] border border-line bg-surface px-3.5 py-2 text-sm hover:border-line-strong hover:bg-shade/50"
    >
      <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
      {label}
    </button>
  );
}

function UploadList({
  items,
  onRetry,
  onRemove,
}: {
  items: UploadItem[];
  onRetry: (localId: string) => void;
  onRemove: (localId: string) => void;
}) {
  const done = items.filter((item) => item.status === "done").length;
  const busy = items.some((item) => item.status === "uploading" || item.status === "pending");
  const kept = items.filter((item) => item.restored).length;

  return (
    <div className="mt-4">
      <p aria-live="polite" className="caption mb-3">
        {busy
          ? `Uploading… ${done} of ${items.length} kept`
          : kept === items.length && kept > 0
            ? `${kept} already kept for this memory`
            : `${done} of ${items.length} kept`}
      </p>

      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((item) => (
          <li
            key={item.localId}
            className="group relative aspect-square animate-pop overflow-hidden rounded-[var(--radius-sm)] bg-shade"
          >
            {item.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.previewUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-muted">
                {item.kind === "audio" ? (
                  <Mic size={18} strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <FileVideo size={18} strokeWidth={1.6} aria-hidden="true" />
                )}
                <span className="line-clamp-2 text-center text-[0.625rem] leading-tight">{item.name}</span>
              </div>
            )}

            {item.status === "uploading" && (
              <div className="absolute inset-x-0 bottom-0 h-1 bg-ink/15">
                <div
                  className="h-full bg-ink transition-[width] duration-300 ease-out"
                  style={{ width: `${Math.round(item.progress * 100)}%` }}
                />
              </div>
            )}

            {item.status === "failed" && (
              <button
                type="button"
                onClick={() => onRetry(item.localId)}
                className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-blush-soft/95 p-2 text-center"
              >
                <RotateCcw size={16} strokeWidth={1.7} aria-hidden="true" />
                <span className="text-[0.625rem] leading-tight">{item.error ?? "Try again"}</span>
              </button>
            )}

            {item.status !== "uploading" && (
              <button
                type="button"
                onClick={() => onRemove(item.localId)}
                aria-label={`Remove ${item.name}`}
                className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-paper opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
              >
                <X size={12} strokeWidth={2.2} aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
