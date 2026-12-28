BEGIN;

-- CreateTable
CREATE TABLE "ListShare" (
    "listId" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListShare_pkey" PRIMARY KEY ("listId")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "translationId" TEXT,
    "officialTranslationId" TEXT,
    "intervalDays" INTEGER NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_one_source" CHECK (num_nonnulls("translationId", "officialTranslationId") = 1),
    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ListShare_digest_key" ON "ListShare"("digest");

-- CreateIndex
CREATE INDEX "Review_userId_dueAt_idx" ON "Review"("userId", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "Review_userId_translationId_key" ON "Review"("userId", "translationId");

-- CreateIndex
CREATE UNIQUE INDEX "Review_userId_officialTranslationId_key" ON "Review"("userId", "officialTranslationId");

-- AddForeignKey
ALTER TABLE "ListShare" ADD CONSTRAINT "ListShare_listId_fkey" FOREIGN KEY ("listId") REFERENCES "List"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_translationId_fkey" FOREIGN KEY ("translationId") REFERENCES "TranslationWord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_officialTranslationId_fkey" FOREIGN KEY ("officialTranslationId") REFERENCES "OfficialTranslationWord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
