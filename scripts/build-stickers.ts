import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";

/**
 * Draws Memorybook's sticker set.
 *
 * They are generated from one file so the whole set stays a family: the same
 * palette, the same 64×64 canvas, the same soft geometry. Flat shapes, no
 * gradients, no outlines thinner than the eye can see at 28px — a sticker has
 * to read as a smile or a tooth at the size of a fingernail, on a phone, to a
 * three-year-old.
 *
 * Run with: npm run build:stickers
 *
 * To use a purchased set instead (Flaticon and the like), drop the SVGs into
 * public/stickers/ under these same names and leave this script alone. The
 * app only ever asks for a name.
 */

// The app's palette, with a little more saturation than the interface uses —
// stickers are allowed to be the loud thing on a quiet page.
const C = {
  ink: "#181716",
  line: "#6F6A64",
  cream: "#FBF7F0",
  white: "#FFFFFF",

  peach: "#DFAF8F",
  peachDeep: "#C68B66",
  sage: "#A8B5A0",
  sageDeep: "#7E8F76",
  sky: "#A9BBC8",
  skyDeep: "#7E94A6",
  honey: "#E8D39A",
  honeyDeep: "#D4B463",
  blush: "#D8A8AE",
  blushDeep: "#C07F89",
  brown: "#8B6A52",
  leaf: "#9BB894",
};

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">\n${body.trim()}\n</svg>\n`;

/** A face, which several stickers are built from. */
function face(fill: string, mouth: string, extras = "") {
  return `
  <circle cx="32" cy="32" r="26" fill="${fill}"/>
  <circle cx="23" cy="27" r="3.4" fill="${C.ink}"/>
  <circle cx="41" cy="27" r="3.4" fill="${C.ink}"/>
  ${mouth}
  ${extras}`;
}

