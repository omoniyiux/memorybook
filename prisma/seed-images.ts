import sharp from "sharp";

/**
 * Stand-in imagery for development.
 *
 * These are soft, warm abstractions rather than stock photographs of real
 * children — a family archive seeded with strangers' babies would be a
 * strange thing to look at, and photographs of children are not ours to
 * scatter through a demo. They're the right shapes and the right colours, so
 * layout, thumbnails and the viewer can all be judged honestly.
 */
const PALETTES: [string, string][] = [
  ["#dfaf8f", "#f7ebe1"],
  ["#a8b5a0", "#eaeee7"],
  ["#a9bbc8", "#e9eef2"],
  ["#e8d39a", "#f8f1dd"],
  ["#d8a8ae", "#f5e8ea"],
  ["#c9b8a8", "#f2ece4"],
];

export async function placeholderImage(seed: number, width: number, height: number): Promise<Buffer> {
  const [from, to] = PALETTES[seed % PALETTES.length]!;
  const angle = (seed * 37) % 360;
  const cx = 30 + ((seed * 17) % 40);
  const cy = 25 + ((seed * 23) % 50);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="bg" gradientTransform="rotate(${angle} 0.5 0.5)">
          <stop offset="0%" stop-color="${to}" />
          <stop offset="100%" stop-color="${from}" />
        </linearGradient>
        <radialGradient id="light" cx="${cx}%" cy="${cy}%" r="60%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <rect width="100%" height="100%" fill="url(#light)" />
      <circle cx="${cx}%" cy="${cy}%" r="${18 + (seed % 10)}%" fill="#ffffff" opacity="0.18" />
    </svg>`;

  return sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toBuffer();
}
