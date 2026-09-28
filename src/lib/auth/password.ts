import bcrypt from "bcryptjs";

const ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Compares against a throwaway hash so that a sign-in attempt for an address
 * that doesn't exist takes the same time as one that does. Without this, the
 * response time leaks which email addresses have accounts.
 */
const DECOY_HASH = "$2a$12$m8Yk9qz0VJ7Lh1sVqYxGjeQ0VJ7Lh1sVqYxGjeQ0VJ7Lh1sVqYxGj";

export async function burnTime(plain: string): Promise<void> {
  await bcrypt.compare(plain, DECOY_HASH).catch(() => false);
}
