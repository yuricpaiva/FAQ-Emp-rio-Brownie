-- CreateTable
CREATE TABLE "PurchaseOrderEditHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "orderId" INTEGER NOT NULL,
    "actorId" INTEGER NOT NULL,
    "changesJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PurchaseOrderEditHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PurchaseOrderEditHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "PurchaseOrderEditHistory_orderId_createdAt_idx" ON "PurchaseOrderEditHistory"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "PurchaseOrderEditHistory_actorId_createdAt_idx" ON "PurchaseOrderEditHistory"("actorId", "createdAt");
