const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const WORKFLOW = new Set(['RASCUNHO', 'PENDENTE_AUDITORIA', 'DEVOLVIDA', 'AUDITADA']);
const OPTION_CATEGORIES = new Set(['PROBLEM_TYPE', 'LOCATION', 'OCCURRENCE_STATUS', 'COMPLAINT_TYPE']);
const OPTION_FIELDS = {
  problemTypeId: 'PROBLEM_TYPE',
  locationId: 'LOCATION',
  occurrenceStatusId: 'OCCURRENCE_STATUS',
  complaintTypeId: 'COMPLAINT_TYPE'
};
const STORE_FIELDS = ['purchaseStoreId', 'suggestedOriginStoreId'];
const TEXT_FIELDS = ['customerName', 'complaintText', 'actionTaken', 'treatmentOwner', 'observation', 'resolution'];
const requiredTextFields = ['customerName', 'complaintText', 'actionTaken', 'treatmentOwner'];
const NO_RESPONSIBLE_FILTER = 'none';
const storeSelect = { id: true, displayName: true, active: true };
const complaintInclude = {
  problemType: true,
  location: true,
  purchaseStore: { select: storeSelect },
  suggestedOriginStore: { select: storeSelect },
  offenderStore: { select: storeSelect },
  occurrenceStatus: true,
  complaintType: true,
  createdBy: { select: { id: true, name: true, email: true } },
  auditedBy: { select: { id: true, name: true } }
};

