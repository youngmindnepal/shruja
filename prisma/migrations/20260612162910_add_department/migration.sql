/*
  Warnings:

  - You are about to drop the `BatchStudent` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "BatchStudent" DROP CONSTRAINT "BatchStudent_batchId_fkey";

-- DropForeignKey
ALTER TABLE "BatchStudent" DROP CONSTRAINT "BatchStudent_departmentId_fkey";

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "departmentId" INTEGER;

-- DropTable
DROP TABLE "BatchStudent";

-- CreateIndex
CREATE INDEX "Student_departmentId_idx" ON "Student"("departmentId");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
