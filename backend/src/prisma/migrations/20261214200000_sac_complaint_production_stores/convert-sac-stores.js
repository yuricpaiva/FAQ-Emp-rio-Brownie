/**
 * Converte FKs de loja do SAC (SacOption STORE) para ProductionStore.
 *
 * Uso:
 *   node src/prisma/migrations/20261214200000_sac_complaint_production_stores/convert-sac-stores.js [caminho-do-sqlite]
 *
 * Edite MANUAL_LABEL_MAP abaixo para casos especiais (ex.: "Casa EB" -> "Matriz").
 * O script NÃO apaga as SacOption category=STORE.
 */

const fs = require('node:fs');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');

// ---------------------------------------------------------------------------
// Mapeamento manual editável: normalizedLabel da SacOption STORE
// -> displayName da ProductionStore (preferência por loja ativa).
// ---------------------------------------------------------------------------
const MANUAL_LABEL_MAP = {
  'casa eb': 'Matriz',
  matriz: 'Matriz',
  parangaba: 'Parangaba',
  eusebio: 'Eusébio',
  iguatemi: 'Iguatemi',
  frederico: 'Frederico Borges',
  sul: 'Loja Sul',
  'riomar fortaleza': 'Riomar',
  riomar: 'Riomar',
  pk: 'Riomar PK',
  joquei: 'Joquei'
};

const NONE_LABELS = new Set([
  'nenhuma',
  'nenhuma loja',
  'nenhuma loja responsavel',
  'n/a',
  'na',
  'sem loja',
  'nenhum',
  'none',
  'nao informada',
  'nao informado',
  'cliente'
]);

function normalizeLabel(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}

function resolveDbUrl(argvPath) {
  if (argvPath) {
    const absolute = path.resolve(argvPath);
    if (!fs.existsSync(absolute)) throw new Error(`Banco não encontrado: ${absolute}`);
    return `file:${absolute.replace(/\\/g, '/')}`;
  }
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const fallback = path.resolve(__dirname, '../../dev.db');
  return `file:${fallback.replace(/\\/g, '/')}`;
}

function pickProductionStore(storesByNormalizedName, label) {
  const key = normalizeLabel(label);
  const candidates = storesByNormalizedName.get(key) || [];
  if (!candidates.length) return null;
  return candidates.find((store) => store.active) || candidates[0];
}

async function columnExists(prisma, table, column) {
  const rows = await prisma.$queryRawUnsafe(`PRAGMA table_info("${table}")`);
  return rows.some((row) => row.name === column);
}

