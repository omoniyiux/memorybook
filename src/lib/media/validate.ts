import type { MediaKind } from "@/generated/prisma/enums";

/**
 * A file's real type is decided by its bytes, never by its name or by the
 * Content-Type the browser volunteered. Both of those are attacker-controlled;
 * the first few bytes of the file are not.
 */

export type AcceptedType = {
  kind: MediaKind;
  mimeType: string;
  extension: string;
  maxBytes: number;
};

const MB = 1024 * 1024;

const IMAGE_LIMIT = 25 * MB;
const VIDEO_LIMIT = 200 * MB;
const AUDIO_LIMIT = 50 * MB;

type Signature = {
  type: AcceptedType;
  /** Byte pattern; null entries are wildcards. */
  magic: (number | null)[];
  offset?: number;
  /** Extra bytes that must follow, used to tell ISO-BMFF brands apart. */
  brand?: string[];
};

const SIGNATURES: Signature[] = [
  { type: { kind: "IMAGE", mimeType: "image/jpeg", extension: "jpg", maxBytes: IMAGE_LIMIT }, magic: [0xff, 0xd8, 0xff] },
  { type: { kind: "IMAGE", mimeType: "image/png", extension: "png", maxBytes: IMAGE_LIMIT }, magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: { kind: "IMAGE", mimeType: "image/gif", extension: "gif", maxBytes: IMAGE_LIMIT }, magic: [0x47, 0x49, 0x46, 0x38] },
  // RIFF....WEBP
  { type: { kind: "IMAGE", mimeType: "image/webp", extension: "webp", maxBytes: IMAGE_LIMIT }, magic: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50] },
  // ISO base media: ....ftyp<brand>. Phone photos and phone videos share it.
  { type: { kind: "IMAGE", mimeType: "image/heic", extension: "heic", maxBytes: IMAGE_LIMIT }, magic: [], offset: 4, brand: ["heic", "heix", "heif", "mif1", "msf1", "hevc", "hevx"] },
  { type: { kind: "VIDEO", mimeType: "video/mp4", extension: "mp4", maxBytes: VIDEO_LIMIT }, magic: [], offset: 4, brand: ["isom", "iso2", "mp41", "mp42", "avc1", "dash", "M4V "] },
  { type: { kind: "VIDEO", mimeType: "video/quicktime", extension: "mov", maxBytes: VIDEO_LIMIT }, magic: [], offset: 4, brand: ["qt  "] },
  { type: { kind: "AUDIO", mimeType: "audio/mp4", extension: "m4a", maxBytes: AUDIO_LIMIT }, magic: [], offset: 4, brand: ["M4A ", "M4B "] },
  { type: { kind: "AUDIO", mimeType: "audio/mpeg", extension: "mp3", maxBytes: AUDIO_LIMIT }, magic: [0x49, 0x44, 0x33] },
  { type: { kind: "AUDIO", mimeType: "audio/mpeg", extension: "mp3", maxBytes: AUDIO_LIMIT }, magic: [0xff, 0xfb] },
  { type: { kind: "AUDIO", mimeType: "audio/wav", extension: "wav", maxBytes: AUDIO_LIMIT }, magic: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x41, 0x56, 0x45] },
];

/** Matroska/WebM shares one magic number across video and audio. */
const EBML_MAGIC = [0x1a, 0x45, 0xdf, 0xa3];

function matches(bytes: Buffer, signature: Signature): boolean {
  if (signature.brand) {
    const marker = bytes.subarray(4, 8).toString("latin1");
    if (marker !== "ftyp") return false;
    const brand = bytes.subarray(8, 12).toString("latin1");
    return signature.brand.includes(brand);
  }
  return signature.magic.every((expected, index) => expected === null || bytes[index] === expected);
}

export type ValidationFailure = { ok: false; reason: string };
export type ValidationSuccess = { ok: true; type: AcceptedType };

/**
 * @param declaredMime what the browser claimed, used only to disambiguate
 *        WebM audio from WebM video, which are byte-identical at the header.
 */
export function detectFileType(bytes: Buffer, declaredMime: string, sizeBytes: number): ValidationSuccess | ValidationFailure {
  if (bytes.length < 12) return { ok: false, reason: "That file looks empty" };

  if (EBML_MAGIC.every((expected, index) => bytes[index] === expected)) {
    const isAudio = declaredMime.startsWith("audio/");
    const type: AcceptedType = isAudio
      ? { kind: "AUDIO", mimeType: "audio/webm", extension: "weba", maxBytes: AUDIO_LIMIT }
      : { kind: "VIDEO", mimeType: "video/webm", extension: "webm", maxBytes: VIDEO_LIMIT };
    return withinLimit(type, sizeBytes);
  }

  for (const signature of SIGNATURES) {
    if (matches(bytes, signature)) return withinLimit(signature.type, sizeBytes);
  }

  return {
    ok: false,
    reason: "Memorybook can keep photos, videos and voice recordings. That file is something else",
  };
}

function withinLimit(type: AcceptedType, sizeBytes: number): ValidationSuccess | ValidationFailure {
  if (sizeBytes > type.maxBytes) {
    const limit = Math.round(type.maxBytes / MB);
    const noun = type.kind === "IMAGE" ? "Photos" : type.kind === "VIDEO" ? "Videos" : "Recordings";
    return { ok: false, reason: `${noun} need to be under ${limit}MB` };
  }
  return { ok: true, type };
}

export const UPLOAD_ACCEPT = "image/*,video/*,audio/*";
export const MAX_UPLOAD_BYTES = VIDEO_LIMIT;
