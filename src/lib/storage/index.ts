import "server-only";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { blobDriver } from "./blob";
import { localDriver } from "./local";
import { s3Driver } from "./s3";
import type { StorageDriver } from "./types";

const DRIVERS = { local: localDriver, s3: s3Driver, blob: blobDriver } as const;

export const storage: StorageDriver = DRIVERS[env.STORAGE_DRIVER];

export type { StorageDriver };

/**
 * Object keys are grouped by family, then child, then month, so that an
 * export or a family's deletion is a prefix operation rather than a scan.
 * The random segment means a key can never be guessed from a memory's id.
 */
/**
 * Where an avatar waits between being chosen and the form being saved. The
 * user id is in the path so a staged file can only ever be claimed by the
 * person who uploaded it.
 */
export function stagingKeyFor(userId: string, extension: string): string {
  return `staging/${userId}/${randomUUID()}.${extension}`;
}

export function isStagingKeyFor(key: string, userId: string): boolean {
  return key.startsWith(`staging/${userId}/`) && !key.includes("..");
}

/**
 * A key for something that belongs to a family rather than to one child —
 * a person's photograph, for instance. Same shape, same prefix rules.
 */
export function buildFamilyKey(params: { familyId: string; folder: string; extension: string }): string {
  return `families/${params.familyId}/${params.folder}/${randomUUID()}.${params.extension}`;
}

export function buildStorageKey(params: {
  familyId: string;
  babyId: string;
  on: Date;
  extension: string;
  variant?: "original" | "thumb";
}): string {
  const year = params.on.getUTCFullYear();
  const month = String(params.on.getUTCMonth() + 1).padStart(2, "0");
  const suffix = params.variant === "thumb" ? "-thumb" : "";
  return `families/${params.familyId}/babies/${params.babyId}/${year}/${month}/${randomUUID()}${suffix}.${params.extension}`;
}
