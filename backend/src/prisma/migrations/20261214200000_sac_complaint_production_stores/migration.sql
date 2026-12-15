-- SacComplaint store FKs: SacOption(STORE) -> ProductionStore
-- Mapping is case-insensitive on ProductionStore.displayName.
-- Manual aliases (keep in sync with convert-sac-stores.js MANUAL_LABEL_MAP):
--   casa eb            -> Matriz / MATRIZ
--   frederico          -> Frederico Borges / FREDERICO BORGES
--   sul                -> Loja Sul / LOJA SUL
--   riomar fortaleza   -> Riomar / RIOMAR
--   pk                 -> Riomar PK / RIOMAR PK
-- None-like labels (offenderStoreId NULL + noResponsibleStore = 1):
--   nenhuma, n/a, sem loja, nao informada, cliente, ...
-- Legacy SacOption STORE rows are preserved for validation.

PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_SacComplaint" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "customerName" TEXT NOT NULL,
    "occurrenceDate" DATETIME NOT NULL,
    "problemTypeId" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "purchaseStoreId" INTEGER NOT NULL,
    "suggestedOriginStoreId" INTEGER NOT NULL,
    "offenderStoreId" INTEGER,
    "noResponsibleStore" BOOLEAN NOT NULL DEFAULT false,
    "occurrenceStatusId" INTEGER NOT NULL,
    "complaintText" TEXT NOT NULL,
    "complaintTypeId" INTEGER NOT NULL,
    "actionTaken" TEXT NOT NULL,
    "treatmentOwner" TEXT NOT NULL,
    "observation" TEXT NOT NULL DEFAULT '',
    "resolution" TEXT NOT NULL DEFAULT '',
    "workflowStatus" TEXT NOT NULL DEFAULT 'RASCUNHO',
    "createdById" INTEGER NOT NULL,
    "auditedById" INTEGER,
    "submittedAt" DATETIME,
    "auditedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SacComplaint_problemTypeId_fkey" FOREIGN KEY ("problemTypeId") REFERENCES "SacOption" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "SacOption" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_purchaseStoreId_fkey" FOREIGN KEY ("purchaseStoreId") REFERENCES "ProductionStore" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_suggestedOriginStoreId_fkey" FOREIGN KEY ("suggestedOriginStoreId") REFERENCES "ProductionStore" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_offenderStoreId_fkey" FOREIGN KEY ("offenderStoreId") REFERENCES "ProductionStore" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_occurrenceStatusId_fkey" FOREIGN KEY ("occurrenceStatusId") REFERENCES "SacOption" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_complaintTypeId_fkey" FOREIGN KEY ("complaintTypeId") REFERENCES "SacOption" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SacComplaint_auditedById_fkey" FOREIGN KEY ("auditedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TEMP TABLE "_sac_store_map" (
    "sacOptionId" INTEGER PRIMARY KEY,
    "productionStoreId" INTEGER,
    "isNone" INTEGER NOT NULL DEFAULT 0
);

INSERT INTO "_sac_store_map" ("sacOptionId", "productionStoreId", "isNone")
SELECT
    so."id",
    CASE
        WHEN so."normalizedLabel" IN (
            'nenhuma', 'nenhuma loja', 'nenhuma loja responsavel', 'n/a', 'na', 'sem loja', 'nenhum', 'none',
            'nao informada', 'nao informado', 'cliente'
        ) THEN NULL
        WHEN so."normalizedLabel" = 'casa eb' THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") IN ('matriz')
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        WHEN so."normalizedLabel" = 'frederico' THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") IN ('frederico borges', 'frederico')
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        WHEN so."normalizedLabel" = 'sul' THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") IN ('loja sul', 'sul')
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        WHEN so."normalizedLabel" IN ('riomar fortaleza', 'riomar') THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") IN ('riomar', 'riomar fortaleza')
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        WHEN so."normalizedLabel" = 'pk' THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") IN ('riomar pk', 'pk')
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        WHEN so."normalizedLabel" = 'joquei' THEN (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(replace(replace(ps."displayName", 'ó','o'), 'Ó','o')) IN ('joquei')
               OR lower(ps."displayName") = 'joquei'
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
        ELSE (
            SELECT ps."id" FROM "ProductionStore" ps
            WHERE lower(ps."displayName") = so."normalizedLabel"
               OR lower(
                    replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(
                        ps."displayName",
                        'á','a'), 'à','a'), 'ã','a'), 'â','a'), 'é','e'), 'ê','e'), 'í','i'), 'ó','o'), 'ú','u'), 'ç','c')
               ) = so."normalizedLabel"
            ORDER BY CASE WHEN ps."active" = 1 THEN 0 ELSE 1 END, ps."id"
            LIMIT 1
        )
    END,
    CASE
        WHEN so."normalizedLabel" IN (
            'nenhuma', 'nenhuma loja', 'nenhuma loja responsavel', 'n/a', 'na', 'sem loja', 'nenhum', 'none',
            'nao informada', 'nao informado', 'cliente'
        ) THEN 1
        ELSE 0
    END
FROM "SacOption" so
WHERE so."category" = 'STORE';

