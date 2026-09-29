import type { Mood } from "@/generated/prisma/enums";

/**
 * A childhood isn't only the happy days. Difficult is offered with the same
 * weight as the rest, because the hard nights are part of the story too.
 */
export const MOODS: { value: Mood; emoji: string; label: string; tone: "honey" | "sky" | "peach" | "sage" | "blush" }[] = [
  { value: "HAPPY", emoji: "😊", label: "Happy", tone: "honey" },
  { value: "EMOTIONAL", emoji: "🥹", label: "Emotional", tone: "sky" },
  { value: "FUNNY", emoji: "😂", label: "Funny", tone: "peach" },
  { value: "DIFFICULT", emoji: "😢", label: "Difficult", tone: "sage" },
  { value: "SPECIAL", emoji: "❤️", label: "Special", tone: "blush" },
];

export function moodMeta(mood: Mood | null) {
  if (!mood) return null;
  return MOODS.find((entry) => entry.value === mood) ?? null;
}