function normalizeLabel(value) {
  return String(value || '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : null;
}

function serializeStore(store) {
  if (!store) return null;
  return { id: store.id, label: store.displayName, active: store.active };
}

function serializeComplaint(item) {
  return {
    ...item,
    occurrenceDate: dateKey(item.occurrenceDate),
    purchaseStore: serializeStore(item.purchaseStore),
    suggestedOriginStore: serializeStore(item.suggestedOriginStore),
    offenderStore: serializeStore(item.offenderStore),
    noResponsibleStore: Boolean(item.noResponsibleStore)
  };
}

function maskCustomerName(value) {
  return String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0].toLocaleUpperCase('pt-BR')}***`)
    .join(' ');
}

function monthBounds(year, month) {
  const start = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 12, 0, 0));
  return { start, end, dateFrom: dateKey(start), dateTo: dateKey(end) };
}

function shiftMonth(year, month, delta) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function parseMonthQuery(query) {
  const rawFrom = String(query?.dateFrom || '').trim();
  const rawTo = String(query?.dateTo || '').trim();
  if (rawFrom || rawTo) {
    const from = parseDate(rawFrom);
    const to = parseDate(rawTo);
    if (rawFrom && !from) fail(400, 'Data inicial inválida.');
    if (rawTo && !to) fail(400, 'Data final inválida.');
    const start = from || to;
    const year = start.getUTCFullYear();
    const month = start.getUTCMonth() + 1;
    return monthBounds(year, month);
  }
  const now = new Date();
  return monthBounds(now.getUTCFullYear(), now.getUTCMonth() + 1);
}

async function capabilitiesFor(user) {
  const [access, settings] = await Promise.all([
    prisma.sacAccess.findUnique({ where: { userId: user.id } }),
    prisma.sacSettings.findUnique({ where: { id: 1 } })
  ]);
  const isAdmin = user.role === 'admin';
  const canAudit = settings?.auditorUserId === user.id;
  const canCreate = isAdmin || Boolean(access?.canCreate);
  return {
    hasAccess: isAdmin || canAudit || Boolean(access?.canCreate || access?.canView),
    canCreate,
    canAudit,
    canManage: isAdmin,
    auditorConfigured: Boolean(settings?.auditorUserId)
  };
}

async function requireSacAccess(req, res, next) {
  try {
    const capabilities = await capabilitiesFor(req.user);
    if (!capabilities.hasAccess) return res.status(403).json({ error: 'Você não possui acesso ao módulo SAC.' });
    req.sacCapabilities = capabilities;
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireStoreUser(req, res, next) {
  if (req.user?.role !== 'store') {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  const storeId = Number(req.user.productionStoreId);
  if (!Number.isInteger(storeId) || storeId <= 0) {
    return res.status(403).json({ error: 'O usuario nao possui uma loja vinculada.' });
  }
  req.storeProductionStoreId = storeId;
  return next();
}

async function getAccess(req, res) {
  return res.json(await capabilitiesFor(req.user));
}

async function getCapabilities(req, res) {
  return res.json(req.sacCapabilities || await capabilitiesFor(req.user));
}

function handleAction(handler, fallback) {
  return async (req, res, next) => {
    try { return await handler(req, res); }
    catch (error) {
      if (error.status) return res.status(error.status).json({ error: error.message });
      if (error.code === 'P2002') return res.status(409).json({ error: 'Já existe uma opção com este nome nesta lista.' });
      if (error.code === 'P2025') return res.status(404).json({ error: 'Registro não encontrado.' });
      console.error(fallback, error);
      return next(error);
    }
  };
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

async function listActiveProductionStores() {
  return prisma.productionStore.findMany({
    where: { active: true },
    select: storeSelect,
    orderBy: [{ displayName: 'asc' }, { id: 'asc' }]
  });
}

async function validatePayload(body) {
  const data = {};
  for (const field of TEXT_FIELDS) data[field] = typeof body?.[field] === 'string' ? body[field].trim() : '';
  for (const field of requiredTextFields) {
    if (!data[field]) fail(400, 'Preencha todos os campos obrigatórios da reclamação.');
  }
  data.occurrenceDate = parseDate(body?.occurrenceDate);
  if (!data.occurrenceDate) fail(400, 'Informe uma data de ocorrência válida.');

  const optionPairs = Object.entries(OPTION_FIELDS).map(([field, category]) => [field, parseId(body?.[field]), category]);
  if (optionPairs.some(([, id]) => !id)) fail(400, 'Selecione todas as opções obrigatórias.');
  const ids = [...new Set(optionPairs.map(([, id]) => id))];
  const options = await prisma.sacOption.findMany({ where: { id: { in: ids } } });
  if (options.length !== ids.length) fail(400, 'Uma ou mais opções selecionadas não existem.');
  for (const [field, id, category] of optionPairs) {
    const option = options.find((item) => item.id === id);
    if (option.category !== category) fail(400, 'Uma opção foi selecionada em uma categoria incorreta.');
    if (!option.active) fail(400, `A opção “${option.label}” não está mais ativa.`);
    data[field] = id;
  }

  const storeIds = STORE_FIELDS.map((field) => parseId(body?.[field]));
  if (storeIds.some((id) => !id)) fail(400, 'Selecione todas as lojas obrigatórias.');
  const uniqueStoreIds = [...new Set(storeIds)];
  const stores = await prisma.productionStore.findMany({ where: { id: { in: uniqueStoreIds } } });
  if (stores.length !== uniqueStoreIds.length) fail(400, 'Uma ou mais lojas selecionadas não existem.');
  for (const [index, field] of STORE_FIELDS.entries()) {
    const store = stores.find((item) => item.id === storeIds[index]);
    if (!store.active) fail(400, `A loja “${store.displayName}” não está mais ativa.`);
    data[field] = store.id;
  }
  return data;
}

function diffComplaint(before, after) {
  const changed = {};
  for (const key of [...TEXT_FIELDS, 'occurrenceDate', ...Object.keys(OPTION_FIELDS), ...STORE_FIELDS]) {
    const oldValue = key === 'occurrenceDate' ? dateKey(before[key]) : before[key];
    const newValue = key === 'occurrenceDate' ? dateKey(after[key]) : after[key];
    if (String(oldValue ?? '') !== String(newValue ?? '')) changed[key] = { from: oldValue, to: newValue };
  }
  return changed;
}

function applyOffenderFilter(where, rawValue) {
  const value = String(rawValue || '').trim();
  if (!value) return;
  if (value === NO_RESPONSIBLE_FILTER) {
    where.noResponsibleStore = true;
    where.offenderStoreId = null;
    return;
  }
  const id = parseId(value);
  if (id) {
    where.noResponsibleStore = false;
    where.offenderStoreId = id;
  }
}

const listOptions = handleAction(async (_req, res) => {
  const [options, stores] = await Promise.all([
    prisma.sacOption.findMany({
      where: { active: true, category: { in: [...OPTION_CATEGORIES] } },
      orderBy: [{ category: 'asc' }, { position: 'asc' }, { label: 'asc' }]
    }),
    listActiveProductionStores()
  ]);
  const groups = options.reduce((acc, option) => {
    (acc[option.category] ||= []).push(option);
    return acc;
  }, {});
  groups.STORE = stores.map((store) => ({ id: store.id, label: store.displayName, active: store.active, category: 'STORE' }));
  return res.json(groups);
}, 'Falha ao listar opções do SAC.');

const listComplaints = handleAction(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 50));
  const where = {};
  const exactIds = ['problemTypeId', 'locationId', 'purchaseStoreId', 'suggestedOriginStoreId', 'occurrenceStatusId', 'complaintTypeId'];
  for (const field of exactIds) {
    const value = parseId(req.query[field]);
    if (value) where[field] = value;
  }
  applyOffenderFilter(where, req.query.offenderStoreId);
  if (WORKFLOW.has(req.query.workflowStatus)) where.workflowStatus = req.query.workflowStatus;
  const containsFields = ['customerName', 'complaintText', 'actionTaken', 'treatmentOwner', 'observation', 'resolution'];
  for (const field of containsFields) {
    const value = String(req.query[field] || '').trim();
    if (value) where[field] = { contains: value };
  }
  if (req.query.dateFrom || req.query.dateTo) {
    where.occurrenceDate = {};
    const from = parseDate(req.query.dateFrom);
    const to = parseDate(req.query.dateTo);
    if (req.query.dateFrom && !from) fail(400, 'Data inicial inválida.');
    if (req.query.dateTo && !to) fail(400, 'Data final inválida.');
    if (from) where.occurrenceDate.gte = from;
    if (to) where.occurrenceDate.lte = to;
  }
  const [total, items, pendingCount] = await Promise.all([
    prisma.sacComplaint.count({ where }),
    prisma.sacComplaint.findMany({ where, include: complaintInclude, orderBy: [{ occurrenceDate: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize }),
    prisma.sacComplaint.count({ where: { workflowStatus: 'PENDENTE_AUDITORIA' } })
  ]);
  return res.json({ items: items.map(serializeComplaint), page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), pendingCount });
}, 'Falha ao listar reclamações.');

const createComplaint = handleAction(async (req, res) => {
  if (!req.sacCapabilities.canCreate) fail(403, 'Você não possui permissão para cadastrar reclamações.');
  const data = await validatePayload(req.body);
  const item = await prisma.$transaction(async (tx) => {
    const created = await tx.sacComplaint.create({ data: { ...data, createdById: req.user.id }, include: complaintInclude });
    await tx.sacComplaintHistory.create({ data: { complaintId: created.id, actorId: req.user.id, action: 'CRIADA' } });
    return created;
  });
  return res.status(201).json(serializeComplaint(item));
}, 'Falha ao criar reclamação.');

async function accessibleComplaint(id) {
  if (!id) fail(400, 'Identificador de reclamação inválido.');
  const item = await prisma.sacComplaint.findUnique({ where: { id }, include: complaintInclude });
  if (!item) fail(404, 'Reclamação não encontrada.');
  return item;
}

const getComplaint = handleAction(async (req, res) => {
  const item = await accessibleComplaint(parseId(req.params.id));
  const history = await prisma.sacComplaintHistory.findMany({
    where: { complaintId: item.id },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
  });
  return res.json({ ...serializeComplaint(item), history: history.map((entry) => ({ ...entry, changes: JSON.parse(entry.changesJson || '{}'), changesJson: undefined })) });
}, 'Falha ao carregar reclamação.');

const getAuditNavigation = handleAction(async (req, res) => {
  ensureAuditor(req);
  const id = parseId(req.params.id);
  if (!id) fail(400, 'Identificador de reclamação inválido.');
  const pending = await prisma.sacComplaint.findMany({
    where: { workflowStatus: 'PENDENTE_AUDITORIA' },
    select: { id: true, customerName: true, occurrenceDate: true },
    orderBy: [{ occurrenceDate: 'desc' }, { id: 'desc' }]
  });
  const index = pending.findIndex((item) => item.id === id);
  if (index < 0) return res.json({ position: 0, total: pending.length, previous: null, next: pending[0] || null });
  const serialize = (item) => item ? { ...item, occurrenceDate: dateKey(item.occurrenceDate) } : null;
  return res.json({
    position: index + 1,
    total: pending.length,
    previous: pending.length > 1 ? serialize(pending[(index - 1 + pending.length) % pending.length]) : null,
    next: pending.length > 1 ? serialize(pending[(index + 1) % pending.length]) : null
  });
}, 'Falha ao carregar a fila de auditoria.');

const updateComplaint = handleAction(async (req, res) => {
  const id = parseId(req.params.id);
  const before = await accessibleComplaint(id);
  const isOwnerEditable = before.createdById === req.user.id && ['RASCUNHO', 'PENDENTE_AUDITORIA', 'DEVOLVIDA'].includes(before.workflowStatus);
  if (!isOwnerEditable && !req.sacCapabilities.canManage && !req.sacCapabilities.canAudit) fail(403, 'Esta reclamação não pode mais ser editada por você.');
  const data = await validatePayload(req.body);
  const changes = diffComplaint(before, data);
  const item = await prisma.$transaction(async (tx) => {
    const result = await tx.sacComplaint.updateMany({ where: { id, workflowStatus: before.workflowStatus }, data });
    if (result.count !== 1) fail(409, 'A reclamação foi alterada durante a edição. Recarregue a página e tente novamente.');
    if (Object.keys(changes).length) await tx.sacComplaintHistory.create({ data: { complaintId: id, actorId: req.user.id, action: 'EDITADA', changesJson: JSON.stringify(changes) } });
    return tx.sacComplaint.findUnique({ where: { id }, include: complaintInclude });
  });
  return res.json(serializeComplaint(item));
}, 'Falha ao atualizar reclamação.');

const deleteComplaint = handleAction(async (req, res) => {
  const id = parseId(req.params.id);
  const item = await accessibleComplaint(id);
  if (!['RASCUNHO', 'PENDENTE_AUDITORIA'].includes(item.workflowStatus)) fail(409, 'Somente rascunhos ou reclamações pendentes podem ser excluídos.');
  if (item.createdById !== req.user.id && !req.sacCapabilities.canManage) fail(403, 'Você não pode excluir esta reclamação.');
  const result = await prisma.sacComplaint.deleteMany({ where: { id, workflowStatus: item.workflowStatus } });
  if (result.count !== 1) fail(409, 'A reclamação foi alterada antes da exclusão. Recarregue a página e tente novamente.');
  return res.status(204).end();
}, 'Falha ao excluir reclamação.');

const submitComplaint = handleAction(async (req, res) => {
  const id = parseId(req.params.id);
  const item = await accessibleComplaint(id);
  if (!['RASCUNHO', 'DEVOLVIDA'].includes(item.workflowStatus)) fail(409, 'Esta reclamação já foi enviada.');
  if (item.createdById !== req.user.id && !req.sacCapabilities.canManage) fail(403, 'Somente o autor pode enviar esta reclamação.');
  const action = item.workflowStatus === 'DEVOLVIDA' ? 'REENVIADA' : 'ENVIADA';
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.sacComplaint.update({
      where: { id },
      data: {
        workflowStatus: 'PENDENTE_AUDITORIA',
        submittedAt: new Date(),
        auditedAt: null,
        auditedById: null,
        offenderStoreId: null,
        noResponsibleStore: false
      },
      include: complaintInclude
    });
    await tx.sacComplaintHistory.create({ data: { complaintId: id, actorId: req.user.id, action } });
    return saved;
  });
  return res.json(serializeComplaint(updated));
}, 'Falha ao enviar reclamação.');

function ensureAuditor(req) {
  if (!req.sacCapabilities.canAudit) fail(403, 'Somente o auditor configurado pode realizar esta ação.');
}

const returnComplaint = handleAction(async (req, res) => {
  ensureAuditor(req);
  const id = parseId(req.params.id);
  const item = await accessibleComplaint(id);
  if (item.workflowStatus !== 'PENDENTE_AUDITORIA') fail(409, 'Somente reclamações pendentes podem ser devolvidas.');
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason) fail(400, 'Informe o motivo da devolução.');
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.sacComplaint.update({ where: { id }, data: { workflowStatus: 'DEVOLVIDA' }, include: complaintInclude });
    await tx.sacComplaintHistory.create({ data: { complaintId: id, actorId: req.user.id, action: 'DEVOLVIDA', reason } });
    return saved;
  });
  return res.json(serializeComplaint(updated));
}, 'Falha ao devolver reclamação.');

function parseAuditStoreChoice(body) {
  const noResponsibleStore = body?.noResponsibleStore === true || body?.noResponsibleStore === 'true' || body?.noResponsibleStore === 1 || body?.noResponsibleStore === '1';
  const offenderStoreId = parseId(body?.offenderStoreId);
  if (noResponsibleStore && offenderStoreId) {
    fail(400, 'Escolha uma loja responsável ou marque “Nenhuma loja responsável”, não os dois.');
  }
  if (!noResponsibleStore && !offenderStoreId) {
    fail(400, 'Selecione uma loja responsável ou marque “Nenhuma loja responsável”.');
  }
  return { noResponsibleStore, offenderStoreId: noResponsibleStore ? null : offenderStoreId };
}

const auditComplaint = handleAction(async (req, res) => {
  ensureAuditor(req);
  const id = parseId(req.params.id);
  const item = await accessibleComplaint(id);
  const isCorrection = item.workflowStatus === 'AUDITADA';
  if (item.workflowStatus !== 'PENDENTE_AUDITORIA' && !isCorrection) {
    fail(409, 'Somente reclamações pendentes ou já auditadas podem ser auditadas.');
  }
  const { noResponsibleStore, offenderStoreId } = parseAuditStoreChoice(req.body);
  if (offenderStoreId) {
    const store = await prisma.productionStore.findFirst({ where: { id: offenderStoreId, active: true } });
    if (!store) fail(400, 'Selecione uma loja responsável ativa.');
  }
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  const previousOffenderStoreId = isCorrection ? item.offenderStoreId : item.suggestedOriginStoreId;
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.sacComplaint.update({
      where: { id },
      data: {
        workflowStatus: 'AUDITADA',
        offenderStoreId,
        noResponsibleStore,
        auditedById: req.user.id,
        auditedAt: new Date()
      },
      include: complaintInclude
    });
    await tx.sacComplaintHistory.create({
      data: {
        complaintId: id,
        actorId: req.user.id,
        action: isCorrection ? 'REAUDITADA' : 'AUDITADA',
        reason,
        changesJson: JSON.stringify({
          offenderStoreId: { from: previousOffenderStoreId, to: offenderStoreId },
          noResponsibleStore: { from: item.noResponsibleStore, to: noResponsibleStore }
        })
      }
    });
    return saved;
  });
  return res.json(serializeComplaint(updated));
}, 'Falha ao auditar reclamação.');

function serializeMyStoreComplaint(item) {
  return {
    id: item.id,
    occurrenceDate: dateKey(item.occurrenceDate),
    auditedAt: item.auditedAt,
    complaintType: item.complaintType ? { id: item.complaintType.id, label: item.complaintType.label } : null,
    problemType: item.problemType ? { id: item.problemType.id, label: item.problemType.label } : null,
    location: item.location ? { id: item.location.id, label: item.location.label } : null,
    complaintText: item.complaintText,
    actionTaken: item.actionTaken,
    resolution: item.resolution,
    customerName: maskCustomerName(item.customerName)
  };
}

function myStoreBaseWhere(storeId) {
  return {
    workflowStatus: 'AUDITADA',
    noResponsibleStore: false,
    offenderStoreId: storeId
  };
}

async function buildMyStoreSummary(storeId, currentBounds) {
  const previous = shiftMonth(currentBounds.start.getUTCFullYear(), currentBounds.start.getUTCMonth() + 1, -1);
  const previousBounds = monthBounds(previous.year, previous.month);
  const last3 = [];
  for (let offset = 2; offset >= 0; offset -= 1) {
    const point = shiftMonth(currentBounds.start.getUTCFullYear(), currentBounds.start.getUTCMonth() + 1, -offset);
    last3.push(monthBounds(point.year, point.month));
  }

  const base = myStoreBaseWhere(storeId);
  const [totalCurrent, totalPrevious, last3Counts, byComplaintType, byProblemType] = await Promise.all([
    prisma.sacComplaint.count({ where: { ...base, occurrenceDate: { gte: currentBounds.start, lte: currentBounds.end } } }),
    prisma.sacComplaint.count({ where: { ...base, occurrenceDate: { gte: previousBounds.start, lte: previousBounds.end } } }),
    Promise.all(last3.map(async (bounds) => ({
      month: `${bounds.start.getUTCFullYear()}-${String(bounds.start.getUTCMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(bounds.start),
      total: await prisma.sacComplaint.count({ where: { ...base, occurrenceDate: { gte: bounds.start, lte: bounds.end } } })
    }))),
    prisma.sacComplaint.groupBy({
      by: ['complaintTypeId'],
      where: { ...base, occurrenceDate: { gte: currentBounds.start, lte: currentBounds.end } },
      _count: { _all: true }
    }),
    prisma.sacComplaint.groupBy({
      by: ['problemTypeId'],
      where: { ...base, occurrenceDate: { gte: currentBounds.start, lte: currentBounds.end } },
      _count: { _all: true }
    })
  ]);

  const typeIds = byComplaintType.map((row) => row.complaintTypeId);
  const problemIds = byProblemType.map((row) => row.problemTypeId);
  const [types, problems] = await Promise.all([
    typeIds.length ? prisma.sacOption.findMany({ where: { id: { in: typeIds } } }) : [],
    problemIds.length ? prisma.sacOption.findMany({ where: { id: { in: problemIds } } }) : []
  ]);

  return {
    totalCurrentMonth: totalCurrent,
    totalPreviousMonth: totalPrevious,
    last3Months: last3Counts,
    byComplaintType: byComplaintType
      .map((row) => ({
        id: row.complaintTypeId,
        label: types.find((item) => item.id === row.complaintTypeId)?.label || '—',
        total: row._count._all
      }))
      .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'pt-BR')),
    byProblemType: byProblemType
      .map((row) => ({
        id: row.problemTypeId,
        label: problems.find((item) => item.id === row.problemTypeId)?.label || '—',
        total: row._count._all
      }))
      .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'pt-BR'))
  };
}

