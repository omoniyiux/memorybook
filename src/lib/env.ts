import { z } from "zod";

/**
 * Environment is read once, on the server, and validated loudly. Anything
 * that isn't prefixed NEXT_PUBLIC_ must never be imported from a client
 * component — importing this module from the browser throws.
 */
const schema = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    AUTH_SECRET: z
      .string()
      .min(32, "AUTH_SECRET must be at least 32 characters. Generate one with `openssl rand -base64 32`"),
    AUTH_URL: z.string().url().default("http://localhost:3000"),

    STORAGE_DRIVER: z.enum(["local", "s3", "blob"]).default("local"),
    STORAGE_ENDPOINT: z.string().optional(),
    STORAGE_REGION: z.string().default("auto"),
    STORAGE_ACCESS_KEY_ID: z.string().optional(),
    STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
    STORAGE_BUCKET: z.string().optional(),

    /// Set by the Vercel Blob integration when STORAGE_DRIVER="blob".
    BLOB_READ_WRITE_TOKEN: z.string().optional(),

    MUX_TOKEN_ID: z.string().optional(),
    MUX_TOKEN_SECRET: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER === "blob" && !value.BLOB_READ_WRITE_TOKEN) {
      ctx.addIssue({
        code: "custom",
        path: ["BLOB_READ_WRITE_TOKEN"],
        message:
          'BLOB_READ_WRITE_TOKEN is required when STORAGE_DRIVER="blob". Connect a Blob store to the project.',
      });
    }

    if (value.STORAGE_DRIVER !== "s3") return;
    for (const key of ["STORAGE_ENDPOINT", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY", "STORAGE_BUCKET"] as const) {
      if (!value[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is required when STORAGE_DRIVER="s3"`,
        });
      }
    }
  });

function load() {
  if (typeof window !== "undefined") {
    throw new Error("Server environment was imported from the browser.");
  }
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  • ${i.path.join(".") || "env"}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${problems}\n\nCopy .env.example to .env.local and fill it in.`);
  }
  return parsed.data;
}

export const env = load();
export type Env = typeof env;
