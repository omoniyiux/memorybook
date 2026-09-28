import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

/**
 * Draws the app icon.
 *
 * Same hand as the stickers: the paper ground, an ink mark, one accent. It is
 * a book with a photograph tucked into it, which is what this is. Generated
 * rather than committed as binaries so it can be redrawn in one place.
 *
 *   npm run build:icons
 */
const PAPER = "#FAF9F6";
const INK = "#181716";
const PEACH = "#DFAF8F";
const SAGE = "#A8B5A0";

/** `inset` leaves room for the circular crop Android applies to maskables. */
function icon(inset: number): string {
  const s = 512;
  const pad = s * inset;
  const w = s - pad * 2;

  // A kept book with a photograph tucked into it — closed, portrait, the way
  // a book actually sits on a shelf. The photo leans out of the top because
  // that is the whole product: pictures put somewhere on purpose.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${PAPER}"/>
  <g transform="translate(${pad} ${pad}) scale(${w / s})">
    <g transform="rotate(-9 256 190)">
      <rect x="176" y="86" width="164" height="132" rx="12" fill="${PAPER}" stroke="${INK}" stroke-width="10"/>
      <circle cx="216" cy="126" r="16" fill="${PEACH}"/>
      <path d="M190 190l44-46 32 34 26-22 34 34Z" fill="${SAGE}"/>
    </g>
    <rect x="108" y="176" width="296" height="240" rx="26" fill="${INK}"/>
    <rect x="140" y="176" width="232" height="240" rx="16" fill="${PAPER}"/>
    <rect x="140" y="176" width="9" height="240" fill="${INK}" opacity="0.1"/>
    <rect x="176" y="254" width="140" height="14" rx="7" fill="${INK}" opacity="0.16"/>
    <rect x="176" y="292" width="102" height="14" rx="7" fill="${INK}" opacity="0.12"/>
    <path d="M300 176h44v106l-22-21-22 21Z" fill="${PEACH}"/>
  </g>
</svg>`;
}

async function main() {
  const out = path.join(process.cwd(), "public");
  await mkdir(out, { recursive: true });

  const standard = icon(0);
  const maskable = icon(0.12);

  await writeFile(path.join(out, "icon.svg"), standard, "utf8");
  await sharp(Buffer.from(standard)).resize(192, 192).png().toFile(path.join(out, "icon-192.png"));
  await sharp(Buffer.from(standard)).resize(512, 512).png().toFile(path.join(out, "icon-512.png"));
  await sharp(Buffer.from(standard)).resize(180, 180).png().toFile(path.join(out, "apple-icon.png"));
  await sharp(Buffer.from(maskable)).resize(512, 512).png().toFile(path.join(out, "icon-maskable.png"));

  console.log("Drew the app icon into public/");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