const listMyStoreComplaints = handleAction(async (req, res) => {
  const storeId = req.storeProductionStoreId;
  const store = await prisma.productionStore.findFirst({ where: { id: storeId }, select: storeSelect });
  if (!store) fail(403, 'O usuario nao possui uma loja vinculada.');

  const bounds = parseMonthQuery(req.query);
  const where = {
    ...myStoreBaseWhere(storeId),
    occurrenceDate: { gte: bounds.start, lte: bounds.end }
  };
  const complaintTypeId = parseId(req.query.complaintTypeId);
  if (complaintTypeId) where.complaintTypeId = complaintTypeId;

  const [items, summary] = await Promise.all([
    prisma.sacComplaint.findMany({
      where,
      include: {
        complaintType: true,
        problemType: true,
        location: true
      },
      orderBy: [{ occurrenceDate: 'desc' }, { id: 'desc' }]
    }),
    buildMyStoreSummary(storeId, bounds)
  ]);

  return res.json({
    store: serializeStore(store),
    month: {
      dateFrom: bounds.dateFrom,
      dateTo: bounds.dateTo,
      key: `${bounds.start.getUTCFullYear()}-${String(bounds.start.getUTCMonth() + 1).padStart(2, '0')}`
    },
    summary,
    items: items.map(serializeMyStoreComplaint)
  });
}, 'Falha ao listar reclamações da loja.');