async function main() {
  const dbUrl = resolveDbUrl(process.argv[2]);
  process.env.DATABASE_URL = dbUrl;
  const prisma = new PrismaClient();
  const report = {
    database: dbUrl,
    mappedOptions: [],
    noneOptions: [],
    unmappedOptions: [],
    unmappedComplaintFields: [],
    convertedComplaints: 0,
    noneResponsibleCount: 0
  };

  try {
    const already = await columnExists(prisma, 'SacComplaint', 'noResponsibleStore');
    const purchaseFk = await prisma.$queryRawUnsafe(`PRAGMA foreign_key_list("SacComplaint")`);
    const purchasePointsToProduction = purchaseFk.some(
      (row) => row.from === 'purchaseStoreId' && row.table === 'ProductionStore'
    );

    if (already && purchasePointsToProduction) {
      let persistedReport = [];
      try {
        persistedReport = await prisma.$queryRawUnsafe(`SELECT * FROM "SacStoreMigrationReport" ORDER BY id ASC`);
      } catch (_) {
        persistedReport = [];
      }
      console.log(JSON.stringify({
        ...report,
        skipped: true,
        reason: 'Migração já aplicada neste banco.',
        persistedReport
      }, null, 2));
      return;
    }

    const [sacStores, productionStores, complaints] = await Promise.all([
      prisma.sacOption.findMany({ where: { category: 'STORE' }, orderBy: { id: 'asc' } }),
      prisma.productionStore.findMany({ orderBy: [{ active: 'desc' }, { id: 'asc' }] }),
      prisma.$queryRawUnsafe(`
        SELECT id, purchaseStoreId, suggestedOriginStoreId, offenderStoreId
        FROM SacComplaint
        ORDER BY id ASC
      `)
    ]);

    const storesByNormalizedName = new Map();
    for (const store of productionStores) {
      const key = normalizeLabel(store.displayName);
      if (!storesByNormalizedName.has(key)) storesByNormalizedName.set(key, []);
      storesByNormalizedName.get(key).push(store);
    }

    const optionMap = new Map();
    for (const option of sacStores) {
      const normalized = option.normalizedLabel || normalizeLabel(option.label);
      if (NONE_LABELS.has(normalized)) {
        optionMap.set(option.id, { type: 'none', option });
        report.noneOptions.push({ id: option.id, label: option.label });
        continue;
      }

      const manualTarget = MANUAL_LABEL_MAP[normalized];
      const matched = manualTarget
        ? pickProductionStore(storesByNormalizedName, manualTarget)
        : pickProductionStore(storesByNormalizedName, option.label);

      if (!matched) {
        optionMap.set(option.id, { type: 'unmapped', option });
        report.unmappedOptions.push({ id: option.id, label: option.label, normalizedLabel: normalized });
        continue;
      }

      optionMap.set(option.id, { type: 'mapped', option, store: matched });
      report.mappedOptions.push({
        sacOptionId: option.id,
        sacOptionLabel: option.label,
        productionStoreId: matched.id,
        productionStoreName: matched.displayName,
        via: manualTarget ? `manual:${manualTarget}` : 'normalized-name'
      });
    }

    const resolveField = (complaintId, field, sacOptionId) => {
      if (sacOptionId == null) return { value: null, none: false };
      const mapped = optionMap.get(Number(sacOptionId));
      if (!mapped) {
        report.unmappedComplaintFields.push({
          complaintId,
          field,
          sacOptionId,
          reason: 'SacOption STORE não encontrada'
        });
        return { value: null, none: false, unmapped: true };
      }
      if (mapped.type === 'none') return { value: null, none: true };
      if (mapped.type === 'unmapped') {
        report.unmappedComplaintFields.push({
          complaintId,
          field,
          sacOptionId: mapped.option.id,
          sacOptionLabel: mapped.option.label,
          reason: 'Sem ProductionStore correspondente'
        });
        return { value: null, none: false, unmapped: true };
      }
      return { value: mapped.store.id, none: false };
    };

    const convertedRows = [];
    for (const complaint of complaints) {
      const purchase = resolveField(complaint.id, 'purchaseStoreId', complaint.purchaseStoreId);
      const suggested = resolveField(complaint.id, 'suggestedOriginStoreId', complaint.suggestedOriginStoreId);
      const offender = resolveField(complaint.id, 'offenderStoreId', complaint.offenderStoreId);

      if (purchase.unmapped || suggested.unmapped || purchase.value == null || suggested.value == null) {
        // Mantém a linha intacta nos campos obrigatórios usando o mapeamento parcial
        // somente quando ambos obrigatórios resolveram; caso contrário registra e aborta depois.
        convertedRows.push({
          id: complaint.id,
          purchaseStoreId: purchase.value,
          suggestedOriginStoreId: suggested.value,
          offenderStoreId: offender.none ? null : offender.value,
          noResponsibleStore: Boolean(offender.none),
          invalidRequired: purchase.value == null || suggested.value == null
        });
        continue;
      }

      if (offender.none) report.noneResponsibleCount += 1;
      convertedRows.push({
        id: complaint.id,
        purchaseStoreId: purchase.value,
        suggestedOriginStoreId: suggested.value,
        offenderStoreId: offender.none ? null : offender.value,
        noResponsibleStore: Boolean(offender.none),
        invalidRequired: false
      });
    }

    const invalidRequired = convertedRows.filter((row) => row.invalidRequired);
    if (invalidRequired.length) {
      console.error(JSON.stringify({
        ...report,
        aborted: true,
        reason: 'Há reclamações com loja obrigatória sem mapeamento. Ajuste MANUAL_LABEL_MAP e rode novamente.',
        invalidComplaintIds: invalidRequired.map((row) => row.id)
      }, null, 2));
      process.exitCode = 1;
      return;
    }

    await prisma.$executeRawUnsafe('PRAGMA foreign_keys=OFF');
    await prisma.$executeRawUnsafe('BEGIN');
    try {
      await prisma.$executeRawUnsafe(`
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
        )
      `);

      const byId = new Map(convertedRows.map((row) => [row.id, row]));
      const legacyRows = await prisma.$queryRawUnsafe(`SELECT * FROM "SacComplaint" ORDER BY id ASC`);
      for (const row of legacyRows) {
        const mapped = byId.get(row.id);
        await prisma.$executeRawUnsafe(
          `INSERT INTO "new_SacComplaint" (
            "id", "customerName", "occurrenceDate", "problemTypeId", "locationId",
            "purchaseStoreId", "suggestedOriginStoreId", "offenderStoreId", "noResponsibleStore",
            "occurrenceStatusId", "complaintText", "complaintTypeId", "actionTaken", "treatmentOwner",
            "observation", "resolution", "workflowStatus", "createdById", "auditedById",
            "submittedAt", "auditedAt", "createdAt", "updatedAt"
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          row.id,
          row.customerName,
          row.occurrenceDate,
          row.problemTypeId,
          row.locationId,
          mapped.purchaseStoreId,
          mapped.suggestedOriginStoreId,
          mapped.offenderStoreId,
          mapped.noResponsibleStore ? 1 : 0,
          row.occurrenceStatusId,
          row.complaintText,
          row.complaintTypeId,
          row.actionTaken,
          row.treatmentOwner,
          row.observation ?? '',
          row.resolution ?? '',
          row.workflowStatus,
          row.createdById,
          row.auditedById,
          row.submittedAt,
          row.auditedAt,
          row.createdAt,
          row.updatedAt
        );
        report.convertedComplaints += 1;
      }

      await prisma.$executeRawUnsafe('DROP TABLE "SacComplaint"');
      await prisma.$executeRawUnsafe('ALTER TABLE "new_SacComplaint" RENAME TO "SacComplaint"');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_workflowStatus_occurrenceDate_idx" ON "SacComplaint"("workflowStatus", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_createdById_createdAt_idx" ON "SacComplaint"("createdById", "createdAt")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_purchaseStoreId_occurrenceDate_idx" ON "SacComplaint"("purchaseStoreId", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_suggestedOriginStoreId_occurrenceDate_idx" ON "SacComplaint"("suggestedOriginStoreId", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_offenderStoreId_occurrenceDate_idx" ON "SacComplaint"("offenderStoreId", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_problemTypeId_occurrenceDate_idx" ON "SacComplaint"("problemTypeId", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_complaintTypeId_occurrenceDate_idx" ON "SacComplaint"("complaintTypeId", "occurrenceDate")');
      await prisma.$executeRawUnsafe('CREATE INDEX "SacComplaint_noResponsibleStore_offenderStoreId_workflowStatus_idx" ON "SacComplaint"("noResponsibleStore", "offenderStoreId", "workflowStatus")');
      await prisma.$executeRawUnsafe('COMMIT');
    } catch (error) {
      await prisma.$executeRawUnsafe('ROLLBACK');
      throw error;
    } finally {
      await prisma.$executeRawUnsafe('PRAGMA foreign_keys=ON');
    }

    console.log(JSON.stringify(report, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
