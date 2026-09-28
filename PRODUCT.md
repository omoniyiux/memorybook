# Product architecture

Memorybook is a private digital archive of a child's life. This document is
about how it is built and *why* it is built that way. `DESIGN.md` covers how
it looks.

---

## The loop everything serves

```
LIVE → CAPTURE → SAVE → REMEMBER
```

A parent should be able to open the app, tap `+`, add a photo, write a
sentence, and save — in under a minute, one-handed. Every other feature is
secondary to that, and nothing may be added to that path that isn't required.

This is why a memory needs only **media or text, plus a date**. Mood, people,
place and milestone are all optional and stay collapsed until asked for.

---

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16, App Router, Server Components | Business logic stays on the server; no secret reaches a client bundle |
| Language | TypeScript, strict | |
| Styling | Tailwind CSS v4, tokens in `@theme` | |
| Database | PostgreSQL 14+ via Prisma 7 (`@prisma/adapter-pg`) | |
| Auth | Email + password, bcrypt, `jose`-signed JWT in an httpOnly cookie | See below |
| Object storage | Driver interface — local disk, or any S3-compatible bucket | See below |
| Video | Stored and streamed directly; poster frames captured in-browser | See below |

### Why authentication is not Clerk, Supabase or Auth.js

All three are good. None could be used here honestly: Clerk and Supabase need
an account and keys that don't exist yet, and Auth.js v5 is still beta on
Next 16. Faking a login against a service that isn't configured would have
been worse than either.

What is here is small, standard and entirely server-side: bcrypt at 12 rounds,
a signed JWT in an httpOnly `SameSite=Lax` cookie, rate limiting on both
sign-in and sign-up, and timing equalised so a failed sign-in doesn't reveal
whether an email has an account.

Swapping in a hosted provider means replacing `src/lib/auth/session.ts` —
`getCurrentUser()` and `requireUser()` are the only surface the rest of the app
knows about.

---

## Data model

`prisma/schema.prisma`. The shape:

```
Family ── FamilyMember ── User
  ├── Baby ── Memory ── Media
  │            └── MemoryPerson ── Person
  ├── Baby ── MemoryDraft ── Media     (a memory still being written)
  ├── Baby ── Milestone
  ├── Baby ── Letter
  ├── Location
  └── Invitation
```

Decisions worth knowing:

**Nothing is scoped to a single child.** A family owns children; each child has
a completely separate timeline. Adding a second child later is data entry, not
a migration.

**Dates that are dates.** `birthDate`, `occurredOn`, `writtenOn` and `unlockOn`
are Postgres `date`, not `timestamp`. The 21st of September is the 21st of
September whether it is read in Lagos or Toronto. Every date helper in
`src/lib/dates.ts` reads UTC components for the same reason — local-time date
maths would silently shift a birthday by a day for anyone west of Greenwich.

**Media holds metadata only.** Binary data never goes in Postgres. A row has a
`storageKey`, a `thumbnailKey`, dimensions, a duration and a placeholder
colour.

**`Media.occurredOn` is denormalised** from its memory. The gallery is ordered
by when things happened, not when they were uploaded — a batch of newborn
photos added years later belongs at the beginning of the story. Denormalising
it keeps that ordering a single index scan instead of a join and a sort.

**Deleting a user does not cascade to their memories.** Deliberate: an archive
outliving an account is the entire point of the product. Closing an account
therefore doesn't delete the row either — it blanks the credentials and sets
`closedAt`, so "Kept by Adaeze" still means something in eighteen years.

**Nothing is deleted as a side effect of anything else.** `Memory`, `Media` and
`Letter` all carry a `deletedAt`, and every read filters on it. Removing hides;
only an owner, deliberately, on the "Recently removed" screen, destroys bytes.
See **Never losing anything** below.

**A session carries an epoch, not a timestamp.** `User.sessionsFrom` is quoted
in every cookie the app issues, and a cookie quoting a superseded value is
refused. Changing a password or signing out everywhere moves it. Comparing two
exact values rather than "issued before" means the app's clock and the
database's clock never have to agree — they routinely don't.