const getMyStoreComplaint = handleAction(async (req, res) => {
  const storeId = req.storeProductionStoreId;
  const id = parseId(req.params.id);
  if (!id) fail(400, 'Identificador de reclamação inválido.');
  const item = await prisma.sacComplaint.findFirst({
    where: { id, ...myStoreBaseWhere(storeId) },
    include: {
      complaintType: true,
      problemType: true,
      location: true
    }
  });
  if (!item) fail(404, 'Reclamação não encontrada.');
  return res.json(serializeMyStoreComplaint(item));
}, 'Falha ao carregar reclamação da loja.');

const getAdminSettings = handleAction(async (_req, res) => {
  const [settings, accesses, options, stores] = await Promise.all([
    prisma.sacSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    prisma.sacAccess.findMany(),
    prisma.sacOption.findMany({
      where: { category: { in: [...OPTION_CATEGORIES] } },
      orderBy: [{ category: 'asc' }, { position: 'asc' }, { label: 'asc' }]
    }),
    listActiveProductionStores()
  ]);
  return res.json({
    auditorUserId: settings.auditorUserId,
    creatorUserIds: accesses.filter((item) => item.canCreate).map((item) => item.userId),
    viewerUserIds: accesses.filter((item) => item.canView).map((item) => item.userId),
    options,
    productionStores: stores.map((store) => ({ id: store.id, label: store.displayName, active: store.active }))
  });
}, 'Falha ao carregar configurações do SAC.');

