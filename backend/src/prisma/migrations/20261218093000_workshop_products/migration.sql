-- CreateTable
CREATE TABLE "WorkshopProduct" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "baseEverestItemId" TEXT,
    "baseEverestCode" TEXT,
    "baseName" TEXT,
    "yieldQuantity" DECIMAL NOT NULL DEFAULT 1,
    "yieldUnit" TEXT NOT NULL DEFAULT 'UN',
    "targetPriceCents" INTEGER,
    "costsUpdatedAt" DATETIME,
    "duplicatedFromId" INTEGER,
    "createdById" INTEGER,
    "createdByName" TEXT NOT NULL DEFAULT '',
    "updatedById" INTEGER,
    "updatedByName" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "WorkshopProductItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "workshopProductId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "everestItemId" TEXT NOT NULL,
    "everestCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "componentType" TEXT NOT NULL DEFAULT 'INSUMO',
    "everestComponentType" INTEGER,
    "quantity" DECIMAL NOT NULL,
    "utilizationPercent" DECIMAL NOT NULL DEFAULT 100,
    "unitCost" DECIMAL,
    "costSource" TEXT,
    "activeSnapshot" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "WorkshopProductItem_workshopProductId_fkey" FOREIGN KEY ("workshopProductId") REFERENCES "WorkshopProduct" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "WorkshopProduct_updatedAt_idx" ON "WorkshopProduct"("updatedAt");

-- CreateIndex
CREATE INDEX "WorkshopProduct_name_idx" ON "WorkshopProduct"("name");

-- CreateIndex
CREATE INDEX "WorkshopProductItem_workshopProductId_position_idx" ON "WorkshopProductItem"("workshopProductId", "position");
