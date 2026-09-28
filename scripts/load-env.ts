import { config } from "dotenv";

/**
 * Next.js reads .env.local ahead of .env, but standalone scripts and the
 * Prisma CLI don't. Loading both here, local first, means `npm run db:migrate`
 * works for anyone who followed the README and only made a .env.local.
 *
 * dotenv never overwrites a variable that is already set, so .env.local wins
 * and anything exported in the shell wins over both.
 */
config({ path: ".env.local", quiet: true });
config({ quiet: true });