const STICKERS: Record<string, string> = {
  // ─── Moods ──────────────────────────────────────────────────────────────
  "mood-happy": svg(`
  <circle cx="32" cy="32" r="20" fill="${C.honey}"/>
  ${[0, 45, 90, 135, 180, 225, 270, 315]
    .map(
      (a) =>
        `<rect x="30.5" y="2" width="3" height="8" rx="1.5" fill="${C.honeyDeep}" transform="rotate(${a} 32 32)"/>`,
    )
    .join("\n  ")}
  <circle cx="25.5" cy="29" r="2.6" fill="${C.ink}"/>
  <circle cx="38.5" cy="29" r="2.6" fill="${C.ink}"/>
  <path d="M24 37c2.6 3.4 5.4 5 8 5s5.4-1.6 8-5" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/>`),

  "mood-emotional": svg(`
  <path d="M32 54S8 39.5 8 24.5C8 16 14.6 10 22 10c4.6 0 8.4 2.6 10 5.8C33.6 12.6 37.4 10 42 10c7.4 0 14 6 14 14.5C56 39.5 32 54 32 54Z" fill="${C.sky}"/>
  <path d="M32 54S8 39.5 8 24.5" stroke="${C.skyDeep}" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="24" cy="26" r="2.4" fill="${C.ink}"/>
  <circle cx="40" cy="26" r="2.4" fill="${C.ink}"/>
  <path d="M27 34c1.6 1.8 3.2 2.6 5 2.6s3.4-.8 5-2.6" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M46 34c1.6 2.4 2.6 4 2.6 5.4a2.6 2.6 0 0 1-5.2 0c0-1.4 1-3 2.6-5.4Z" fill="${C.skyDeep}"/>`),

  "mood-funny": svg(
    face(
      C.peach,
      `<path d="M20 34h24c0 7-5.4 12-12 12s-12-5-12-12Z" fill="${C.ink}"/>
  <path d="M24 40h16c-1.6 3.6-4.6 6-8 6s-6.4-2.4-8-6Z" fill="${C.blush}"/>`,
      `<path d="M15 30c-2 2.6-3.2 4.6-3.2 6a3.2 3.2 0 0 0 6.4 0c0-1.4-1.2-3.4-3.2-6Z" fill="${C.sky}"/>
  <path d="M49 30c-2 2.6-3.2 4.6-3.2 6a3.2 3.2 0 0 0 6.4 0c0-1.4-1.2-3.4-3.2-6Z" fill="${C.sky}"/>`,
    ),
  ),

  "mood-difficult": svg(`
  <path d="M18 40a11 11 0 0 1-1.4-21.9A14 14 0 0 1 43 15.4 10 10 0 0 1 46 40H18Z" fill="${C.sage}"/>
  <path d="M22 46c1.6 2.6 2.6 4.4 2.6 5.6a2.6 2.6 0 1 1-5.2 0c0-1.2 1-3 2.6-5.6Z" fill="${C.skyDeep}"/>
  <path d="M32 50c1.6 2.6 2.6 4.4 2.6 5.6a2.6 2.6 0 1 1-5.2 0c0-1.2 1-3 2.6-5.6Z" fill="${C.skyDeep}"/>
  <path d="M42 46c1.6 2.6 2.6 4.4 2.6 5.6a2.6 2.6 0 1 1-5.2 0c0-1.2 1-3 2.6-5.6Z" fill="${C.skyDeep}"/>
  <circle cx="26" cy="28" r="2.4" fill="${C.ink}"/>
  <circle cx="39" cy="28" r="2.4" fill="${C.ink}"/>
  <path d="M27 36c1.6-1.8 3.2-2.6 5-2.6s3.4.8 5 2.6" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>`),

  "mood-special": svg(`
  <path d="M32 55S7 40 7 24.8C7 16 13.8 9.8 21.4 9.8c4.7 0 8.6 2.7 10.6 6 2-3.3 5.9-6 10.6-6C50.2 9.8 57 16 57 24.8 57 40 32 55 32 55Z" fill="${C.blush}"/>
  <path d="M21 20c.9 3.2 1.6 3.9 4.8 4.8-3.2.9-3.9 1.6-4.8 4.8-.9-3.2-1.6-3.9-4.8-4.8 3.2-.9 3.9-1.6 4.8-4.8Z" fill="${C.cream}"/>
  <path d="M43 27c.6 2.2 1.1 2.7 3.3 3.3-2.2.6-2.7 1.1-3.3 3.3-.6-2.2-1.1-2.7-3.3-3.3 2.2-.6 2.7-1.1 3.3-3.3Z" fill="${C.cream}"/>`),

  // ─── Firsts ─────────────────────────────────────────────────────────────
  "first-smile": svg(
    face(
      C.honey,
      `<path d="M22 36c2.8 4.2 6 6.2 10 6.2s7.2-2 10-6.2" stroke="${C.ink}" stroke-width="3.2" stroke-linecap="round"/>`,
      `<circle cx="17" cy="36" r="4" fill="${C.blush}" opacity=".7"/>
  <circle cx="47" cy="36" r="4" fill="${C.blush}" opacity=".7"/>`,
    ),
  ),

  "first-laugh": svg(
    face(
      C.peach,
      `<path d="M19 33h26c0 7.7-5.8 13.4-13 13.4S19 40.7 19 33Z" fill="${C.ink}"/>
  <path d="M24 40h16c-1.8 3.2-4.6 5.2-8 5.2S25.8 43.2 24 40Z" fill="${C.blush}"/>`,
      `<path d="M14 24c2.4-2 5-2.4 7.4-1.2" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M50 24c-2.4-2-5-2.4-7.4-1.2" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round"/>`,
    ).replace(`<circle cx="23" cy="27" r="3.4" fill="${C.ink}"/>`, "").replace(`<circle cx="41" cy="27" r="3.4" fill="${C.ink}"/>`, ""),
  ),

  "first-bath": svg(`
  <path d="M8 34h48v6a14 14 0 0 1-14 14H22A14 14 0 0 1 8 40v-6Z" fill="${C.sky}"/>
  <rect x="5" y="30" width="54" height="6" rx="3" fill="${C.skyDeep}"/>
  <ellipse cx="32" cy="22" rx="11" ry="9" fill="${C.honey}"/>
  <circle cx="24" cy="16" r="6.5" fill="${C.honey}"/>
  <path d="M18 16h-5.5a1.6 1.6 0 0 0 0 3.2H18V16Z" fill="${C.peachDeep}"/>
  <circle cx="22" cy="14.5" r="1.7" fill="${C.ink}"/>
  <circle cx="14" cy="24" r="4" fill="${C.cream}" opacity=".9"/>
  <circle cx="50" cy="22" r="5" fill="${C.cream}" opacity=".9"/>
  <circle cx="44" cy="13" r="3" fill="${C.cream}" opacity=".9"/>`),

  "naming-ceremony": svg(`
  <path d="M20 16h24l6 32H14l6-32Z" fill="${C.peach}"/>
  <rect x="16" y="11" width="32" height="8" rx="4" fill="${C.brown}"/>
  <rect x="12" y="44" width="40" height="8" rx="4" fill="${C.brown}"/>
  <path d="M22 20l-4 24M42 20l4 24M30 19l-2 26M34 19l2 26" stroke="${C.honey}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M52 8c.8 2.8 1.4 3.4 4.2 4.2-2.8.8-3.4 1.4-4.2 4.2-.8-2.8-1.4-3.4-4.2-4.2 2.8-.8 3.4-1.4 4.2-4.2Z" fill="${C.honeyDeep}"/>
  <path d="M10 6c.6 2 1 2.4 3 3-2 .6-2.4 1-3 3-.6-2-1-2.4-3-3 2-.6 2.4-1 3-3Z" fill="${C.honeyDeep}"/>`),

  "first-night-home": svg(`
  <path d="M32 8l24 18v28a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V26L32 8Z" fill="${C.peach}"/>
  <path d="M32 6.2 58.6 26a2.6 2.6 0 1 1-3.2 4.2L32 12.8 8.6 30.2A2.6 2.6 0 0 1 5.4 26L32 6.2Z" fill="${C.peachDeep}"/>
  <rect x="25" y="38" width="14" height="20" rx="3" fill="${C.brown}"/>
  <circle cx="44" cy="20" r="5.6" fill="${C.honey}"/>
  <circle cx="41.4" cy="18" r="4.6" fill="${C.peach}"/>`),

  "first-tooth": svg(`
  <path d="M32 9c10 0 18 5.6 18 14 0 6.6-2.6 10.6-4.6 17.6C43.6 46.6 42 55 38 55c-3.4 0-3.4-9-6-9s-2.6 9-6 9c-4 0-5.6-8.4-7.4-14.4C16.6 33.6 14 29.6 14 23c0-8.4 8-14 18-14Z" fill="${C.white}"/>
  <path d="M32 9c10 0 18 5.6 18 14 0 6.6-2.6 10.6-4.6 17.6C43.6 46.6 42 55 38 55c-3.4 0-3.4-9-6-9s-2.6 9-6 9c-4 0-5.6-8.4-7.4-14.4C16.6 33.6 14 29.6 14 23c0-8.4 8-14 18-14Z" stroke="${C.sky}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M23 20c1.8-2.6 4.6-4 8-4" stroke="${C.sky}" stroke-width="2.6" stroke-linecap="round"/>`),

  "first-word": svg(`
  <path d="M12 12h40a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H30l-12 10v-10h-6a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6Z" fill="${C.sage}"/>
  <circle cx="23" cy="28" r="3.4" fill="${C.cream}"/>
  <circle cx="33" cy="28" r="3.4" fill="${C.cream}"/>
  <circle cx="43" cy="28" r="3.4" fill="${C.cream}"/>`),

  "first-crawl": svg(`
  <ellipse cx="21" cy="38" rx="9" ry="11" fill="${C.peach}" transform="rotate(-14 21 38)"/>
  <circle cx="14" cy="21" r="4" fill="${C.peach}"/>
  <circle cx="21" cy="17.5" r="4" fill="${C.peach}"/>
  <circle cx="28" cy="19" r="4" fill="${C.peach}"/>
  <ellipse cx="45" cy="42" rx="9" ry="11" fill="${C.blush}" transform="rotate(10 45 42)"/>
  <circle cx="39" cy="26" r="4" fill="${C.blush}"/>
  <circle cx="46" cy="23" r="4" fill="${C.blush}"/>
  <circle cx="53" cy="26" r="4" fill="${C.blush}"/>`),

  "first-steps": svg(`
  <path d="M12 30c0-5 3.4-8 7.5-8 4.6 0 6.5 3.4 9.5 6.6 2 2.2 4 3.4 4 6.4v3a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V30Z" fill="${C.sky}"/>
  <rect x="10" y="40" width="25" height="6" rx="3" fill="${C.skyDeep}"/>
  <path d="M15 27c3 .6 5.6 2.4 7.6 5" stroke="${C.cream}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M35 40c0-5 3.4-8 7.5-8 4.6 0 6.5 3.4 9.5 6.6 2 2.2 4 3.4 4 6.4v3a4 4 0 0 1-4 4H39a4 4 0 0 1-4-4V40Z" fill="${C.blush}"/>
  <rect x="33" y="50" width="25" height="6" rx="3" fill="${C.blushDeep}"/>
  <path d="M38 37c3 .6 5.6 2.4 7.6 5" stroke="${C.cream}" stroke-width="2.4" stroke-linecap="round"/>
`),

  "first-haircut": svg(`
  <path d="M22 14l22 26M42 14L20 40" stroke="${C.skyDeep}" stroke-width="4" stroke-linecap="round"/>
  <circle cx="20" cy="47" r="8" stroke="${C.sky}" stroke-width="4.4" fill="none"/>
  <circle cx="44" cy="47" r="8" stroke="${C.sky}" stroke-width="4.4" fill="none"/>
  <circle cx="32" cy="30" r="3" fill="${C.skyDeep}"/>
  <path d="M50 12c3 3 4 6 3 9" stroke="${C.honeyDeep}" stroke-width="3" stroke-linecap="round"/>
  <path d="M56 18c1 3 .6 6-1 8" stroke="${C.honeyDeep}" stroke-width="3" stroke-linecap="round"/>`),

  "first-birthday": svg(`
  <rect x="10" y="34" width="44" height="20" rx="5" fill="${C.blush}"/>
  <rect x="10" y="28" width="44" height="10" rx="5" fill="${C.cream}"/>
  <path d="M15 30c3 0 3 3.6 6 3.6s3-3.6 6-3.6 3 3.6 6 3.6 3-3.6 6-3.6 3 3.6 6 3.6 3-3.6 6-3.6" stroke="${C.peach}" stroke-width="2.6" stroke-linecap="round"/>
  <rect x="29.5" y="14" width="5" height="14" rx="2.5" fill="${C.sky}"/>
  <path d="M32 5c3.2 3.4 4.6 5.6 4.6 7.4a4.6 4.6 0 0 1-9.2 0c0-1.8 1.4-4 4.6-7.4Z" fill="${C.honey}"/>
  <circle cx="20" cy="44" r="2.4" fill="${C.honey}"/>
  <circle cx="32" cy="47" r="2.4" fill="${C.honey}"/>
  <circle cx="44" cy="44" r="2.4" fill="${C.honey}"/>`),

  "first-christmas": svg(`
  <path d="M32 6l10 14H22L32 6Z" fill="${C.leaf}"/>
  <path d="M32 17l13 17H19l13-17Z" fill="${C.sage}"/>
  <path d="M32 29l16 20H16l16-20Z" fill="${C.leaf}"/>
  <rect x="28" y="49" width="8" height="9" rx="2" fill="${C.brown}"/>
  <circle cx="26" cy="38" r="2.6" fill="${C.blush}"/>
  <circle cx="38" cy="42" r="2.6" fill="${C.honey}"/>
  <circle cx="32" cy="25" r="2.4" fill="${C.honey}"/>
  <path d="M32 2c.9 3.3 1.6 4 4.9 4.9-3.3.9-4 1.6-4.9 4.9-.9-3.3-1.6-4-4.9-4.9 3.3-.9 4-1.6 4.9-4.9Z" fill="${C.honeyDeep}"/>`),

  "first-day-of-school": svg(`
  <path d="M18 24c0-2 1.6-3.6 3.6-3.6S25 22 25 24v6" stroke="${C.skyDeep}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M46 24c0-2-1.6-3.6-3.6-3.6S39 22 39 24v6" stroke="${C.skyDeep}" stroke-width="3.6" stroke-linecap="round"/>
  <rect x="12" y="24" width="40" height="32" rx="9" fill="${C.sky}"/>
  <path d="M12 33a9 9 0 0 1 9-9h22a9 9 0 0 1 9 9v2a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7v-2Z" fill="${C.skyDeep}"/>
  <rect x="22" y="44" width="20" height="12" rx="4" fill="${C.cream}"/>
  <rect x="28" y="38" width="8" height="8" rx="3" fill="${C.honeyDeep}"/>
  <path d="M27 14h10v8h-10z" fill="${C.blush}"/>
  <path d="M25 12h14l-2 4H27l-2-4Z" fill="${C.blushDeep}"/>
`),

  // ─── Decoration ─────────────────────────────────────────────────────────
  star: svg(`
  <path d="M32 5l7.6 17.4L58.4 24.2 44.2 36.8l4.1 18.4L32 45.6 15.7 55.2l4.1-18.4L5.6 24.2l18.8-1.8L32 5Z" fill="${C.honey}"/>`),

  heart: svg(`
  <path d="M32 55S7 40 7 24.8C7 16 13.8 9.8 21.4 9.8c4.7 0 8.6 2.7 10.6 6 2-3.3 5.9-6 10.6-6C50.2 9.8 57 16 57 24.8 57 40 32 55 32 55Z" fill="${C.blush}"/>`),

  sun: svg(`
  <circle cx="32" cy="32" r="16" fill="${C.honey}"/>
  ${[0, 45, 90, 135, 180, 225, 270, 315]
    .map(
      (a) =>
        `<rect x="30.5" y="4" width="3" height="9" rx="1.5" fill="${C.honeyDeep}" transform="rotate(${a} 32 32)"/>`,
    )
    .join("\n  ")}`),

  moon: svg(`
  <path d="M42 7a26 26 0 1 0 0 50 22 22 0 1 1 0-50Z" fill="${C.honey}"/>
  <circle cx="50" cy="16" r="2.6" fill="${C.honeyDeep}"/>
  <circle cx="54" cy="26" r="1.8" fill="${C.honeyDeep}"/>`),

  cloud: svg(`
  <path d="M19 46a12 12 0 0 1-1.6-23.9A15 15 0 0 1 45.6 19 11 11 0 0 1 47 46H19Z" fill="${C.sky}"/>`),

  rainbow: svg(`
  <path d="M6 48a26 26 0 0 1 52 0" stroke="${C.blush}" stroke-width="7" stroke-linecap="round"/>
  <path d="M13 48a19 19 0 0 1 38 0" stroke="${C.honey}" stroke-width="7" stroke-linecap="round"/>
  <path d="M20 48a12 12 0 0 1 24 0" stroke="${C.sage}" stroke-width="7" stroke-linecap="round"/>`),

  balloon: svg(`
  <ellipse cx="32" cy="25" rx="16" ry="19" fill="${C.blush}"/>
  <path d="M28 42h8l-4 5-4-5Z" fill="${C.blushDeep}"/>
  <path d="M32 47c0 6-6 6-6 11" stroke="${C.line}" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="25" cy="18" rx="4" ry="6" fill="${C.cream}" opacity=".55" transform="rotate(-20 25 18)"/>`),

  flower: svg(`
  ${[0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx="32" cy="17" rx="8" ry="11" fill="${C.blush}" transform="rotate(${a} 32 30)"/>`)
    .join("\n  ")}
  <circle cx="32" cy="30" r="7.5" fill="${C.honey}"/>
  <path d="M32 38v18" stroke="${C.sageDeep}" stroke-width="3" stroke-linecap="round"/>
  <path d="M32 47c-5 0-8-2-9-6 5-1 8 1 9 6Z" fill="${C.sage}"/>`),

  butterfly: svg(`
  <ellipse cx="19" cy="23" rx="12" ry="10" fill="${C.sky}" transform="rotate(-24 19 23)"/>
  <ellipse cx="45" cy="23" rx="12" ry="10" fill="${C.sky}" transform="rotate(24 45 23)"/>
  <ellipse cx="21" cy="41" rx="9.5" ry="8" fill="${C.skyDeep}" transform="rotate(-14 21 41)"/>
  <ellipse cx="43" cy="41" rx="9.5" ry="8" fill="${C.skyDeep}" transform="rotate(14 43 41)"/>
  <rect x="29.5" y="18" width="5" height="30" rx="2.5" fill="${C.brown}"/>
  <path d="M31 18c-2-4-5-6-8-6M33 18c2-4 5-6 8-6" stroke="${C.brown}" stroke-width="2.4" stroke-linecap="round"/>`),

  "music-note": svg(`
  <rect x="28" y="10" width="4.5" height="34" rx="2.2" fill="${C.sageDeep}"/>
  <ellipse cx="22" cy="45" rx="10" ry="8" fill="${C.sage}" transform="rotate(-18 22 45)"/>
  <path d="M30 11c8 2 14 5 14 11 0-8-6-12-14-14v3Z" fill="${C.sageDeep}"/>`),

  bottle: svg(`
  <rect x="22" y="6" width="20" height="8" rx="3" fill="${C.blushDeep}"/>
  <path d="M26 14h12l2 6H24l2-6Z" fill="${C.blush}"/>
  <rect x="20" y="20" width="24" height="38" rx="10" fill="${C.cream}" stroke="${C.sky}" stroke-width="2.6"/>
  <path d="M20 36h24v12a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10V36Z" fill="${C.honey}"/>
  <path d="M26 26h6" stroke="${C.sky}" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M26 32h6" stroke="${C.sky}" stroke-width="2.4" stroke-linecap="round"/>`),

  teddy: svg(`
  <circle cx="15" cy="17" r="8" fill="${C.peachDeep}"/>
  <circle cx="49" cy="17" r="8" fill="${C.peachDeep}"/>
  <circle cx="15" cy="17" r="4" fill="${C.blush}"/>
  <circle cx="49" cy="17" r="4" fill="${C.blush}"/>
  <circle cx="32" cy="34" r="21" fill="${C.peach}"/>
  <ellipse cx="32" cy="42" rx="11" ry="9" fill="${C.cream}"/>
  <circle cx="24" cy="30" r="3" fill="${C.ink}"/>
  <circle cx="40" cy="30" r="3" fill="${C.ink}"/>
  <ellipse cx="32" cy="38" rx="3.4" ry="2.6" fill="${C.ink}"/>
  <path d="M32 41c-1.6 2.6-3.4 3.4-5.4 2.6M32 41c1.6 2.6 3.4 3.4 5.4 2.6" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`),

  camera: svg(`
  <rect x="6" y="18" width="52" height="36" rx="8" fill="${C.sage}"/>
  <path d="M24 18l3-5h10l3 5H24Z" fill="${C.sageDeep}"/>
  <circle cx="32" cy="36" r="12" fill="${C.cream}"/>
  <circle cx="32" cy="36" r="7" fill="${C.sky}"/>
  <circle cx="49" cy="26" r="2.6" fill="${C.honey}"/>`),

  footprint: svg(`
  <ellipse cx="32" cy="38" rx="13" ry="16" fill="${C.peach}"/>
  <circle cx="20" cy="20" r="4.4" fill="${C.peach}"/>
  <circle cx="29" cy="15" r="4.8" fill="${C.peach}"/>
  <circle cx="39" cy="16" r="4.4" fill="${C.peach}"/>
  <circle cx="47" cy="22" r="3.8" fill="${C.peach}"/>`),

  gift: svg(`
  <rect x="8" y="26" width="48" height="30" rx="5" fill="${C.sky}"/>
  <rect x="5" y="18" width="54" height="11" rx="4" fill="${C.skyDeep}"/>
  <rect x="27" y="18" width="10" height="38" fill="${C.honey}"/>
  <path d="M32 18c-4-2-11-3-11-7a5 5 0 0 1 11 2 5 5 0 0 1 11-2c0 4-7 5-11 7Z" fill="${C.honeyDeep}"/>`),

  letter: svg(`
  <rect x="6" y="15" width="52" height="34" rx="5" fill="${C.cream}"/>
  <path d="M6 20a5 5 0 0 1 5-5h42a5 5 0 0 1 5 5L32 37Z" fill="${C.blush}"/>
  <path d="M6 20 32 37 58 20" stroke="${C.blushDeep}" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="14" y="41" width="20" height="3" rx="1.5" fill="${C.line}" opacity="0.35"/>`),

  box: svg(`
  <path d="M8 24h48v27a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5Z" fill="${C.peach}"/>
  <rect x="5" y="14" width="54" height="12" rx="4" fill="${C.peachDeep}"/>
  <rect x="25" y="33" width="14" height="4" rx="2" fill="${C.cream}"/>`),

  pencil: svg(`
  <path d="M16 48l4-12 26-26a6 6 0 0 1 8 8L28 44Z" fill="${C.honey}"/>
  <path d="M46 10a6 6 0 0 1 8 8l-4 4-8-8Z" fill="${C.honeyDeep}"/>
  <path d="M16 48l4-12 8 8Z" fill="${C.cream}"/>
  <rect x="12" y="53" width="40" height="3.5" rx="1.75" fill="${C.line}" opacity="0.3"/>`),
};

async function main() {
  const out = path.join(process.cwd(), "public", "stickers");
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });

  for (const [name, contents] of Object.entries(STICKERS)) {
    await writeFile(path.join(out, `${name}.svg`), contents, "utf8");
  }

  console.log(`Drew ${Object.keys(STICKERS).length} stickers into public/stickers/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