**Stickers are stored as names**, in a `String[]` on the memory, validated
against the catalogue server-side. Names rather than ids means the whole set
can be redrawn or replaced without a migration.

**Milestones exist only once they happen.** The suggested firsts live in code
(`src/lib/milestones.ts`) and a row is written when one actually occurs.
Nothing in the UI treats an unticked first as a task overdue.

---

## Never losing anything

The product's promise is that a photograph put in here is kept. Four things
used to be able to break it, and each is closed:

**An upload that belonged to nothing.** Files are uploaded before the memory
exists — that is what makes per-file progress and "keep writing while the video
finishes" possible — and anything belonging to nothing eventually looks like
rubbish to a sweeper. So opening the add screen opens a `MemoryDraft`, and
every upload is bound to it in the same write that creates the row. A parent
interrupted halfway finds the draft waiting on the child's home page, on any
device.

**Words held only in a tab.** The draft is saved as it is written: the form is
diffed against what was last saved every couple of seconds, and on the moment a
phone backgrounds the tab. It is mirrored into the device's own storage too, so
a sentence typed in a lift with no signal survives — and the mirror is only ever
read when it is newer than the server's copy.

**Removal that destroyed things.** Removing a memory, taking a photo off one,
or throwing away an unfinished draft all move it to **Recently removed**
(`/baby/[babyId]/removed`), where it waits with no countdown on it. Restoring is
one tap. Destroying is an owner, on that screen, confirming what it means.

**A sweeper that guessed.** `npm run media:sweep` used to delete unattached
files after a day and removed memories after thirty. Both could destroy
something a family still wanted. It now only touches rows attached to no
memory, no letter and no draft — which, since every upload is bound to a draft
as it lands, means a crash mid-request and nothing else.

Two things make the promise checkable rather than just stated:

- `npm run media:verify` asks storage for the bytes behind every row —
  originals, thumbnails, and the files behind removed items — and exits
  non-zero if anything is missing.
- **Export** (`/api/babies/[babyId]/export`) streams the whole archive as a ZIP
  of originals foldered by year, each beside the story as plain text, plus one
  JSON file of everything. It is written to the ZIP spec in
  `src/lib/export/zip.ts` rather than taken from a dependency, stores rather
  than deflates (photographs are already compressed), and writes ZIP64 records
  once an archive passes 4GB, which a few years of video will.

The one remaining way to lose an archive is operational, and the app says so
out loud in settings: `STORAGE_DRIVER=local` keeps the only copy on the
machine's own disk.

---

## Authorization

`src/lib/permissions.ts`. Every read and write goes through it.

A user can touch a child's archive only because a `FamilyMember` row says so.
Handlers ask for a capability and get either a scoped context or an error —
they never receive an id they haven't been cleared for.

| Role | Can |
| --- | --- |
| **Viewer** | Read memories, media, letters, milestones |
| **Contributor** | The above, plus add memories, letters, milestones, people; edit and remove *their own* |
| **Owner** | Everything, including editing the child, inviting family, and removing anything |

Two rules that aren't obvious:

- A child the user cannot see is reported as **missing, not forbidden**, so the
  app never confirms that someone else's child exists.
- The **last owner** cannot be demoted or removed. An archive without an owner
  belongs to nobody and could never be changed again.

Destructive actions are recorded in `AuditEvent`.

---

## Media

### Storage

`src/lib/storage/` defines a driver with three real implementations.

- **`local`** — writes to `.storage/`. For development and single-box
  self-hosting. Supports byte ranges, so video scrubbing works.
- **`blob`** — a private Vercel Blob store. Every object is written with
  `access: "private"`, so nothing has a public address; bytes come back
  through the app, byte ranges included. `signedUrl` returns null
  deliberately: Blob can presign a private object, but only after issuing a
  delegation token, which is a control-plane round trip per request.
  Streaming keeps the access check and the bytes on one path, and if egress
  ever matters, `issueSignedToken` + `presignUrl` is a change contained to
  that one file.
