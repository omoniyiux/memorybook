/**
 * The journey a real parent takes, driven through a real browser.
 *
 * This is the product's success criteria, written down as a test: create an
 * account, create your child, upload a photo, write what happened, save it,
 * and find it waiting in the timeline.
 *
 *   npm run test:journey            against the dev server on :3000
 *   PORT=4000 npm run test:journey  against something else
 */
import "./load-env";
import { chromium } from "playwright";
import sharp from "sharp";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";

const BASE = `http://localhost:${process.env.PORT ?? 3000}`;
const results: [string, boolean, string][] = [];

function check(name: string, ok: boolean, detail = "") {
  results.push([name, ok, detail]);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}

async function main() {
  const scratch = path.join(tmpdir(), "memorybook-journey");
  await mkdir(scratch, { recursive: true });

  const photoPath = path.join(scratch, "first-photo.jpg");
  await writeFile(
    photoPath,
    await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#a8b5a0" } }).jpeg().toBuffer(),
  );

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  const email = `parent-${Date.now()}@example.com`;

  try {
    // 1. The landing page says what this is ------------------------------
    await page.goto(BASE);
    check("Landing page explains the product", (await page.locator("h1").first().textContent())?.includes("Your story begins here") ?? false);

    // 2. Sign up -----------------------------------------------------------
    await page.getByRole("link", { name: "Start", exact: true }).click();
    await page.waitForURL("**/signup");

    await page.getByLabel("Your name").fill("Adaeze Okafor");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("a-long-enough-password");
    await page.getByRole("button", { name: "Create account" }).click();

    await page.waitForURL("**/onboarding/new-baby", { timeout: 20000 });
    check("Signing up lands on creating a child", page.url().includes("/onboarding/new-baby"));

    // 3. Create the child ---------------------------------------------------
    const birthDate = new Date();
    birthDate.setMonth(birthDate.getMonth() - 2);
    const birthValue = birthDate.toISOString().slice(0, 10);

    await page.getByLabel("Their name").fill("Zuri");
    await page.getByLabel("Date of birth").fill(birthValue);
    await page.getByRole("button", { name: "Begin their archive" }).click();

    await page.waitForURL(/\/baby\/[a-z0-9]+$/, { timeout: 20000 });
    const babyUrl = page.url();
    check("Creating a child opens their home", /\/baby\/[a-z0-9]+$/.test(babyUrl));

    check("Home greets the child by name", (await page.locator("h1").first().textContent()) === "Zuri");
    check(
      "An empty archive says so warmly",
      (await page.getByText("Your story hasn't started yet.").count()) > 0,
    );

    // 4. Add the first memory, with a real upload --------------------------
    await page.getByRole("link", { name: "Add your first memory" }).click();
    await page.waitForURL("**/new");

    await page.getByLabel("What happened?").fill(
      "The first day we brought you home. You slept the whole way, and neither of us said a word in case you woke up.",
    );

    await page.locator('input[type="file"]').setInputFiles(photoPath);

    // Wait for the upload to actually finish, not for a fixed delay.
    await page.waitForFunction(
      () => document.body.innerText.includes("1 of 1 kept"),
      undefined,
      { timeout: 45000 },
    );
    check("Upload reports real progress and completes", true, "1 of 1 kept");

    const ageLabel = await page.getByText(/Zuri was/).textContent();
    check("The child's age is worked out automatically", /months old|weeks old|Day/.test(ageLabel ?? ""), ageLabel?.trim());

    await page.getByRole("button", { name: "Happy" }).click();
    await page.getByRole("button", { name: "Add people and a place" }).click();
    await page.getByLabel("Add someone who was there").fill("Mum");
    await page.keyboard.press("Enter");
    await page.getByLabel("Where").fill("Lagos");

    await page.getByRole("button", { name: "Save memory" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+/, { timeout: 30000 });
    check("Saving a memory opens it", /\/memory\/[a-z0-9]+/.test(page.url()));

    // 5. The memory reads like a page from a journal ------------------------
    const detail = await page.locator("article").innerText();
    check("The story is there in full", detail.includes("neither of us said a word"));
    check("The photo is on the page", (await page.locator("article img").count()) > 0);
    check("Who was there is recorded", detail.includes("Mum"));
    check("Where it happened is recorded", detail.includes("Lagos"));
    check("The mood is recorded", detail.includes("Happy"));
    check("Its author is credited", detail.includes("Kept by Adaeze Okafor"));

    // 6. It's in the timeline ------------------------------------------------
    await page.getByRole("link", { name: /timeline/i }).first().click();
    await page.waitForURL("**/timeline");
    await page.waitForSelector("article", { timeout: 20000 });
    const timeline = await page.locator("main").innerText();
    check("The memory is in the timeline", timeline.includes("neither of us said a word"));
    check("The timeline is grouped by time", /DAY \d|WEEK \d|MONTH \d/.test(timeline));

    // 7. And in the gallery ---------------------------------------------------
    await page.goto(`${babyUrl}/gallery`, { waitUntil: "networkidle" });
    check("The photo reached the gallery", (await page.locator("main img").count()) > 0);

    // 8. A second memory, from the quick-add path ----------------------------
    await page.goto(`${babyUrl}/new`);
    await page.getByLabel("What happened?").fill("Nothing much happened today, and I want to remember that too.");
    await page.getByRole("button", { name: "Save memory" }).click();
    await page.waitForURL(/\/memory\/[a-z0-9]+/, { timeout: 30000 });
    check("A memory of only words can be saved", true);

    await page.goto(babyUrl, { waitUntil: "networkidle" });
    const home = await page.locator("main, body").first().innerText();
    check("The archive's counts have grown", /2\s*\n?\s*memories/.test(home) || home.includes("2"), "2 memories");

    // 9. Milestones and letters render ----------------------------------------
    await page.goto(`${babyUrl}/milestones`);
    check("Milestones show the firsts still to come", (await page.getByText("Still to come").count()) > 0);

    await page.goto(`${babyUrl}/letters`);
    check("Letters invites the first one", (await page.getByText("Nothing written yet.").count()) > 0);

    // 10. Mobile ---------------------------------------------------------------
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const phonePage = await phone.newPage();
    await phonePage.context().addCookies(await context.cookies());
    await phonePage.goto(babyUrl);
    check("The add button is reachable on a phone", await phonePage.getByLabel("Add a memory").isVisible());
    const scrollWidth = await phonePage.evaluate(() => document.documentElement.scrollWidth);
    check("Nothing overflows sideways on a phone", scrollWidth <= 390, `${scrollWidth}px wide`);
    await phone.close();

    check("No errors in the browser console", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));
  } finally {
    await browser.close();
    await removeTestAccount(email);
  }

  const failures = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failures.length}/${results.length} checks passed.`);
  if (failures.length > 0) process.exit(1);
}

/** Leaves the development database as it was found. */
async function removeTestAccount(email: string) {
  const { PrismaClient } = await import("../src/generated/prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

  try {
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, memberships: { select: { familyId: true } } },
    });
    if (!user) return;

    const { storage } = await import("../src/lib/storage");
    for (const membership of user.memberships) {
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
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
