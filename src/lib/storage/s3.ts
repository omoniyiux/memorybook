import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";
import type { StorageDriver } from "./types";

/**
 * Any S3-compatible private bucket: Cloudflare R2, Supabase Storage, MinIO,
 * AWS S3. The bucket must not be public — Memorybook hands the browser a
 * presigned URL that expires, and only after checking the viewer's access.
 */
let client: S3Client | null = null;

function s3(): S3Client {
  client ??= new S3Client({
    region: env.STORAGE_REGION,
    endpoint: env.STORAGE_ENDPOINT,
    credentials: {
      accessKeyId: env.STORAGE_ACCESS_KEY_ID!,
      secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
  });
  return client;
}

export const s3Driver: StorageDriver = {
  name: "s3",

  async put(key, body, contentType) {
    await s3().send(
      new PutObjectCommand({ Bucket: env.STORAGE_BUCKET!, Key: key, Body: body, ContentType: contentType }),
    );
  },

  async read(key) {
    try {
      const result = await s3().send(new GetObjectCommand({ Bucket: env.STORAGE_BUCKET!, Key: key }));
      const bytes = await result.Body?.transformToByteArray();
      return bytes ? Buffer.from(bytes) : null;
    } catch {
      return null;
    }
  },

  async remove(key) {
    await s3().send(new DeleteObjectCommand({ Bucket: env.STORAGE_BUCKET!, Key: key }));
  },

  async list(prefix) {
    const found: { key: string; modifiedAt: Date }[] = [];
    let continuationToken: string | undefined;

    do {
      const page = await s3().send(
        new ListObjectsV2Command({ Bucket: env.STORAGE_BUCKET!, Prefix: prefix, ContinuationToken: continuationToken }),
      );
      for (const object of page.Contents ?? []) {
        if (object.Key) found.push({ key: object.Key, modifiedAt: object.LastModified ?? new Date(0) });
      }
      continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (continuationToken);

    return found;
  },

  async signedUrl(key, ttlSeconds, downloadName) {
    return getSignedUrl(
      s3(),
      new GetObjectCommand({
        Bucket: env.STORAGE_BUCKET!,
        Key: key,
        ResponseContentDisposition: downloadName
          ? `attachment; filename="${downloadName.replace(/"/g, "")}"`
          : undefined,
      }),
      { expiresIn: ttlSeconds },
    );
  },
};