- **`s3`** — any S3-compatible private bucket: Cloudflare R2, Supabase
  Storage, MinIO, AWS S3. Issues presigned URLs.

Set `STORAGE_DRIVER`. Nothing else in the app changes.

Keys are `families/{familyId}/babies/{babyId}/{year}/{month}/{uuid}.jpg`, so an
export or a family's deletion is a prefix operation. The random segment means a
key can never be guessed from a memory's id.

### Delivery

**No permanent public URL exists for any file.** Every byte is requested
through `/api/media/[mediaId]` (`?download=1` for a full-size copy with a
sensible filename, `?v=thumb` for the 640px version), which:

1. resolves the session,
2. confirms a `FamilyMember` row ties that viewer to the child, and only then
3. redirects to a short-lived presigned URL (`s3`) or streams the bytes
   (`local`).

Knowing a media id is not enough, and knowing a storage key is worth nothing.
This is covered by `npm run test:access`.

### Upload

**Nothing large goes through a server action.** Their bodies are capped at
1MB — smaller than any photo a phone takes — so a form that carries a file
breaks the moment somebody picks a real picture. Photos and videos go to
`/api/uploads`; a child's profile photo goes to `/api/avatars`, which stores
it in a staging area under the uploader's own id and hands back a key. The
form then carries a string. A staged photo that is never saved is swept after
24 hours.

Files upload **one at a time, before the memory exists**. That's what makes
per-file progress, retrying a single failed photo, and "keep writing while the
video finishes" possible.

On arrival, each file is judged on its **first bytes, never its filename or the
`Content-Type` the browser volunteered** — both are attacker-controlled. Images
are re-encoded, capped to 3200px, and stripped of EXIF, which is also how the
GPS coordinates in a phone photo stop being shared with everyone the archive is
shared with. A 640px thumbnail and a dominant colour are generated at the same
time.

Rows attached to nothing at all — which now means a crash mid-request — are
cleaned up by `npm run media:sweep` after 24 hours. Nothing else is ever swept;
see **Never losing anything**.

### Video

Videos are stored as uploaded and streamed with range support. The poster frame
is captured **in the browser** before upload, so a video appears in the gallery
as a picture rather than a black rectangle — and no transcoding service has to
exist before a parent can save their first video.

Adding Mux or Cloudflare Stream later is contained: `Media` already has
somewhere to put a better thumbnail and a duration.

---

## Performance

An archive that has grown for eighteen years must open as fast as one with five
memories in it.

- Timeline and gallery are **cursor-paginated** on `(date, id)` — not offsets,
  so adding a memory from last year doesn't shuffle the page someone is
  reading.
- Each timeline card loads at most **4** thumbnails and a count, never the
  whole set.
- Thumbnails are ~640px; originals are only fetched when a photo is opened.
- Home's six counts are **one** round trip, not six queries.
- Images are lazy by default; only the leading photo is `priority`.
- Media responses are `private, max-age=31536000, immutable` — keys never get
  rewritten, so this is safe, and `private` keeps family photos out of any
  shared cache.

---

## Sealed letters

A letter with an `unlockOn` in the future has its body **withheld at the query
boundary** (`src/lib/queries/letters.ts`), not hidden in the markup. The words
are never sent to a browser that isn't allowed to see them.

The author can always reread their own letter — they wrote it, and locking them
out would only mean they could never fix a typo.

---

## Invitations

An invitation link is a credential, so the database stores only its SHA-256
hash. A leaked backup can't be used to walk into a family's archive.

Redeeming requires signing in **with the address the invitation was sent to**,
compared in constant time — a forwarded link doesn't let whoever opens it in.
Links expire after 14 days and work once.

**There is no email provider configured, so no email is sent.** Rather than
show "we've emailed them" for a mail that never leaves — a lie the parent only
discovers when their mother never arrives — the owner gets the link to send
however they already talk to each other, which for most families is WhatsApp.
Adding a provider changes only where that string goes.

---

## Route map

