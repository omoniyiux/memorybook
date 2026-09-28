export interface StorageDriver {
  readonly name: "local" | "s3" | "blob";

  put(key: string, body: Buffer, contentType: string): Promise<void>;

  read(key: string): Promise<Buffer | null>;

  remove(key: string): Promise<void>;

  /**
   * A short-lived URL the browser can fetch directly, or null when the driver
   * has no way to sign one and the bytes must be streamed through the app.
   * `downloadName` asks the object store to serve it as a download with that
   * filename, so "save this photo" works without proxying the bytes.
   */
  signedUrl(key: string, ttlSeconds: number, downloadName?: string): Promise<string | null>;

  /**
   * Byte size, if the driver can answer cheaply. Only drivers that stream
   * through the app need this — signed URLs let the object store answer
   * range requests itself.
   */
  size?(key: string): Promise<number | null>;

  /** Inclusive byte range, for seeking within a video. */
  readRange?(key: string, start: number, end: number): Promise<Buffer | null>;

  /** Keys under a prefix, with when each was written. Used by the sweeper. */
  list(prefix: string): Promise<{ key: string; modifiedAt: Date }[]>;
}
