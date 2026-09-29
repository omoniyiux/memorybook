import "server-only";
import sharp, { type Sharp } from "sharp";

export type ProcessedImage = {
  /** Re-encoded original, stripped of EXIF but rotated the right way up. */
  primary: { body: Buffer; mimeType: string; extension: string };
  thumbnail: { body: Buffer; mimeType: string; extension: string };
  width: number;
  height: number;
  placeholder: string | null;
};

const THUMB_EDGE = 640;
const MAX_EDGE = 3200;

/**
 * Phone photos arrive rotated, oversized, and carrying GPS coordinates in
 * their EXIF. All three are handled here: the orientation is baked in, the
 * image is capped to something a screen can actually use, and the metadata
 * is dropped rather than shipped to everyone the archive is shared with.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const pipeline = sharp(input, { failOn: "error" }).rotate();

  const primaryBuffer = await pipeline
    .clone()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  const thumbnailBuffer = await pipeline
    .clone()
    .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();

  return {
    primary: { body: primaryBuffer.data, mimeType: "image/jpeg", extension: "jpg" },
    thumbnail: { body: thumbnailBuffer, mimeType: "image/jpeg", extension: "jpg" },
    width: primaryBuffer.info.width,
    height: primaryBuffer.info.height,
    placeholder: await dominantColour(pipeline).catch(() => null),
  };
}

/** One flat colour to paint behind an image while it loads. */
async function dominantColour(pipeline: Sharp): Promise<string> {
  const { dominant } = await pipeline.clone().stats();
  const hex = (n: number) => n.toString(16).padStart(2, "0");
  return `#${hex(dominant.r)}${hex(dominant.g)}${hex(dominant.b)}`;
}

/** Turns a poster frame captured in the browser into a stored thumbnail. */
export async function processPoster(input: Buffer): Promise<{ body: Buffer; extension: string; mimeType: string }> {
  const body = await sharp(input, { failOn: "error" })
    .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
  return { body, extension: "jpg", mimeType: "image/jpeg" };
}