```
/                                     Landing
/signup  /login  /invite/[token]      Getting in
/onboarding/new-baby                  Create a child
/home                                 Resolves to a child

/baby/[babyId]                        Home
/baby/[babyId]/new                    Add a memory (opens a draft)
/baby/[babyId]/edit                   Child profile
/baby/[babyId]/timeline               The story — search, filters, years
/baby/[babyId]/gallery                Photos and videos
/baby/[babyId]/milestones             Firsts
/baby/[babyId]/letters                Letters (+ /new, /[letterId], /[letterId]/edit)
/baby/[babyId]/people                 People (+ /[personId], /[personId]/edit)
/baby/[babyId]/removed                What was removed, and how to get it back
/baby/[babyId]/more                   The phone's way into the sections above

/memory/[memoryId]                    A memory (+ /edit)
/settings                             Account, children, family access, export

/api/uploads                          POST one file, into a draft
/api/avatars                          POST a profile photo
/api/media/[mediaId]                  Authorised media (?v=thumb, ?download=1)
/api/babies/[babyId]/timeline         Timeline pages, filtered
/api/babies/[babyId]/gallery          Gallery pages
/api/babies/[babyId]/export           The whole archive, as a streamed ZIP
/api/babies/[babyId]/avatar           Child's photo
/api/people/[personId]/avatar         A person's photo
```

The timeline's query string is the single description of what is being read
(`src/lib/filters.ts`), so the page and the route handler that pages it can
never disagree — and a search can be sent to somebody, bookmarked, or left by
pressing back.

Forms use server actions; uploads and paging use route handlers.

---

## Testing

| Command | What it proves |
| --- | --- |
| `npm run test:access` | The boundaries hold: signed-out access, cross-family access by id, disguised uploads, sealed letters, and sessions refused after signing out everywhere |
| `npm run test:journey` | The product works, in a real browser: sign up → create child → upload → write → save → find it in the timeline, plus mobile layout and a clean console |
| `npm run test:flows` | Every other write path: editing and removing memories and photos, undo and restore, unfinished memories surviving a closed tab, search and filters, people merged and renamed, milestones, letters written, sealed and corrected, profile changes, invitations end to end, exporting the archive, changing a password, and what a viewer is and isn't allowed to do |
| `npm run media:verify` | The archive holds what it says it holds: every file, checked against storage |
| `npm run typecheck` / `npm run lint` | |
| `npm test` | All of the above |

Both test scripts need a server running (`npm run dev`).

---

## Not built yet

Deliberately out of scope, in roughly the order they should come:

- **Yearly recap** and the printable yearbook.
- **The world when you were born** — manually curated by the family, never
  scraped.
- **Places** — `Location` rows already exist, are linked, and are matched
  case-insensitively; what's missing is a screen that maps them.
- **Child access mode** — the "Welcome home. Here's your story." experience,
  chronological from birth.
- **Voice memories** — audio is a first-class media kind, uploads today,
  counts on the home screen and survives export; what's missing is a
  hold-to-record control.
- **AI captions** — optional, assistive, never auto-published.
- **Password reset by email**, which needs the mail provider that invitations
  are also waiting on. Changing a password while signed in works today.

Three operational gaps worth naming:

- **Rate limiting is per instance** (in-memory). On more than one instance this
  needs Redis; `src/lib/auth/rate-limit.ts` is the only file to change. Note
  that signing up with a live invitation is counted separately and far more
  generously — otherwise a family all joining from one house would trip a
  limit meant for people creating accounts in bulk.
- **Uploads pass through the app**, which caps video at the platform's request
  size. For large video in production, issue a presigned `PUT` and let the
  browser upload straight to the bucket — `storage.signedUrl` is most of it.
- **Export is a single request.** It streams, so memory is constant, but an
  archive of hundreds of gigabytes will outlive a platform's request timeout.
  The fix when that day comes is to write the ZIP to the bucket from a
  background job and hand back a signed link; the writer in
  `src/lib/export/zip.ts` is already a stream and wouldn't change.
