-- DropIndex
DROP INDEX "Media_babyId_kind_createdAt_idx";

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "occurredOn" DATE;

-- CreateIndex
CREATE INDEX "Media_babyId_kind_occurredOn_id_idx" ON "Media"("babyId", "kind", "occurredOn" DESC, "id" DESC);