const updateAdminSettings = handleAction(async (req, res) => {
  if (!Array.isArray(req.body?.creatorUserIds) || !Array.isArray(req.body?.viewerUserIds)) fail(400, 'As listas de acesso são obrigatórias.');
  const creatorUserIds = [...new Set((req.body?.creatorUserIds || []).map(Number))];
  const viewerUserIds = [...new Set((req.body?.viewerUserIds || []).map(Number))];
  const auditorUserId = req.body?.auditorUserId === null || req.body?.auditorUserId === '' ? null : parseId(req.body?.auditorUserId);
  if (req.body?.auditorUserId !== null && req.body?.auditorUserId !== '' && !auditorUserId) fail(400, 'Selecione um auditor válido.');
  const allIds = [...new Set([...creatorUserIds, ...viewerUserIds, ...(auditorUserId ? [auditorUserId] : [])])];
  if (allIds.some((id) => !Number.isInteger(id) || id <= 0)) fail(400, 'A configuração possui usuários inválidos.');
  const users = await prisma.user.findMany({ where: { id: { in: allIds }, active: true }, select: { id: true } });
  if (users.length !== allIds.length) fail(400, 'Selecione apenas usuários ativos.');
  const accessIds = [...new Set([...creatorUserIds, ...viewerUserIds])];
  await prisma.$transaction([
    prisma.sacSettings.upsert({ where: { id: 1 }, update: { auditorUserId }, create: { id: 1, auditorUserId } }),
    prisma.sacAccess.deleteMany(),
    ...accessIds.map((userId) => prisma.sacAccess.create({ data: { userId, canCreate: creatorUserIds.includes(userId), canView: viewerUserIds.includes(userId) } }))
  ]);
  return res.json({ auditorUserId, creatorUserIds, viewerUserIds });
}, 'Falha ao salvar configurações do SAC.');

