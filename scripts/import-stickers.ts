import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

import { STICKER_NAMES, STICKER_LABELS, type StickerName } from "../src/lib/stickers";

/**
 * Brings a downloaded sticker set (Flaticon and the like) into public/stickers/.
 *
 * The app asks for a name, never a file, so the whole job is getting 33
 * arbitrarily-named downloads onto the 33 names in src/lib/stickers.ts. Doing
 * that by hand is where this goes wrong — one typo and a memory page renders a
 * broken image — so the matching is done here and written down in a map file
 * that survives the next re-download.
 *
 * Run with: npm run stickers:import -- ~/Downloads/stickers
 *           npm run stickers:import -- ~/Downloads/stickers --dry-run
 *
 * First pass guesses by filename and writes scripts/stickers.map.json. Correct
 * anything it got wrong in that file, fill in each author, and run it again —
 * the map always wins over a guess.
 */

const MAP_FILE = path.join(process.cwd(), "scripts", "stickers.map.json");
const OUT_DIR = path.join(process.cwd(), "public", "stickers");
const MANIFEST_FILE = path.join(process.cwd(), "src", "lib", "stickers.manifest.json");

/** PNG stickers land at this size — retina for the largest on-screen use. */
const PNG_SIZE = 256;

type MapEntry = {
  /** Filename inside the source folder. */
  source: string;
  /** Who drew it. The free Flaticon licence requires this be credited. */
  author?: string;
  /** Link back to the icon page, for the attribution file. */
  url?: string;
};

type StickerMap = Partial<Record<StickerName, MapEntry>>;

/**
 * What to look for in a downloaded filename, most telling word first.
 *
 * These double as search terms: if a sticker comes out unmatched, the first
 * entry in its list is what to type into Flaticon's search box.
 */
const ALIASES: Record<StickerName, string[]> = {
  "mood-happy": ["happy", "smiling sun", "sunshine", "joy"],
  "mood-emotional": ["crying heart", "tear", "cry", "emotional", "sad"],
  "mood-funny": ["laughing", "laugh", "funny", "lol"],
  "mood-difficult": ["rain cloud", "raining", "storm", "difficult"],
  "mood-special": ["sparkling heart", "sparkle", "shine", "special", "magic"],
  "first-smile": ["smile", "smiley", "grin"],
  "first-laugh": ["laughing face", "giggle", "chuckle"],
  "first-bath": ["rubber duck", "bathtub", "bath", "duck"],
  "naming-ceremony": ["talking drum", "drum", "ceremony", "djembe"],
  "first-night-home": ["house at night", "home night", "house", "home"],
  "first-tooth": ["tooth", "teeth", "dental", "molar"],
  "first-word": ["speech bubble", "speech", "talk", "chat"],
  "first-crawl": ["handprint", "crawling", "crawl", "palm"],
  "first-steps": ["baby shoes", "shoes", "footwear", "sneaker"],
  "first-haircut": ["scissors", "haircut", "barber", "hairdresser"],
  "first-birthday": ["birthday cake", "cake", "birthday"],
  "first-christmas": ["christmas tree", "christmas", "xmas", "tree"],
  "first-day-of-school": ["backpack", "school bag", "schoolbag", "school"],
  star: ["star"],
  heart: ["heart", "love"],
  sun: ["sun"],
  moon: ["moon", "crescent"],
  cloud: ["cloud"],
  rainbow: ["rainbow"],
  balloon: ["balloon"],
  flower: ["flower", "daisy", "blossom"],
  butterfly: ["butterfly"],
  "music-note": ["music note", "musical note", "music", "note"],
  bottle: ["baby bottle", "feeding bottle", "milk bottle", "bottle"],
  teddy: ["teddy bear", "teddy", "bear"],
  camera: ["camera", "photo"],
  footprint: ["footprint", "baby feet", "foot"],
  gift: ["gift", "present"],
  letter: ["envelope", "letter", "mail", "sealed letter"],
  box: ["keepsake box", "storage box", "archive box", "box"],
  pencil: ["pencil", "writing", "edit", "draft"],
};

/**
 * Turns "birthday-cake_837560 (1).svg" into "birthday cake", which is what the
 * aliases are written against. Flaticon numbers every download and the browser
 * adds its own suffix when a name repeats; neither says anything about what
 * the picture is.
 */
function slug(filename: string): string {
  return path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .replace(/\(\d+\)/g, " ")
    .replace(/\d+/g, " ")
    .replace(/[^a-z]+/g, " ")
    .trim();
}

/**
 * How well a downloaded file answers to a sticker name. Higher is better, 0 is
 * no relationship at all.
 *
 * An alias that is the whole filename beats one merely mentioned in it, and an
 * earlier alias beats a later one, so "heart.svg" goes to `heart` rather than
 * to `mood-emotional`, which also lists a heart but only as its third word.
 */
