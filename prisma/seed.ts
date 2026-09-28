import "../scripts/load-env";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import { processImage } from "../src/lib/media/process";
import { buildStorageKey, storage } from "../src/lib/storage";
import { placeholderImage } from "./seed-images";

/**
 * A small, real archive to develop against.
 *
 * The family is Nigerian, the memories are ordinary, and not all of them are
 * happy — a seed made only of milestones would quietly push the product
 * towards being a baby tracker. Dates are anchored to today so the timeline
 * always has a few months of story in it, whenever this is run.
 */
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const DEMO_EMAIL = "chidinma@example.com";
const DEMO_PASSWORD = "memorybook-demo";

function daysAgo(days: number): Date {
  const now = new Date();
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

type SeedMemory = {
  daysAfterBirth: number;
  body: string;
  mood?: "HAPPY" | "EMOTIONAL" | "FUNNY" | "DIFFICULT" | "SPECIAL";
  kind?: "MOMENT" | "MILESTONE";
  title?: string;
  milestoneKey?: string;
  people?: string[];
  location?: string;
  stickers?: string[];
  photos?: [number, number][];
};

const BIRTH_DAYS_AGO = 96;

const MEMORIES: SeedMemory[] = [
  {
    daysAfterBirth: 0,
    body: "The day you came into our world.\n\nYou arrived at 6:42 in the morning, 3.2kg and absolutely tiny. Mum couldn't stop smiling, even though she'd been awake for two days.\n\nYou spent most of the day asleep. Dad called Grandma four times before lunch.",
    stickers: ["heart", "star", "first-night-home"],
    mood: "EMOTIONAL",
    people: ["Mum", "Dad"],
    location: "Lagos",
    photos: [[1400, 1750], [1600, 1200]],
  },
  {
    daysAfterBirth: 3,
    body: "Your first night at home.\n\nWe put you down in the cot we'd spent a whole Saturday building, and you slept for forty minutes before deciding you'd rather be held. So you were held.",
    stickers: ["moon", "teddy"],
    mood: "HAPPY",
    people: ["Mum", "Dad"],
    location: "Lagos",
    photos: [[1500, 1500]],
  },
  {
    daysAfterBirth: 4,
    body: "Your first bath.\n\nYou hated every second of it and let the entire street know. By the end you were clean, we were soaked, and everyone had survived.",
    stickers: ["first-bath", "rainbow"],
    mood: "FUNNY",
    kind: "MILESTONE",
    milestoneKey: "first-bath",
    people: ["Mum", "Dad"],
    photos: [[1400, 1050], [1200, 1500], [1500, 1125]],
  },
  {
    daysAfterBirth: 8,
    body: "Grandma came from Ibadan to meet you.\n\nShe held you for three hours and refused every offer of tea. She says you have your great-grandmother's forehead.",
    stickers: ["heart", "flower"],
    mood: "SPECIAL",
    people: ["Grandma", "Mum"],
    location: "Lagos",
    photos: [[1600, 1200], [1400, 1400]],
  },
  {
    daysAfterBirth: 11,
    body: "Today was difficult.\n\nYou cried for most of the night and I had absolutely no idea what I was doing. I sat on the floor of the hallway at 3am and cried a little too.\n\nThen you fell asleep on my chest, and stayed there until morning. We'll both forget this night eventually. I'm writing it down anyway, because it was real.",
    stickers: ["moon"],
    mood: "DIFFICULT",
    people: ["Mum"],
  },
  {
    daysAfterBirth: 21,
    title: "Naming ceremony",
    body: "Your naming ceremony.\n\nThe house was full from ten in the morning. Auntie Promise brought far too much jollof and Uncle Tobi brought a speaker nobody had asked for.\n\nYou slept through almost all of it.",
    stickers: ["naming-ceremony", "gift", "music-note", "star"],
    mood: "SPECIAL",
    kind: "MILESTONE",
    milestoneKey: "naming-ceremony",
    people: ["Mum", "Dad", "Grandma", "Auntie Promise", "Uncle Tobi"],
    location: "Lagos",
    photos: [[1600, 1067], [1200, 1500], [1500, 1125], [1400, 1400], [1600, 1200]],
  },
  {
    daysAfterBirth: 34,
    body: "First family photo where everyone is awake and facing roughly the same direction. It took eleven attempts.",
    stickers: ["camera"],
    mood: "FUNNY",
    people: ["Mum", "Dad"],
    photos: [[1800, 1200]],
  },
  {
    daysAfterBirth: 45,
    body: "You finally smiled at Mum.\n\nA proper one, not the ones we'd been pretending were smiles for weeks. She was telling you about her day and you just looked up and smiled, like you'd understood all of it.",
    stickers: ["first-smile", "sun", "heart"],
    mood: "EMOTIONAL",
    kind: "MILESTONE",
    milestoneKey: "first-smile",
    people: ["Mum"],
    photos: [[1400, 1750]],
  },
  {
    daysAfterBirth: 58,
    body: "Your first trip outside that wasn't to a hospital. We walked to the end of the road and back. You watched the trees the entire way.",
    stickers: ["butterfly", "sun"],
    mood: "HAPPY",
    people: ["Dad"],
    location: "Lagos",
    photos: [[1600, 1200], [1200, 1600]],
  },
  {
    daysAfterBirth: 71,
    body: "You laughed today.\n\nDad was pretending to drop his phone over and over and you found it the funniest thing that has ever happened to anyone.",
    stickers: ["first-laugh", "balloon"],
    mood: "FUNNY",
    kind: "MILESTONE",
    milestoneKey: "first-laugh",
    people: ["Dad", "Mum"],
    photos: [[1500, 1500]],
  },
  {
    daysAfterBirth: 84,
    body: "We went to Grandma's house in Ibadan for the weekend. You met three cousins, two goats and an enormous amount of opinion about how you should be dressed.",
    stickers: ["rainbow", "gift"],
    mood: "HAPPY",
    people: ["Grandma", "Mum", "Dad", "Auntie Promise"],
    location: "Ibadan",
    photos: [[1600, 1067], [1400, 1400]],
  },
  {
    daysAfterBirth: 92,
    body: "Nothing happened today.\n\nYou slept, you ate, you stared at the ceiling fan for a very long time. I want to remember the ordinary days too.",
    stickers: ["cloud", "bottle"],
    people: ["Mum"],
    photos: [[1500, 1125]],
  },
];

const LETTERS = [
  {
    title: "To Amara, on your first day",
    daysAfterBirth: 0,
    body: "To Amara,\n\nYou probably won't remember today. But I will.\n\nYou were nine minutes old when they put you on my chest, and you stopped crying almost straight away, as though you'd decided we were going to be alright.\n\nI don't know what kind of person you'll be. I know I'm going to love you for the rest of my life.\n\nLove,\nMum",
  },
  {
    title: "For you, on your eighteenth birthday",
    daysAfterBirth: 30,
    unlockOnEighteenth: true,
    body: "To Amara,\n\nI'm writing this while you're asleep on my shoulder, three days after your naming ceremony, and you are very small.\n\nBy the time you read this you'll be taller than me and you'll have opinions about everything, which is exactly as it should be.\n\nThere are some things I want you to know about the year you were born, and about the people who were so glad you'd arrived. They're all in here.\n\nLove,\nMum",
  },
];

async function main() {
  console.log("Clearing previous seed data…");
  await clearPreviousSeed();

  const birthDate = daysAgo(BIRTH_DAYS_AGO);

  const user = await db.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Chidinma Adeyemi",
      passwordHash: await hashPassword(DEMO_PASSWORD),
    },
  });

  const family = await db.family.create({
    data: { name: "Adeyemi family", members: { create: { userId: user.id, role: "OWNER" } } },
  });

  const baby = await db.baby.create({
    data: {
      familyId: family.id,
      name: "Amara",
      birthDate,
      birthTime: "06:42",
      birthWeightGrams: 3200,
      birthHeightCm: 49,
      birthPlace: "Lagos",
      bio: "Arrived in a hurry on a Tuesday morning, and has been in a hurry ever since.",
    },
  });

  console.log(`Created ${baby.name}, born ${birthDate.toISOString().slice(0, 10)}`);

  const avatar = await processImage(await placeholderImage(3, 900, 900));
  const avatarKey = buildStorageKey({ familyId: family.id, babyId: baby.id, on: birthDate, extension: "jpg", variant: "thumb" });
  await storage.put(avatarKey, avatar.thumbnail.body, avatar.thumbnail.mimeType);
  await db.baby.update({ where: { id: baby.id }, data: { avatarKey } });

  const peopleNames = ["Mum", "Dad", "Grandma", "Auntie Promise", "Uncle Tobi"];
  const people = new Map<string, string>();
  for (const name of peopleNames) {
    const person = await db.person.create({ data: { familyId: family.id, name } });
    people.set(name, person.id);
  }

  const locations = new Map<string, string>();
  for (const name of ["Lagos", "Ibadan"]) {
    const location = await db.location.create({ data: { familyId: family.id, name } });
    locations.set(name, location.id);
  }

  let photoSeed = 0;

  for (const entry of MEMORIES) {
    const occurredOn = daysAgo(BIRTH_DAYS_AGO - entry.daysAfterBirth);

    const memory = await db.memory.create({
      data: {
        babyId: baby.id,
        authorId: user.id,
        kind: entry.kind ?? "MOMENT",
        title: entry.title ?? null,
        body: entry.body,
        occurredOn,
        mood: entry.mood ?? null,
        stickers: entry.stickers ?? [],
        locationId: entry.location ? locations.get(entry.location)! : null,
        people: {
          createMany: { data: (entry.people ?? []).map((name) => ({ personId: people.get(name)! })) },
        },
      },
    });

    for (const [index, [width, height]] of (entry.photos ?? []).entries()) {
      const processed = await processImage(await placeholderImage(photoSeed++, width, height));

      const storageKey = buildStorageKey({ familyId: family.id, babyId: baby.id, on: occurredOn, extension: "jpg" });
      const thumbnailKey = buildStorageKey({ familyId: family.id, babyId: baby.id, on: occurredOn, extension: "jpg", variant: "thumb" });

      await storage.put(storageKey, processed.primary.body, processed.primary.mimeType);
      await storage.put(thumbnailKey, processed.thumbnail.body, processed.thumbnail.mimeType);

      await db.media.create({
        data: {
          babyId: baby.id,
          memoryId: memory.id,
          uploadedById: user.id,
          kind: "IMAGE",
          storageKey,
          thumbnailKey,
          mimeType: processed.primary.mimeType,
          sizeBytes: processed.primary.body.byteLength,
          width: processed.width,
          height: processed.height,
          placeholder: processed.placeholder,
          position: index,
          occurredOn,
        },
      });
    }

    if (entry.milestoneKey) {
      await db.milestone.create({
        data: {
          babyId: baby.id,
          key: entry.milestoneKey,
          title: entry.title ?? milestoneTitle(entry.milestoneKey),
          achievedOn: occurredOn,
          memoryId: memory.id,
        },
      });
    }
  }

  for (const letter of LETTERS) {
    const writtenOn = daysAgo(BIRTH_DAYS_AGO - letter.daysAfterBirth);
    const unlockOn = letter.unlockOnEighteenth
      ? new Date(Date.UTC(birthDate.getUTCFullYear() + 18, birthDate.getUTCMonth(), birthDate.getUTCDate()))
      : null;

    await db.letter.create({
      data: {
        babyId: baby.id,
        authorId: user.id,
        title: letter.title,
        body: letter.body,
        writtenOn,
        unlockOn,
      },
    });
  }

  const counts = await Promise.all([
    db.memory.count({ where: { babyId: baby.id } }),
    db.media.count({ where: { babyId: baby.id } }),
    db.milestone.count({ where: { babyId: baby.id } }),
    db.letter.count({ where: { babyId: baby.id } }),
  ]);

  console.log(`\nSeeded ${counts[0]} memories, ${counts[1]} photos, ${counts[2]} milestones, ${counts[3]} letters.`);
  console.log(`\nSign in with  ${DEMO_EMAIL}  /  ${DEMO_PASSWORD}\n`);
}

/**
 * The family goes first: deleting it cascades through babies, memories and
 * media. The user is only removed afterwards, because a User is deliberately
 * not allowed to cascade away the memories they wrote — an archive outliving
 * an account is the whole point.
 */
async function clearPreviousSeed() {
  const families = await db.family.findMany({ where: { name: "Adeyemi family" }, select: { id: true } });

  for (const family of families) {
    const media = await db.media.findMany({
      where: { baby: { familyId: family.id } },
      select: { storageKey: true, thumbnailKey: true },
    });
    const avatars = await db.baby.findMany({
      where: { familyId: family.id, avatarKey: { not: null } },
      select: { avatarKey: true },
    });

    for (const row of media) {
      await storage.remove(row.storageKey).catch(() => {});
      if (row.thumbnailKey) await storage.remove(row.thumbnailKey).catch(() => {});
    }
    for (const row of avatars) {
      if (row.avatarKey) await storage.remove(row.avatarKey).catch(() => {});
    }

    await db.family.delete({ where: { id: family.id } });
  }

  await db.user.deleteMany({ where: { email: DEMO_EMAIL } });
}

function milestoneTitle(key: string): string {
  return key.replace(/-/g, " ").replace(/^./, (character) => character.toUpperCase());
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