const createOption = handleAction(async (req, res) => {
  const category = String(req.body?.category || '');
  const label = String(req.body?.label || '').trim();
  if (!OPTION_CATEGORIES.has(category) || !label) fail(400, 'Informe uma categoria e um nome válidos.');
  const position = Number.isInteger(Number(req.body?.position)) ? Number(req.body.position) : 0;
  const option = await prisma.sacOption.create({ data: { category, label, normalizedLabel: normalizeLabel(label), position } });
  return res.status(201).json(option);
}, 'Falha ao criar opção do SAC.');

const updateOption = handleAction(async (req, res) => {
  const id = parseId(req.params.id);
  const current = await prisma.sacOption.findUnique({ where: { id } });
  if (!current) fail(404, 'Opção não encontrada.');
  if (!OPTION_CATEGORIES.has(current.category)) fail(400, 'Esta categoria de opção não é mais gerenciada pelo SAC.');
  const label = req.body?.label === undefined ? current.label : String(req.body.label).trim();
  if (!label) fail(400, 'O nome da opção é obrigatório.');
  const data = { label, normalizedLabel: normalizeLabel(label) };
  if (typeof req.body?.active === 'boolean') data.active = req.body.active;
  if (Number.isInteger(Number(req.body?.position))) data.position = Number(req.body.position);
  return res.json(await prisma.sacOption.update({ where: { id }, data }));
}, 'Falha ao atualizar opção do SAC.');

module.exports = {
  requireSacAccess,
  requireStoreUser,
  getAccess,
  getCapabilities,
  listOptions,
  listComplaints,
  createComplaint,
  getComplaint,
  getAuditNavigation,
  updateComplaint,
  deleteComplaint,
  submitComplaint,
  returnComplaint,
  auditComplaint,
  listMyStoreComplaints,
  getMyStoreComplaint,
  getAdminSettings,
  updateAdminSettings,
  createOption,
  updateOption,
  maskCustomerName
};
