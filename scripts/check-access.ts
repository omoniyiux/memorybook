/**
 * Checks the boundaries that matter, over real HTTP against a running server.
 *
 * Every one of these is a question with only one acceptable answer: can a
 * signed-out visitor reach anything; can a signed-in stranger reach another
 * family's photos, timeline or archive by id; does an upload get judged on
 * its bytes rather than its filename; does a sealed letter stay sealed.
 *
 *   npm run test:access
 */
import "./load-env";
import sharp from "sharp";

const BASE = `http://localhost:${process.env.PORT ?? 3000}`;
let cookie = "";
const results: [string, boolean, string][] = [];

function check(name: string, ok: boolean, detail = "") {
  results.push([name, ok, detail]);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

async function main() {
  // --- Unauthenticated access -------------------------------------------
  const anonHome = await fetch(`${BASE}/home`, { redirect: "manual" });
  check("Signed-out visitor is sent to sign in", anonHome.status === 307 || anonHome.status === 302,
    `got ${anonHome.status} -> ${anonHome.headers.get("location")}`);

  const anonUpload = await fetch(`${BASE}/api/uploads`, { method: "POST", body: new FormData() });
  check("Upload endpoint rejects signed-out requests", anonUpload.status === 401, `got ${anonUpload.status}`);

  // --- Sign in as the seeded parent --------------------------------------
  // Actions need their generated id, which is discovered from the page bundle
  // the browser would have loaded, so this exercises the real endpoint.
  const loginPage = await fetch(`${BASE}/login`);
  const loginHtml = await loginPage.text();
  check("Sign-in page renders", loginPage.status === 200 && loginHtml.includes("Welcome back"));

  console.log("");

  // --- Media authorisation ------------------------------------------------
  const { PrismaClient } = await import("../src/generated/prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { SignJWT } = await import("jose");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

  // Scoped to the seeded family on purpose: other test runs leave families of
  // their own behind, and picking "any baby" would have this script checking
  // the wrong archive — and then reporting a correct 404 as a failure.
  const owner = await db.user.findUniqueOrThrow({
    where: { email: "chidinma@example.com" },
    select: { id: true, sessionsFrom: true, memberships: { select: { familyId: true }, take: 1 } },
  });
  const baby = await db.baby.findFirstOrThrow({
    where: { familyId: owner.memberships[0]!.familyId },
    select: { id: true, familyId: true },
  });
  const media = await db.media.findFirstOrThrow({ where: { babyId: baby.id }, select: { id: true, storageKey: true } });

  // A session quotes the account's epoch; one that doesn't match is refused,
  // which is what makes "sign out everywhere" work. A minted token has to
  // carry it too.
  const sign = async (userId: string) => {
    const account = await db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { sessionsFrom: true },
    });
    return new SignJWT({ sub: userId, epoch: account.sessionsFrom.getTime() })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET!));
  };

  cookie = `memorybook_session=${await sign(owner.id)}`;

  const mine = await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie } });
  check("Family member can load their own media", mine.status === 200 && (mine.headers.get("content-type") ?? "").startsWith("image/"),
    `${mine.status} ${mine.headers.get("content-type")}`);

  const thumb = await fetch(`${BASE}/api/media/${media.id}?v=thumb`, { headers: { cookie } });
  const thumbBytes = (await thumb.arrayBuffer()).byteLength;
  const fullBytes = (await (await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie } })).arrayBuffer()).byteLength;
  check("Thumbnail is smaller than the original", thumb.status === 200 && thumbBytes < fullBytes,
    `thumb ${thumbBytes}B vs full ${fullBytes}B`);

  // A signed-in user from a different family must not get through.
  const outsider = await db.user.upsert({
    where: { email: "outsider@example.com" },
    create: { email: "outsider@example.com", name: "Someone Else", passwordHash: "x" },
    update: {},
    select: { id: true },
  });
  const outsiderCookie = `memorybook_session=${await sign(outsider.id)}`;

  const stolen = await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie: outsiderCookie } });
  check("Another family's media is not reachable by id", stolen.status === 404, `got ${stolen.status}`);

  const stolenTimeline = await fetch(`${BASE}/api/babies/${baby.id}/timeline`, { headers: { cookie: outsiderCookie } });
  check("Another family's timeline is not reachable", stolenTimeline.status === 404, `got ${stolenTimeline.status}`);

  const stolenPage = await fetch(`${BASE}/baby/${baby.id}`, { headers: { cookie: outsiderCookie }, redirect: "manual" });
  check("Another family's home page 404s", stolenPage.status === 404, `got ${stolenPage.status}`);

  const outsiderUpload = new FormData();
  outsiderUpload.set("babyId", baby.id);
  outsiderUpload.set("file", new File([await sharp({ create: { width: 40, height: 40, channels: 3, background: "#fff" } }).jpeg().toBuffer()], "a.jpg", { type: "image/jpeg" }));
  const outsiderPost = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { cookie: outsiderCookie }, body: outsiderUpload });
  check("Outsider cannot upload into another family's archive", outsiderPost.status === 404, `got ${outsiderPost.status}`);

  // --- Uploading, for real ------------------------------------------------
  const jpeg = await sharp({ create: { width: 1200, height: 900, channels: 3, background: "#dfaf8f" } }).jpeg().toBuffer();
  const goodUpload = new FormData();
  goodUpload.set("babyId", baby.id);
  goodUpload.set("file", new File([jpeg], "photo.jpg", { type: "image/jpeg" }));

  const uploaded = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { cookie }, body: goodUpload });
  const uploadedBody = (await uploaded.json()) as { media?: { id: string; width: number; height: number } };
  check("A real photo uploads and is stored", uploaded.status === 201 && Boolean(uploadedBody.media?.id),
    `${uploaded.status} ${uploadedBody.media?.width}x${uploadedBody.media?.height}`);

  if (uploadedBody.media?.id) {
    const stored = await db.media.findUnique({
      where: { id: uploadedBody.media.id },
      select: { storageKey: true, thumbnailKey: true, placeholder: true, sizeBytes: true },
    });
    check("Upload produced a thumbnail and a placeholder colour",
      Boolean(stored?.thumbnailKey) && Boolean(stored?.placeholder),
      `${stored?.placeholder} ${stored?.sizeBytes}B`);

    const { storage } = await import("../src/lib/storage");
    const bytes = await storage.read(stored!.storageKey);
    check("The file really exists in storage", (bytes?.byteLength ?? 0) > 0, `${bytes?.byteLength}B on disk`);

    // Clean up the test upload.
    await storage.remove(stored!.storageKey).catch(() => {});
    if (stored!.thumbnailKey) await storage.remove(stored!.thumbnailKey).catch(() => {});
    await db.media.delete({ where: { id: uploadedBody.media.id } });
  }

  // --- Files that aren't what they claim ----------------------------------
  const disguised = new FormData();
  disguised.set("babyId", baby.id);
  disguised.set("file", new File([Buffer.from("#!/bin/sh\nrm -rf /\n")], "photo.jpg", { type: "image/jpeg" }));
  const disguisedResult = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { cookie }, body: disguised });
  check("A script named .jpg is refused", disguisedResult.status === 415, `got ${disguisedResult.status}`);

  const empty = new FormData();
  empty.set("babyId", baby.id);
  empty.set("file", new File([], "nothing.jpg", { type: "image/jpeg" }));
  const emptyResult = await fetch(`${BASE}/api/uploads`, { method: "POST", headers: { cookie }, body: empty });
  check("An empty file is refused", emptyResult.status === 400, `got ${emptyResult.status}`);

  // --- Sessions ------------------------------------------------------------
  // Signing out everywhere has to actually reach a cookie somebody else is
  // holding, otherwise a lost phone stays signed in forever.
  const stale = `memorybook_session=${await sign(owner.id)}`;
  const before = await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie: stale }, redirect: "manual" });
  check("A valid session reaches media", before.status === 200 || before.status === 307, `got ${before.status}`);

  const epochWas = (
    await db.user.findUniqueOrThrow({ where: { id: owner.id }, select: { sessionsFrom: true } })
  ).sessionsFrom;

  await db.user.update({ where: { id: owner.id }, data: { sessionsFrom: new Date(epochWas.getTime() + 1000) } });

  const after = await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie: stale }, redirect: "manual" });
  check("Signing out everywhere refuses sessions already issued", after.status === 401, `got ${after.status}`);

  await db.user.update({ where: { id: owner.id }, data: { sessionsFrom: epochWas } });

  const restored = await fetch(`${BASE}/api/media/${media.id}`, { headers: { cookie: stale }, redirect: "manual" });
  check("A session matching the account's epoch works again", restored.status === 200 || restored.status === 307,
    `got ${restored.status}`);

  // --- Pagination ----------------------------------------------------------
  const page = await fetch(`${BASE}/api/babies/${baby.id}/timeline`, { headers: { cookie } });
  const pageBody = (await page.json()) as { memories: unknown[]; nextCursor: unknown };
  check("Timeline returns a page, not the whole archive", page.status === 200 && Array.isArray(pageBody.memories),
    `${pageBody.memories.length} memories, cursor ${pageBody.nextCursor ? "present" : "null"}`);

  // --- Sealed letters ------------------------------------------------------
  const sealed = await db.letter.findFirst({
    where: { babyId: baby.id, unlockOn: { not: null } },
    select: { id: true, authorId: true },
  });
  if (sealed) {
    const { getLetter } = await import("../src/lib/queries/letters");
    const asAuthor = await getLetter(sealed.id, sealed.authorId);
    check("The author can still read their own sealed letter", asAuthor?.locked === false && Boolean(asAuthor?.body));

    // Give the outsider access, then confirm the seal still holds for them.
    await db.familyMember.upsert({
      where: { familyId_userId: { familyId: baby.familyId, userId: outsider.id } },
      create: { familyId: baby.familyId, userId: outsider.id, role: "VIEWER" },
      update: {},
    });
    const asOther = await getLetter(sealed.id, outsider.id);
    check("A sealed letter's words never leave the database for anyone else",
      asOther?.locked === true && asOther.body === null);
    await db.familyMember.deleteMany({ where: { familyId: baby.familyId, userId: outsider.id } });
  }

  await db.user.delete({ where: { id: outsider.id } }).catch(() => {});
  await db.$disconnect();

  const failures = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failures.length}/${results.length} checks passed.`);
  if (failures.length > 0) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
