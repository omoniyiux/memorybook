import { cn } from "@/lib/utils/cn";

const TONES = ["bg-peach-soft", "bg-sage-soft", "bg-sky-soft", "bg-honey-soft", "bg-blush-soft"];

/** Same name, same colour, every time. */
function toneFor(name: string) {
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return TONES[sum % TONES.length];
}

export function Avatar({
  name,
  src,
  size = 44,
  rounded = "full",
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  rounded?: "full" | "md";
  className?: string;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden",
        rounded === "full" ? "rounded-full" : "rounded-[var(--radius-md)]",
        src ? "bg-shade" : toneFor(name),
        className,
      )}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" aria-hidden="true" className="h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        <span
          className="font-display leading-none text-ink/70"
          style={{ fontSize: Math.max(12, Math.round(size * 0.42)) }}
          aria-hidden="true"
        >
          {initial}
        </span>
      )}
    </span>
  );
}
