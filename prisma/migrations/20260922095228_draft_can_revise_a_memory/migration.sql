-- AlterTable
ALTER TABLE "MemoryDraft" ADD COLUMN     "memoryId" TEXT;

-- CreateIndex
CREATE INDEX "MemoryDraft_memoryId_idx" ON "MemoryDraft"("memoryId");

-- AddForeignKey
ALTER TABLE "MemoryDraft" ADD CONSTRAINT "MemoryDraft_memoryId_fkey" FOREIGN KEY ("memoryId") REFERENCES "Memory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
