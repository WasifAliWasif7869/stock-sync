-- Per-branch stock.
--
-- Existing rows all belong to the single location the business has been trading
-- from, so everything is backfilled onto the head branch. A one-branch business
-- is just the one-branch case, so no recorded number changes.

-- AlterEnum
ALTER TYPE "StockMovementType" ADD VALUE 'TRANSFER_IN';
ALTER TYPE "StockMovementType" ADD VALUE 'TRANSFER_OUT';

-- AlterEnum
ALTER TYPE "StockReferenceType" ADD VALUE 'TRANSFER';

-- Guarantee a head branch exists to backfill onto.
INSERT INTO "Branch" ("id", "name", "code", "isActive", "isDefault", "createdAt", "updatedAt")
SELECT 'brnch_head_office_0001', 'Head Office', 'HO', true, true, NOW(), NOW()
WHERE NOT EXISTS (SELECT 1 FROM "Branch");

UPDATE "Branch" SET "isDefault" = true
WHERE "id" = (SELECT "id" FROM "Branch" ORDER BY "createdAt" ASC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "Branch" WHERE "isDefault" = true);

-- CreateTable
CREATE TABLE "StockLevel" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "minStock" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockTransfer" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "fromBranchId" TEXT NOT NULL,
    "toBranchId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockTransferItem" (
    "id" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,

    CONSTRAINT "StockTransferItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StockLevel_branchId_quantity_idx" ON "StockLevel"("branchId", "quantity");
CREATE INDEX "StockLevel_productId_idx" ON "StockLevel"("productId");
CREATE UNIQUE INDEX "StockLevel_productId_branchId_key" ON "StockLevel"("productId", "branchId");
CREATE UNIQUE INDEX "StockTransfer_number_key" ON "StockTransfer"("number");
CREATE INDEX "StockTransfer_fromBranchId_idx" ON "StockTransfer"("fromBranchId");
CREATE INDEX "StockTransfer_toBranchId_idx" ON "StockTransfer"("toBranchId");
CREATE INDEX "StockTransfer_date_idx" ON "StockTransfer"("date");
CREATE INDEX "StockTransferItem_transferId_idx" ON "StockTransferItem"("transferId");
CREATE INDEX "StockTransferItem_productId_idx" ON "StockTransferItem"("productId");

-- Seed one stock level per existing product, holding the whole current balance
-- at the head branch.
INSERT INTO "StockLevel" ("id", "productId", "branchId", "quantity", "minStock", "updatedAt")
SELECT
    'stlvl_' || substr(md5(random()::text || p."id"), 1, 20),
    p."id",
    (SELECT "id" FROM "Branch" WHERE "isDefault" = true LIMIT 1),
    p."stock",
    p."minStock",
    NOW()
FROM "Product" p;

-- AlterTable: add nullable, backfill, then enforce.
ALTER TABLE "Purchase" ADD COLUMN "branchId" TEXT;
ALTER TABLE "Sale" ADD COLUMN "branchId" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN "branchId" TEXT;

UPDATE "Purchase" SET "branchId" = (SELECT "id" FROM "Branch" WHERE "isDefault" = true LIMIT 1) WHERE "branchId" IS NULL;
UPDATE "Sale" SET "branchId" = (SELECT "id" FROM "Branch" WHERE "isDefault" = true LIMIT 1) WHERE "branchId" IS NULL;
UPDATE "StockMovement" SET "branchId" = (SELECT "id" FROM "Branch" WHERE "isDefault" = true LIMIT 1) WHERE "branchId" IS NULL;

ALTER TABLE "Purchase" ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "Sale" ALTER COLUMN "branchId" SET NOT NULL;
ALTER TABLE "StockMovement" ALTER COLUMN "branchId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Purchase_branchId_idx" ON "Purchase"("branchId");
CREATE INDEX "Sale_branchId_idx" ON "Sale"("branchId");
CREATE INDEX "StockMovement_branchId_createdAt_idx" ON "StockMovement"("branchId", "createdAt");
CREATE INDEX "StockMovement_productId_branchId_createdAt_idx" ON "StockMovement"("productId", "branchId", "createdAt");

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockLevel" ADD CONSTRAINT "StockLevel_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockLevel" ADD CONSTRAINT "StockLevel_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_fromBranchId_fkey" FOREIGN KEY ("fromBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_toBranchId_fkey" FOREIGN KEY ("toBranchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockTransfer" ADD CONSTRAINT "StockTransfer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "StockTransfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Sale" ADD CONSTRAINT "Sale_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
