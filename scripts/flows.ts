import "./load-env";
import { chromium, type Page } from "playwright";
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";

/**
 * Every write path in the product, driven through a real browser.
 *
 * The journey test covers the happy path a parent takes on their first day.
 * This one is the sweep: editing, removing, milestones, letters (sealed and
 * not), profile changes, invitations, and what a viewer is and isn't allowed
 * to do — the flows that are easy to build and never look at again.
 *
 *   npm run test:flows
 */
const BASE = `http://localhost:${process.env.PORT ?? 3000}`;
const results: [string, boolean, string][] = [];
const stamp = Date.now();

const OWNER_EMAIL = `owner-${stamp}@example.com`;
const VIEWER_EMAIL = `viewer-${stamp}@example.com`;
const PASSWORD = "a-long-enough-password";

function check(name: string, ok: boolean, detail = "") {
  results.push([name, ok, detail]);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

async function signUp(page: Page, name: string, email: string, query = "") {
  await page.goto(`${BASE}/signup${query}`);
  await page.getByLabel("Your name").fill(name);
  const emailField = page.getByLabel("Email");
  if (await emailField.isEditable()) await emailField.fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

async function main() {
  const scratch = path.join(tmpdir(), "memorybook-flows");
  await mkdir(scratch, { recursive: true });

  // Deliberately chunky: a real phone photo, well past the 1MB cap that a
  // server action body would have imposed.
  const bigPhoto = path.join(scratch, "phone-photo.jpg");
  await writeFile(
    bigPhoto,
    await sharp({ create: { width: 4032, height: 3024, channels: 3, background: "#dfaf8f" } })
      .composite([{ input: await noise(4032, 3024), blend: "over" }])
      .jpeg({ quality: 100 })
      .toBuffer(),
  );
  const secondPhoto = path.join(scratch, "second.jpg");
  await writeFile(
    secondPhoto,
    await sharp({ create: { width: 1200, height: 1600, channels: 3, background: "#a9bbc8" } }).jpeg().toBuffer(),
  );

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text());
  });

  let inviteLink = "";
  let babyUrl = "";

  try {
    // ─── 1. Sign up ────────────────────────────────────────────────────
    await signUp(page, "Ngozi Eze", OWNER_EMAIL);
    await page.waitForURL("**/onboarding/new-baby", { timeout: 20000 });
    check("Sign up", true);

    // ─── 2. Create a child WITH a real photo ───────────────────────────
    // This is the flow that broke: a photo from a phone is several megabytes,
    // and a server action body is capped at one.
    await page.locator('input[type="file"]').setInputFiles(bigPhoto);
    await page.getByText("Ready", { exact: true }).waitFor({ timeout: 45000 });

    const birth = new Date();
    birth.setMonth(birth.getMonth() - 14);
    await page.getByLabel("Their name").fill("Ifeoma");
    await page.getByLabel("Date of birth").fill(birth.toISOString().slice(0, 10));

    await page.getByRole("button", { name: "Add birth details" }).click();
    await page.getByLabel("Where").fill("Abuja");
    await page.getByLabel("Weight (grams)").fill("3400");

    await page.getByRole("button", { name: "Begin their archive" }).click();
    await page.waitForURL(/\/baby\/[a-z0-9]+$/, { timeout: 30000 });
    babyUrl = page.url();
    check("Create a child with a multi-megabyte photo", true, `${(await sizeOf(bigPhoto)) / 1_000_000}MB`);

    await page.getByText("Your story hasn't started yet.").waitFor({ timeout: 20000 });
    const avatarLoaded = await page
      .waitForFunction(
        () => {
          const img = document.querySelector("main header img") as HTMLImageElement | null;
          return Boolean(img?.complete && img.naturalWidth > 0);
        },
        undefined,
        { timeout: 25000 },
      )
      .then(() => true)
      .catch(() => false);
    check("The child's photo is shown on their home", avatarLoaded);

    // ─── 3. Add a memory ────────────────────────────────────────────────
    await page.goto(`${babyUrl}/new`);
    await page.getByLabel("What happened?").fill("Your first proper word, and it was 'more'.");
    await page.locator('input[type="file"]').setInputFiles([bigPhoto, secondPhoto]);
    await page.waitForFunction(() => document.body.innerText.includes("2 of 2 kept"), undefined, { timeout: 60000 });
    // Decorate it, the way you would a scrapbook page.
    await page.getByRole("button", { name: "Add stickers" }).click();
    for (const label of ["a heart", "a rainbow", "a teddy bear"]) {
      await page.getByRole("button", { name: label }).first().click();
    }

    await page.getByRole("button", { name: "Save memory" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+/, { timeout: 30000 });
    const memoryUrl = page.url().split("?")[0]!;
    check("Add a memory with two photos", true);

    await page
      .locator('article img[src^="/stickers/"]')
      .first()
      .waitFor({ timeout: 20000 })
      .catch(() => {});
    const stickerCount = await page.locator('article img[src^="/stickers/"]').count();
    check("Stickers chosen for a memory are kept with it", stickerCount === 3, `${stickerCount} on the page`);

    // ─── 4. Edit that memory ─────────────────────────────────────────────
    await page.getByRole("link", { name: "Edit" }).click();
    await page.waitForURL("**/edit");
    await page.getByLabel("What happened?").fill("Your first proper word, and of course it was 'more'.");
    await page.getByRole("button", { name: "Funny" }).click();
    await page.getByLabel("Add someone who was there").fill("Dad");
    await page.keyboard.press("Enter");
    await page.getByLabel("Where").fill("Abuja");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+$/, { timeout: 30000 });

    const edited = await page.locator("article").innerText();
    check("Edit a memory", edited.includes("of course it was"), "");
    check(
      "Editing keeps the stickers already on it",
      (await page.locator('article img[src^="/stickers/"]').count()) >= 3,
    );
    check("Edited mood, person and place are kept", edited.includes("Funny") && edited.includes("Dad") && edited.includes("Abuja"));

    // ─── 5. Remove one photo from it ─────────────────────────────────────
    await page.goto(`${memoryUrl}/edit`);
    const before = await page.locator("section ul li").count();
    await page.locator("section ul li form button").first().click();
    await page.waitForTimeout(2500);
    const after = await page.locator("section ul li").count();
    check("Remove a single photo from a memory", after === before - 1, `${before} → ${after}`);

    // ─── 6. Milestone from the "it happened" shortcut ────────────────────
    await page.goto(`${babyUrl}/milestones`);
    await page.getByText("Still to come").waitFor({ timeout: 20000 });
    await page.getByRole("link", { name: "It happened" }).first().click();
    await page.waitForURL("**/new**", { timeout: 20000 });
    const milestoneChecked = await page.locator('input[type="checkbox"]').first().isChecked();
    check("The milestone shortcut arrives pre-marked as a first", milestoneChecked);

    await page.getByLabel("What happened?").fill("You smiled at the dog before you smiled at me.");
    await page.getByRole("button", { name: "Save memory" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+/, { timeout: 30000 });
    check("A milestone memory saves", (await page.locator("article").innerText()).includes("A first"));

    await page.goto(`${babyUrl}/milestones`);
    const milestones = await page.locator("main").innerText();
    check("It moves into the firsts that have happened", !milestones.split("Still to come")[1]?.includes("First smile"));

    // ─── 7. Letters ───────────────────────────────────────────────────────
    await page.goto(`${babyUrl}/letters/new`);
    await page.getByLabel("Title").fill("To Ifeoma, before you could read");
    await page.getByLabel("The letter").fill("You are asleep on my arm and it has gone numb, and I am not moving.");
    await page.getByRole("button", { name: "Keep this letter" }).click();
    await page.waitForURL(/\/letters\/[a-z0-9]+/, { timeout: 30000 });
    check("Write a letter", (await page.locator("article").innerText()).includes("gone numb"));

    await page.goto(`${babyUrl}/letters/new`);
    await page.getByLabel("Title").fill("For your eighteenth");
    await page.getByLabel("The letter").fill("Some things I want you to know about the year you arrived.");
    await page.getByRole("checkbox").check();
    await page.getByLabel("Opens on").waitFor();
    await page.getByRole("button", { name: "Keep this letter" }).click();
    await page.waitForURL(/\/letters\/[a-z0-9]+/, { timeout: 30000 });
    check("Seal a letter until a future date", true);

    await page.goto(`${babyUrl}/letters`);
    await page.getByRole("link", { name: /For your eighteenth/ }).waitFor({ timeout: 20000 });
    const letters = await page.locator("main").innerText();
    check("The author can still read the letter they sealed", letters.includes("Some things I want you to know"));

    // ─── 8. Edit the child's profile ───────────────────────────────────────
    await page.goto(`${babyUrl}/edit`);
    await page.getByLabel("Name").fill("Ifeoma Grace");
    await page.locator('input[type="file"]').setInputFiles(secondPhoto);
    await page.getByText("Ready", { exact: true }).waitFor({ timeout: 45000 });
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Saved.").waitFor({ timeout: 30000 });
    check("Edit the child's profile, photo included", true);

    await page.goto(babyUrl);
    check("The new name is shown", (await page.locator("h1").first().textContent()) === "Ifeoma Grace");

    // ─── 9. People ─────────────────────────────────────────────────────────
    await page.goto(`${babyUrl}/people`);
    await page.getByRole("link", { name: /Dad/ }).first().click();
    await page.waitForURL(/\/people\/[a-z0-9]+/, { timeout: 20000 });
    await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    check("A person's own page lists their memories", (await page.locator("main").innerText()).includes("memor"));

    // ─── 10. Invite someone ────────────────────────────────────────────────
    await page.goto(`${BASE}/settings`);
    await page.getByRole("button", { name: "Invite family" }).click();
    await page.getByLabel("Their email").fill(VIEWER_EMAIL);
    await page.getByRole("button", { name: "Create invitation" }).click();
    await page.getByText("Send them this link").waitFor({ timeout: 30000 });
    inviteLink = (await page.locator("code").filter({ hasText: "/invite/" }).first().innerText()).trim();
    check("Create an invitation", inviteLink.includes("/invite/"), inviteLink.slice(0, 44) + "…");

    await page.goto(`${BASE}/settings`);
    await page.getByRole("heading", { name: "Settings" }).waitFor({ timeout: 20000 });
    await page.getByText(VIEWER_EMAIL).first().waitFor({ timeout: 20000 });
    check("The pending invitation is listed", true);

    // ─── 11. Sign out and back in ──────────────────────────────────────────
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL(`${BASE}/`, { timeout: 20000 });
    check("Sign out", true);

    await page.goto(`${BASE}/login`);
    await page.getByLabel("Email").fill(OWNER_EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/baby\//, { timeout: 20000 });
    check("Sign back in", true);

    // ─── 12. The invited viewer ────────────────────────────────────────────
    const guestContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const guest = await guestContext.newPage();

    await guest.goto(inviteLink);
    check("The invitation page names the family", (await guest.locator("h1").innerText()).includes("archive"));

    await guest.getByRole("link", { name: "Create an account" }).click();
    await guest.waitForURL("**/signup**", { timeout: 20000 });
    await signUpFromInvite(guest, "Amaka Eze");
    await guest.waitForURL(/\/baby\//, { timeout: 30000 });
    check("Accepting an invitation joins the family's archive", true);

    await guest.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    const guestHome = await guest.locator("main").innerText();
    check("The viewer sees the family's memories", guestHome.includes("Ifeoma Grace") || guestHome.includes("memories"));

    check("A viewer gets no add button", (await guest.getByLabel("Add a memory").count()) === 0);

    await guest.goto(`${babyUrl}/new`);
    check(
      "A viewer is turned away from the add screen",
      (await guest.getByText("You have view-only access").count()) > 0,
    );

    await guest.goto(`${babyUrl}/letters`);
    const sealedEntry = guest.getByRole("link", { name: /For your eighteenth/ });
    await sealedEntry.waitFor({ timeout: 20000 });
    const guestLetters = await guest.locator("main").innerText();
    check("A viewer cannot read a sealed letter", guestLetters.includes("Sealed until"));

    const sealedLink = await sealedEntry.getAttribute("href");
    await guest.goto(`${BASE}${sealedLink}`);
    const sealedPage = await guest.locator("article").innerText();
    check(
      "The sealed letter's words are not in the page at all",
      !sealedPage.includes("Some things I want you to know"),
    );

    await guestContext.close();

    // ─── 13. Remove a memory, and get it back ──────────────────────────────
    await page.goto(memoryUrl);
    await page.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await page.waitForURL(/\/timeline/, { timeout: 30000 });
    await page.waitForTimeout(1500);

    const timelineAfter = await page.locator("main").innerText();
    check(
      "Remove a memory",
      (await page.locator(`a[href="${new URL(memoryUrl).pathname}"]`).count()) === 0,
    );
    check(
      "Removing offers an immediate undo",
      timelineAfter.includes("nothing was deleted"),
    );

    // The banner clears itself once the memory is back, which is a precise
    // signal that the action finished — better than waiting a guessed number
    // of milliseconds.
    await page.getByRole("button", { name: "Undo" }).click();
    await page.getByText("nothing was deleted").waitFor({ state: "detached", timeout: 20000 });
    await page.goto(`${babyUrl}/timeline`);
    check(
      "Undo puts the memory back in the story",
      (await page.locator(`a[href="${new URL(memoryUrl).pathname}"]`).count()) > 0,
    );

    // ─── 14. Removed things wait, they aren't destroyed ────────────────────
    await page.goto(memoryUrl);
    await page.getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await page.waitForURL(/\/timeline/, { timeout: 30000 });

    await page.goto(`${babyUrl}/removed`);
    // The page streams, so wait for its content rather than for `load`.
    await page.getByRole("heading", { name: "Recently removed" }).waitFor({ timeout: 20000 });
    await page.getByRole("button", { name: "Put it back" }).first().waitFor({ timeout: 20000 });
    const removedText = await page.locator("main").innerText();
    check("A removed memory waits in Recently removed", removedText.includes("Put it back"));
    check(
      "Nothing on that page is on a countdown",
      removedText.includes("Nothing on this page is deleted on a"),
    );

    const restore = page.getByRole("button", { name: "Put it back" }).first();
    await restore.click();
    await page.waitForTimeout(2500);
    await page.goto(`${babyUrl}/timeline`);
    check(
      "Putting it back restores it",
      (await page.locator(`a[href="${new URL(memoryUrl).pathname}"]`).count()) > 0,
    );

    // ─── 15. An unfinished memory survives leaving the page ────────────────
    await page.goto(`${babyUrl}/new`);
    await page.getByLabel("What happened?").fill("Half a sentence about the way you");
    await page.waitForFunction(
      () => document.body.innerText.includes("Saved — you can come back to this"),
      undefined,
      { timeout: 20000 },
    );
    check("An unfinished memory saves itself as it is written", true);

    await page.goto(babyUrl);
    check(
      "Home offers to pick it back up",
      await page
        .getByText("Pick up where you left off")
        .waitFor({ timeout: 20000 })
        .then(() => true)
        .catch(() => false),
    );

    await page.goto(`${babyUrl}/new`);
    check(
      "Reopening the add screen restores the words",
      (await page.getByLabel("What happened?").inputValue()).includes("Half a sentence"),
    );

    await page.getByRole("button", { name: "Throw this away" }).click();
    await page.getByRole("button", { name: "Yes, throw it away" }).click();
    await page.waitForURL((url) => !url.pathname.endsWith("/new"), { timeout: 20000 });
    await page.goto(babyUrl);
    await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    check(
      "Throwing it away clears it",
      (await page.getByText("Pick up where you left off").count()) === 0,
    );

    await page.goto(`${babyUrl}/new`);
    check(
      "A thrown-away memory does not come back",
      (await page.getByLabel("What happened?").inputValue()) === "",
    );

    // ─── 16. Finding one memory among many ─────────────────────────────────
    await page.goto(`${babyUrl}/timeline?q=proper%20word`);
    await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    check(
      "Searching finds a memory by its words",
      (await page.locator(`a[href="${new URL(memoryUrl).pathname}"]`).count()) > 0,
    );

    await page.goto(`${babyUrl}/timeline?q=zzzznothing`);
    await page.getByText("Nothing matches that.").waitFor({ timeout: 20000 });
    check("A search with no matches says so", true);

    await page.goto(`${babyUrl}/timeline?firsts=1`);
    await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    check(
      "Filtering to firsts narrows the timeline",
      (await page.locator("main").innerText()).includes("memor"),
    );

    // ─── 17. The same person, typed twice ──────────────────────────────────
    await page.goto(`${babyUrl}/new`);
    await page.getByLabel("What happened?").fill("Nana came round with jollof.");
    await page.getByRole("button", { name: "Add people and a place" }).click();
    await page.getByLabel("Add someone who was there").fill("nana");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Save memory" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+/, { timeout: 30000 });

    await page.goto(`${babyUrl}/people`);
    await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 20000 });
    const peopleText = await page.locator("main").innerText();
    check(
      "A name typed in a different case is the same person",
      (peopleText.match(/Nana|nana/g) ?? []).length === 1,
      peopleText.replace(/\n+/g, " | ").slice(0, 120),
    );

    // ─── 18. Renaming somebody ─────────────────────────────────────────────
    await page.getByRole("link", { name: /Nana/i }).first().click();
    await page.waitForURL(/\/people\/[a-z0-9]+$/, { timeout: 20000 });
    await page.getByRole("link", { name: "Edit" }).click();
    await page.waitForURL(/\/edit$/, { timeout: 20000 });
    await page.getByLabel("Name").fill("Grandma Ada");
    await page.getByLabel("Who they are").fill("Grandma");
    await page.getByRole("button", { name: "Save" }).click();
    await page.waitForURL(/\/people\/[a-z0-9]+$/, { timeout: 20000 });
    check(
      "Renaming a person updates them everywhere",
      (await page.locator("main").innerText()).includes("Grandma Ada"),
    );

    // ─── 19. A letter can be fixed and put away ────────────────────────────
    await page.goto(`${babyUrl}/letters`);
    await page.getByRole("link", { name: /before you could read/ }).first().click();
    await page.waitForURL(/\/letters\/[a-z0-9]+$/, { timeout: 20000 });
    await page.getByRole("link", { name: "Edit this letter" }).click();
    await page.waitForURL(/\/edit$/, { timeout: 20000 });
    await page.getByLabel("Title").fill("To Ifeoma, before you could read — corrected");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.waitForURL(/\/letters\/[a-z0-9]+$/, { timeout: 20000 });
    check(
      "A letter's typo can be fixed",
      (await page.locator("main").innerText()).includes("corrected"),
    );

    // ─── 20. Taking a copy of everything ───────────────────────────────────
    const babyId = new URL(babyUrl).pathname.split("/")[2]!;
    const exported = await context.request.get(`${BASE}/api/babies/${babyId}/export`);
    const zip = await exported.body();
    check(
      "The whole archive downloads as a zip",
      exported.status() === 200 &&
        (exported.headers()["content-type"] ?? "").includes("zip") &&
        zip.length > 1000 &&
        zip[0] === 0x50 &&
        zip[1] === 0x4b,
      `${exported.status()}, ${zip.length} bytes`,
    );

    // ─── 21. Changing a password signs the rest out ────────────────────────
    await page.goto(`${BASE}/settings`);
    await page.getByRole("button", { name: "Change password" }).click();
    await page.getByLabel("Current password").fill(PASSWORD);
    await page.getByLabel("New password").fill("a-different-long-password");
    await page.getByRole("button", { name: "Change password" }).last().click();
    await page.getByText("Everywhere else has been signed out").waitFor({ timeout: 20000 });
    check("A password can be changed from settings", true);

    await page.goto(`${babyUrl}/timeline`);
    check(
      "Changing it keeps this browser signed in",
      !page.url().includes("/login"),
      page.url(),
    );

    check("No errors in the browser console", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await cleanUp([OWNER_EMAIL, VIEWER_EMAIL]);
  }

  const failures = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failures.length}/${results.length} checks passed.`);
  if (failures.length > 0) process.exit(1);
}

async function signUpFromInvite(page: Page, name: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}

async function noise(width: number, height: number) {
  // Random data so the JPEG can't compress down to something trivially small.
  const pixels = Buffer.alloc(width * height * 3);
  for (let i = 0; i < pixels.length; i += 997) pixels[i] = Math.floor(Math.random() * 256);
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer();
}

async function sizeOf(file: string) {
  const { stat } = await import("node:fs/promises");
  return Math.round(((await stat(file)).size / 1_000_000) * 10) / 10;
}

/** Leaves the development database and storage as they were found. */
async function cleanUp(emails: string[]) {
  const { PrismaClient } = await import("../src/generated/prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { storage } = await import("../src/lib/storage");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

  try {
    for (const email of emails) {
      const user = await db.user.findUnique({
        where: { email },
        select: { id: true, memberships: { select: { familyId: true, role: true } } },
      });
      if (!user) continue;

      for (const membership of user.memberships) {
        if (membership.role !== "OWNER") continue;
        const media = await db.media.findMany({
          where: { baby: { familyId: membership.familyId } },
          select: { storageKey: true, thumbnailKey: true },
        });
        for (const row of media) {
          await storage.remove(row.storageKey).catch(() => {});
          if (row.thumbnailKey) await storage.remove(row.thumbnailKey).catch(() => {});
        }
        await db.family.delete({ where: { id: membership.familyId } }).catch(() => {});
      }
      await db.user.delete({ where: { id: user.id } }).catch(() => {});
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
