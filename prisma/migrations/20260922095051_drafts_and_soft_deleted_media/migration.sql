-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "draftId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sessionsFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "MemoryDraft" (
    "id" TEXT NOT NULL,
    "babyId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "kind" "MemoryKind" NOT NULL DEFAULT 'MOMENT',
    "title" TEXT,
    "body" TEXT,
    "occurredOn" DATE,
    "mood" "Mood",
    "stickers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "people" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "locationName" TEXT,
    "milestoneKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemoryDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemoryDraft_babyId_authorId_idx" ON "MemoryDraft"("babyId", "authorId");

-- CreateIndex
CREATE INDEX "MemoryDraft_authorId_updatedAt_idx" ON "MemoryDraft"("authorId", "updatedAt");

-- CreateIndex
CREATE INDEX "Media_draftId_idx" ON "Media"("draftId");

-- CreateIndex
CREATE INDEX "Media_babyId_deletedAt_idx" ON "Media"("babyId", "deletedAt");

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "MemoryDraft"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryDraft" ADD CONSTRAINT "MemoryDraft_babyId_fkey" FOREIGN KEY ("babyId") REFERENCES "Baby"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryDraft" ADD CONSTRAINT "MemoryDraft_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
