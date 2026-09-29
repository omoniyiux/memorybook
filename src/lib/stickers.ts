import type { Mood } from "@/generated/prisma/enums";

import MANIFEST from "./stickers.manifest.json";

/**
 * Memorybook's sticker set.
 *
 * A scrapbook has stickers in it, and the person this archive is really for
 * can't read yet — a picture of a tooth says "first tooth" to a three-year-old
 * in a way the words never will. They are drawn in the app's own palette
 * (see scripts/build-stickers.ts) so a page stays warm rather than turning
 * into clip art.
 *
 * Swapping in a purchased set means pointing `npm run stickers:import` at the
 * folder of downloads; it does the naming. Nothing here needs to change.
 */
export const STICKER_NAMES = [
  // Moods
  "mood-happy",
  "mood-emotional",
  "mood-funny",
  "mood-difficult",
  "mood-special",
  // Firsts
  "first-smile",
  "first-laugh",
  "first-bath",
  "naming-ceremony",
  "first-night-home",
  "first-tooth",
  "first-word",
  "first-crawl",
  "first-steps",
  "first-haircut",
  "first-birthday",
  "first-christmas",
  "first-day-of-school",
  // Decoration
  "star",
  "heart",
  "sun",
  "moon",
  "cloud",
  "rainbow",
  "balloon",
  "flower",
  "butterfly",
  "music-note",
  "bottle",
  "teddy",
  "camera",
  "footprint",
  "gift",
  "letter",
  "box",
  "pencil",
] as const;

export type StickerName = (typeof STICKER_NAMES)[number];

const NAME_SET = new Set<string>(STICKER_NAMES);

export function isStickerName(value: string): value is StickerName {
  return NAME_SET.has(value);
}

/**
 * A bought set doesn't always arrive as SVG — Flaticon's free tier hands over
 * PNG — so the extension is looked up rather than assumed. The manifest is
 * written by `npm run stickers:import`; the fallback covers the drawn set.
 */
export function stickerUrl(name: StickerName): string {
  return `/stickers/${(MANIFEST as Record<string, string>)[name] ?? `${name}.svg`}`;
}

/**
 * Every sticker has a plain label. It becomes the alt text, and it is what a
 * screen reader says — "a rainbow", not "rainbow.svg".
 */
export const STICKER_LABELS: Record<StickerName, string> = {
  "mood-happy": "a happy sun",
  "mood-emotional": "a heart with a tear",
  "mood-funny": "a laughing face",
  "mood-difficult": "a rain cloud",
  "mood-special": "a sparkling heart",
  "first-smile": "a smiling face",
  "first-laugh": "a laughing face",
  "first-bath": "a duck in a bath",
  "naming-ceremony": "a talking drum",
  "first-night-home": "a house at night",
  "first-tooth": "a tooth",
  "first-word": "a speech bubble",
  "first-crawl": "two handprints",
  "first-steps": "a pair of little shoes",
  "first-haircut": "a pair of scissors",
  "first-birthday": "a birthday cake",
  "first-christmas": "a Christmas tree",
  "first-day-of-school": "a school backpack",
  star: "a star",
  heart: "a heart",
  sun: "the sun",
  moon: "the moon",
  cloud: "a cloud",
  rainbow: "a rainbow",
  balloon: "a balloon",
  flower: "a flower",
  butterfly: "a butterfly",
  "music-note": "a music note",
  bottle: "a baby's bottle",
  teddy: "a teddy bear",
  camera: "a camera",
  footprint: "a little footprint",
  gift: "a wrapped present",
  letter: "a sealed letter",
  box: "a keepsake box",
  pencil: "a pencil",
};

/** The sticker that stands for each mood. */
export const MOOD_STICKER: Record<Mood, StickerName> = {
  HAPPY: "mood-happy",
  EMOTIONAL: "mood-emotional",
  FUNNY: "mood-funny",
  DIFFICULT: "mood-difficult",
  SPECIAL: "mood-special",
};

/** The sticker for each suggested first. Anything else gets a star. */
const MILESTONE_STICKER: Record<string, StickerName> = {
  "first-smile": "first-smile",
  "first-laugh": "first-laugh",
  "first-bath": "first-bath",
  "naming-ceremony": "naming-ceremony",
  "first-night-home": "first-night-home",
  "first-tooth": "first-tooth",
  "first-word": "first-word",
  "first-crawl": "first-crawl",
  "first-steps": "first-steps",
  "first-haircut": "first-haircut",
  "first-birthday": "first-birthday",
  "first-christmas": "first-christmas",
  "first-day-of-school": "first-day-of-school",
};

export function milestoneSticker(key: string | null): StickerName {
  return (key && MILESTONE_STICKER[key]) || "star";
}

/** What the picker shows, grouped so it isn't one long wall. */
export const STICKER_GROUPS: { label: string; stickers: StickerName[] }[] = [
  {
    label: "Favourites",
    stickers: ["heart", "star", "sun", "rainbow", "balloon", "gift", "teddy", "flower"],
  },
  {
    label: "Firsts",
    stickers: [
      "first-smile",
      "first-laugh",
      "first-tooth",
      "first-steps",
      "first-crawl",
      "first-word",
      "first-birthday",
      "first-bath",
      "naming-ceremony",
      "first-haircut",
      "first-day-of-school",
      "first-christmas",
      "first-night-home",
    ],
  },
  {
    label: "Everything else",
    stickers: ["moon", "cloud", "butterfly", "music-note", "bottle", "camera", "footprint"],
  },
];

/** The most a single memory can carry, so a page stays readable. */
export const MAX_STICKERS_PER_MEMORY = 6;

/** Keeps only real sticker names, without duplicates, within the limit. */
export function sanitiseStickers(values: string[]): StickerName[] {
  const seen = new Set<StickerName>();
  for (const value of values) {
    if (isStickerName(value)) seen.add(value);
    if (seen.size >= MAX_STICKERS_PER_MEMORY) break;
  }
  return [...seen];
}
