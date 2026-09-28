import { cn } from "@/lib/utils/cn";

type Tone = "neutral" | "peach" | "sage" | "sky" | "honey" | "blush";

const TONES: Record<Tone, string> = {
  neutral: "bg-shade text-muted",
  peach: "bg-peach-soft text-ink",
  sage: "bg-sage-soft text-ink",
  sky: "bg-sky-soft text-ink",
  honey: "bg-honey-soft text-ink",
  blush: "bg-blush-soft text-ink",
};

export function Pill({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
