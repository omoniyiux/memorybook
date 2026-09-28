# Memorybook

A private digital life journal for children.

> Your story begins here.

Parents keep photos, videos, recordings, stories, milestones and letters from
the day their child arrives. Years later, the child opens the archive and finds
their own life, in order.

It is private by default: no feed, no discovery, no public profiles, nothing
indexed. Only invited family, and photos served only after the server has
checked who is asking.

---

## Running it

You need **Node 20+** and **PostgreSQL 14+**.

```bash
createdb memorybook

cp .env.example .env.local
# fill in DATABASE_URL, and generate a secret:
#   openssl rand -base64 32

npm install
npm run db:migrate      # create the tables
npm run db:seed         # a small, real archive to look at
npm run dev
```

Then open http://localhost:3000 and sign in as:

```
chidinma@example.com
memorybook-demo
```

That account is the Adeyemi family: Amara, three months old, with twelve
memories, four firsts and two letters — one of them sealed until her
eighteenth birthday.

Or click **Start your archive** and make your own.

---

## Scripts

| Command | |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset and reseed the demo family |
| `npm run db:studio` | Browse the database |
| `npm test` | Typecheck, lint, and all three test suites |
| `npm run test:access` | Authorization boundaries (needs a running server) |
| `npm run test:journey` | The parent's journey, in a real browser |
| `npm run test:flows` | Every other write path, in a real browser |
| `npm run build:stickers` | Redraw the sticker set from `scripts/build-stickers.ts` |
| `npm run build:icons` | Redraw the app icon from `scripts/build-icons.ts` |
| `npm run media:verify` | Check every file the archive claims to hold is really in storage |
| `npm run media:sweep` | Clean up files attached to nothing (`--dry-run` to look first) |

---

## Configuration

Everything lives in `.env.local`. `.env.example` documents all of it.

**Database** — any PostgreSQL 14+. Locally, one you made with `createdb`. In
production, Neon, Supabase or Railway.

**Storage** — three drivers, chosen with `STORAGE_DRIVER`:

- `local` writes to `.storage/`. For development, or a single box with a
  persistent disk. It is the wrong choice for a host that rebuilds its
  filesystem, which takes the photographs with it; settings says so out loud
  when it is in use.
- `blob` uses a **private** Vercel Blob store (`BLOB_READ_WRITE_TOKEN`).
  Nothing in it has a public address; bytes are served through the app after
  the access check, with byte ranges so video still scrubs.
- `s3` talks to any S3-compatible **private** bucket — Cloudflare R2, Supabase
  Storage, MinIO, AWS S3 — and hands out short-lived signed URLs.

Nothing but the variable changes.

**Video** — stored and streamed directly by default, with poster frames
captured in the browser. `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` are reserved for
handing transcoding to Mux later.

---

## Deploying

It runs on Vercel with a Neon Postgres database and a private Vercel Blob
store, both provisioned through the Marketplace so their variables land in the
project automatically:

```bash
vercel link
vercel integration add neon --plan free_v3 -m region=fra1 -m auth=false
vercel blob create-store <name> --access private --region fra1

# The three the app needs itself
vercel env add AUTH_SECRET production     # openssl rand -base64 32
vercel env add AUTH_URL production        # https://<your-app>.vercel.app
vercel env add STORAGE_DRIVER production  # blob

# Schema, over Neon's direct (unpooled) connection
DATABASE_URL="$DATABASE_URL_UNPOOLED" npx prisma migrate deploy

vercel deploy --prod
```

`prisma generate` runs on install, so the client is built during the deploy.
Nothing is seeded in production — the first person to sign up owns the archive.

---

## Where things are

```
prisma/schema.prisma      The data model, commented
src/app/(marketing)       Landing
src/app/(auth)            Sign up, sign in, invitations
src/app/(app)             The archive
src/app/api               Uploads, authorised media, pagination
src/components            See DESIGN.md
src/lib/permissions.ts    Every access decision
src/lib/dates.ts          Calendar dates and age
src/lib/storage           Storage drivers — local, blob, s3
src/lib/actions           Writes
src/lib/queries           Reads
src/lib/export/zip.ts     The archive export, written to the ZIP spec
```

- **[PRODUCT.md](./PRODUCT.md)** — architecture, data model, security, and
  what deliberately isn't built yet.
- **[DESIGN.md](./DESIGN.md)** — tokens, typography, voice, accessibility.

---

## Stickers

The set in `public/stickers/` is drawn by `scripts/build-stickers.ts` — 36
original SVGs in the app's own palette, so there is no licence to honour and
no attribution to carry. They appear on milestones, moods, empty states, the
landing page, and on memories, where a parent can put up to six on a page.

To use a bought set instead, drop SVGs into `public/stickers/` under the same
names; the app only ever asks for a name. Most free sets (Flaticon included)
require visible attribution wherever they are used — check before shipping.

See [DESIGN.md](./DESIGN.md) for where they belong and where they don't.

---

## Two things to know

**Invitations don't send email.** No mail provider is configured, and showing
"we've emailed them" for a mail that never leaves would be a lie the parent
only discovers when their mother never arrives. The owner gets a one-time link
to send however they like. See PRODUCT.md.

**Nothing here deletes a photograph as a side effect of anything else.**
These are often the only copies a family has, so:

- Every upload belongs to a draft from the moment it lands, and drafts are
  saved as they are written. A closed tab, a dead battery or a walk out of
  signal costs a sentence at worst.
- Removing a memory or a photo hides it. It waits in **Recently removed**
  with no countdown, and only an owner deliberately choosing "delete for good"
  destroys bytes.
- `npm run media:sweep` only ever touches rows attached to nothing at all.
- `npm run media:verify` proves the archive's promises: every file it claims
  to hold, checked against storage.
- Settings has **Take a copy** — the whole archive as a folder of originals
  by year, with the stories beside them as plain text.

Keep a copy somewhere that isn't a phone, and read the storage note below
before this is anyone's only copy.