function score(sourceSlug: string, aliases: string[]): number {
  const words = sourceSlug.split(" ");
  for (const [index, alias] of aliases.entries()) {
    const rank = aliases.length - index;
    if (sourceSlug === alias) return 300 + rank;
    // A multi-word alias only counts as a phrase; a single word must stand
    // alone, so "note" doesn't quietly claim "notebook".
    if (alias.includes(" ")) {
      if (sourceSlug.includes(alias)) return 200 + rank;
    } else if (words.includes(alias)) {
      return 100 + rank;
    }
  }
  return 0;
}

/**
 * Pairs downloads to sticker names, best match first.
 *
 * Going in confidence order rather than walking the sticker list matters: it
 * lets a file that is unmistakably one thing claim its name before a weaker
 * guess can take it.
 */
function autoMatch(targets: StickerName[], sources: string[]): Map<StickerName, string> {
  const candidates: { target: StickerName; source: string; score: number }[] = [];
  for (const target of targets) {
    for (const source of sources) {
      const value = score(slug(source), ALIASES[target]);
      if (value > 0) candidates.push({ target, source, score: value });
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  const matched = new Map<StickerName, string>();
  const claimed = new Set<string>();
  for (const { target, source } of candidates) {
    if (matched.has(target) || claimed.has(source)) continue;
    matched.set(target, source);
    claimed.add(source);
  }
  return matched;
}

/**
 * Makes a downloaded SVG safe to serve at any size.
 *
 * Flaticon ships a fixed width and height, which pins the drawing to 512px and
 * ignores what <Sticker size> asks for. Dropping those leaves the viewBox to
 * do the scaling. A viewBox that isn't square is grown around its centre so a
 * sticker never arrives stretched.
 */
function normaliseSvg(contents: string): string {
  const svg = contents
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();

  const open = svg.match(/<svg\b[^>]*>/i);
  if (!open) throw new Error("no <svg> element");

  let tag = open[0];
  const width = Number(tag.match(/\bwidth\s*=\s*"([\d.]+)(?:px)?"/i)?.[1]);
  const height = Number(tag.match(/\bheight\s*=\s*"([\d.]+)(?:px)?"/i)?.[1]);

  let box = tag.match(/\bviewBox\s*=\s*"([^"]+)"/i)?.[1];
  if (!box && Number.isFinite(width) && Number.isFinite(height)) {
    box = `0 0 ${width} ${height}`;
  }
  if (!box) throw new Error("no viewBox and no width/height to infer one from");

  const [x, y, w, h] = box.trim().split(/[\s,]+/).map(Number);
  if (![x, y, w, h].every(Number.isFinite)) throw new Error(`unreadable viewBox "${box}"`);
  if (w !== h) {
    const side = Math.max(w, h);
    box = `${x - (side - w) / 2} ${y - (side - h) / 2} ${side} ${side}`;
  }

  tag = tag
    .replace(/\s\b(width|height)\s*=\s*"[^"]*"/gi, "")
    .replace(/\s\bviewBox\s*=\s*"[^"]*"/gi, "")
    .replace(/<svg\b/i, `<svg viewBox="${box}"`);
  if (!/\bxmlns\s*=/i.test(tag)) {
    tag = tag.replace(/<svg\b/i, `<svg xmlns="http://www.w3.org/2000/svg"`);
  }

  return `${svg.replace(open[0], tag)}\n`;
}

/** PNG stickers come in at wildly different sizes; even them out. */
async function importPng(from: string, to: string): Promise<void> {
  const { default: sharp } = await import("sharp");
  await sharp(from)
    .resize(PNG_SIZE, PNG_SIZE, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(to);
}

async function readMap(): Promise<StickerMap> {
  try {
    return JSON.parse(await readFile(MAP_FILE, "utf8")) as StickerMap;
  } catch {
    return {};
  }
}

/**
 * The credit line the free Flaticon licence asks for, kept next to the files it
 * covers so it can't drift out of date. Anything still missing an author is
 * listed as such rather than left silently blank.
 */
async function writeAttribution(map: StickerMap, files: Record<string, string>): Promise<void> {
  const rows = STICKER_NAMES.filter((name) => files[name]).map((name) => {
    const entry = map[name];
    const who = entry?.author?.trim();
    const credit = who ? (entry?.url ? `[${who}](${entry.url})` : who) : "**— needs an author —**";
    return `| \`${name}\` | ${STICKER_LABELS[name]} | ${credit} |`;
  });

  const missing = STICKER_NAMES.filter((name) => files[name] && !map[name]?.author?.trim());

  await writeFile(
    path.join(OUT_DIR, "ATTRIBUTION.md"),
    `# Sticker credits

The stickers in this folder are third-party artwork. Flaticon's free licence
requires the author be credited wherever they are used, so this file is
generated from \`scripts/stickers.map.json\` by \`npm run stickers:import\` —
edit the map, not this file.

${missing.length ? `> ${missing.length} sticker(s) still have no author recorded. Add them to the map and re-run.\n` : ""}
| Sticker | Shows | Author |
| --- | --- | --- |
${rows.join("\n")}
`,
    "utf8",
  );
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const sourceDir = args.find((arg) => !arg.startsWith("--"));

  if (!sourceDir) {
    console.error("Usage: npm run stickers:import -- <folder-of-downloads> [--dry-run]");
    process.exit(1);
  }

  const from = path.resolve(sourceDir);
  const entries = await readdir(from, { withFileTypes: true });
  const sources = entries
    .filter((entry) => entry.isFile() && /\.(svg|png)$/i.test(entry.name))
    .map((entry) => entry.name);

  if (sources.length === 0) {
    console.error(`No .svg or .png files in ${from}`);
    process.exit(1);
  }

  // The map is a decision already made by hand; only guess at what it leaves out.
  const map = await readMap();
  const resolved = new Map<StickerName, string>();
  for (const name of STICKER_NAMES) {
    const source = map[name]?.source;
    if (source && sources.includes(source)) resolved.set(name, source);
  }

  const guessed = autoMatch(
    STICKER_NAMES.filter((name) => !resolved.has(name)),
    sources.filter((source) => ![...resolved.values()].includes(source)),
  );
  for (const [name, source] of guessed) resolved.set(name, source);

  if (dryRun) {
    for (const name of STICKER_NAMES) {
      const source = resolved.get(name);
      const how = map[name]?.source === source ? "map" : "guess";
      console.log(source ? `  ${name.padEnd(22)} ← ${source}  (${how})` : `  ${name.padEnd(22)} ← —`);
    }
  }

  const files: Record<string, string> = {};
  const failed: { name: string; reason: string }[] = [];

  if (!dryRun) {
    await mkdir(OUT_DIR, { recursive: true });
    for (const [name, source] of resolved) {
      const extension = path.extname(source).toLowerCase() === ".png" ? ".png" : ".svg";
      const target = path.join(OUT_DIR, `${name}${extension}`);
      try {
        if (extension === ".png") {
          await importPng(path.join(from, source), target);
        } else {
          await writeFile(target, normaliseSvg(await readFile(path.join(from, source), "utf8")), "utf8");
        }
        files[name] = `${name}${extension}`;
      } catch (error) {
        failed.push({ name, reason: error instanceof Error ? error.message : String(error) });
      }
    }

    // Write the guesses down so the next run doesn't have to make them again,
    // and so a wrong one can be corrected in one obvious place.
    const merged: StickerMap = {};
    for (const name of STICKER_NAMES) {
      const source = resolved.get(name);
      if (source) merged[name] = { author: "", url: "", ...map[name], source };
    }
    await writeFile(MAP_FILE, `${JSON.stringify(merged, null, 2)}\n`, "utf8");
    await writeAttribution(merged, files);
    // stickerUrl() reads this, so a set that arrives as PNG needs no code change.
    // Written in STICKER_NAMES order rather than match order, so re-importing
    // the same set produces no diff.
    const manifest: Record<string, string> = {};
    for (const name of STICKER_NAMES) if (files[name]) manifest[name] = files[name];
    await writeFile(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  }

  const unmatched = STICKER_NAMES.filter((name) => !resolved.has(name));
  const spare = sources.filter((source) => ![...resolved.values()].includes(source));

  console.log(
    dryRun
      ? `\nWould import ${resolved.size}/${STICKER_NAMES.length} stickers.`
      : `\nImported ${Object.keys(files).length}/${STICKER_NAMES.length} stickers into public/stickers/`,
  );

  if (failed.length) {
    console.log(`\n${failed.length} file(s) could not be read:`);
    for (const { name, reason } of failed) console.log(`  ${name}: ${reason}`);
  }
  if (unmatched.length) {
    console.log(`\n${unmatched.length} sticker(s) still need a file. Search Flaticon for:`);
    for (const name of unmatched) console.log(`  ${name.padEnd(22)} "${ALIASES[name][0]}"`);
  }
  if (spare.length) {
    console.log(`\n${spare.length} download(s) went unused:`);
    for (const source of spare) console.log(`  ${source}`);
  }
  if (!dryRun && (unmatched.length || failed.length)) {
    console.log(`\nPair them up by hand in ${path.relative(process.cwd(), MAP_FILE)} and run again.`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