INSERT INTO "new_SacComplaint" (
    "id", "customerName", "occurrenceDate", "problemTypeId", "locationId",
    "purchaseStoreId", "suggestedOriginStoreId", "offenderStoreId", "noResponsibleStore",
    "occurrenceStatusId", "complaintText", "complaintTypeId", "actionTaken", "treatmentOwner",
    "observation", "resolution", "workflowStatus", "createdById", "auditedById",
    "submittedAt", "auditedAt", "createdAt", "updatedAt"
)
SELECT
    c."id",
    c."customerName",
    c."occurrenceDate",
    c."problemTypeId",
    c."locationId",
    purchase_map."productionStoreId",
    suggested_map."productionStoreId",
    CASE WHEN COALESCE(offender_map."isNone", 0) = 1 THEN NULL ELSE offender_map."productionStoreId" END,
    CASE WHEN COALESCE(offender_map."isNone", 0) = 1 THEN 1 ELSE 0 END,
    c."occurrenceStatusId",
    c."complaintText",
    c."complaintTypeId",
    c."actionTaken",
    c."treatmentOwner",
    c."observation",
    c."resolution",
    c."workflowStatus",
    c."createdById",
    c."auditedById",
    c."submittedAt",
    c."auditedAt",
    c."createdAt",
    c."updatedAt"
FROM "SacComplaint" c
LEFT JOIN "_sac_store_map" purchase_map ON purchase_map."sacOptionId" = c."purchaseStoreId"
LEFT JOIN "_sac_store_map" suggested_map ON suggested_map."sacOptionId" = c."suggestedOriginStoreId"
LEFT JOIN "_sac_store_map" offender_map ON offender_map."sacOptionId" = c."offenderStoreId";

CREATE TABLE IF NOT EXISTS "SacStoreMigrationReport" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "complaintId" INTEGER,
    "field" TEXT,
    "sacOptionId" INTEGER,
    "sacOptionLabel" TEXT,
    "message" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DELETE FROM "SacStoreMigrationReport";

INSERT INTO "SacStoreMigrationReport" ("kind", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'unmapped_option',
    m."sacOptionId",
    so."label",
    'SacOption STORE sem ProductionStore correspondente'
FROM "_sac_store_map" m
JOIN "SacOption" so ON so."id" = m."sacOptionId"
WHERE m."isNone" = 0 AND m."productionStoreId" IS NULL;

INSERT INTO "SacStoreMigrationReport" ("kind", "complaintId", "field", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'unmapped_complaint_field',
    c."id",
    'purchaseStoreId',
    c."purchaseStoreId",
    so."label",
    'purchaseStoreId não mapeado'
FROM "SacComplaint" c
LEFT JOIN "_sac_store_map" m ON m."sacOptionId" = c."purchaseStoreId"
LEFT JOIN "SacOption" so ON so."id" = c."purchaseStoreId"
WHERE m."productionStoreId" IS NULL;

INSERT INTO "SacStoreMigrationReport" ("kind", "complaintId", "field", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'unmapped_complaint_field',
    c."id",
    'suggestedOriginStoreId',
    c."suggestedOriginStoreId",
    so."label",
    'suggestedOriginStoreId não mapeado'
FROM "SacComplaint" c
LEFT JOIN "_sac_store_map" m ON m."sacOptionId" = c."suggestedOriginStoreId"
LEFT JOIN "SacOption" so ON so."id" = c."suggestedOriginStoreId"
WHERE m."productionStoreId" IS NULL;

INSERT INTO "SacStoreMigrationReport" ("kind", "complaintId", "field", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'unmapped_complaint_field',
    c."id",
    'offenderStoreId',
    c."offenderStoreId",
    so."label",
    'offenderStoreId não mapeado (mantido nulo)'
FROM "SacComplaint" c
LEFT JOIN "_sac_store_map" m ON m."sacOptionId" = c."offenderStoreId"
LEFT JOIN "SacOption" so ON so."id" = c."offenderStoreId"
WHERE c."offenderStoreId" IS NOT NULL AND COALESCE(m."isNone", 0) = 0 AND m."productionStoreId" IS NULL;

INSERT INTO "SacStoreMigrationReport" ("kind", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'mapped_option',
    m."sacOptionId",
    so."label",
    'mapeado para ProductionStore id=' || m."productionStoreId"
FROM "_sac_store_map" m
JOIN "SacOption" so ON so."id" = m."sacOptionId"
WHERE m."productionStoreId" IS NOT NULL;

INSERT INTO "SacStoreMigrationReport" ("kind", "sacOptionId", "sacOptionLabel", "message")
SELECT
    'none_option',
    m."sacOptionId",
    so."label",
    'tratado como nenhuma loja responsável'
FROM "_sac_store_map" m
JOIN "SacOption" so ON so."id" = m."sacOptionId"
WHERE m."isNone" = 1;

DROP TABLE "SacComplaint";
ALTER TABLE "new_SacComplaint" RENAME TO "SacComplaint";

CREATE INDEX "SacComplaint_workflowStatus_occurrenceDate_idx" ON "SacComplaint"("workflowStatus", "occurrenceDate");
CREATE INDEX "SacComplaint_createdById_createdAt_idx" ON "SacComplaint"("createdById", "createdAt");
CREATE INDEX "SacComplaint_purchaseStoreId_occurrenceDate_idx" ON "SacComplaint"("purchaseStoreId", "occurrenceDate");
CREATE INDEX "SacComplaint_suggestedOriginStoreId_occurrenceDate_idx" ON "SacComplaint"("suggestedOriginStoreId", "occurrenceDate");
CREATE INDEX "SacComplaint_offenderStoreId_occurrenceDate_idx" ON "SacComplaint"("offenderStoreId", "occurrenceDate");
CREATE INDEX "SacComplaint_problemTypeId_occurrenceDate_idx" ON "SacComplaint"("problemTypeId", "occurrenceDate");
CREATE INDEX "SacComplaint_complaintTypeId_occurrenceDate_idx" ON "SacComplaint"("complaintTypeId", "occurrenceDate");
CREATE INDEX "SacComplaint_noResponsibleStore_offenderStoreId_workflowStatus_idx" ON "SacComplaint"("noResponsibleStore", "offenderStoreId", "workflowStatus");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
