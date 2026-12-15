const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'sac-test-secret';
const app = require('../app');
const { maskCustomerName } = require('../controllers/sacController');
const prisma = new PrismaClient();

async function login(base, email, password) {
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200, await response.clone().text());
  return response.headers.get('set-cookie')?.split(';')[0] || '';
}

async function request(base, path, cookie, options = {}) {
  return fetch(`${base}${path}`, { ...options, headers: { cookie, ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } });
}

test('maskCustomerName keeps only initials', () => {
  assert.equal(maskCustomerName('Maria Silva'), 'M*** S***');
  assert.equal(maskCustomerName('  ana  '), 'A***');
});

test('SAC enforces access and preserves the complete complaint audit workflow', async (t) => {
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const password = 'sac12345';
  const passwordHash = await bcrypt.hash(password, 4);
  const [storeA, storeB] = await Promise.all([
    prisma.productionStore.create({ data: { sourceCode: `sac-a-${suffix}`, sourceName: `SAC A ${suffix}`, displayName: `Loja A ${suffix}`, active: true } }),
    prisma.productionStore.create({ data: { sourceCode: `sac-b-${suffix}`, sourceName: `SAC B ${suffix}`, displayName: `Loja B ${suffix}`, active: true } })
  ]);
  const [admin, creator, viewer, auditor, storeUser, storeUserB, storeUserNoLink] = await Promise.all([
    prisma.user.create({ data: { name: 'Admin SAC', email: `admin-sac-${suffix}@test.local`, passwordHash, role: 'admin' } }),
    prisma.user.create({ data: { name: 'Cadastro SAC', email: `creator-sac-${suffix}@test.local`, passwordHash, role: 'reader' } }),
    prisma.user.create({ data: { name: 'Consulta SAC', email: `viewer-sac-${suffix}@test.local`, passwordHash, role: 'reader' } }),
    prisma.user.create({ data: { name: 'Auditor SAC', email: `auditor-sac-${suffix}@test.local`, passwordHash, role: 'reader' } }),
    prisma.user.create({ data: { name: 'Loja SAC', email: `store-sac-${suffix}@test.local`, passwordHash, role: 'store', productionStoreId: storeA.id } }),
    prisma.user.create({ data: { name: 'Loja B SAC', email: `store-b-sac-${suffix}@test.local`, passwordHash, role: 'store', productionStoreId: storeB.id } }),
    prisma.user.create({ data: { name: 'Loja sem vínculo', email: `store-nolink-sac-${suffix}@test.local`, passwordHash, role: 'store' } })
  ]);
  const previousSettings = await prisma.sacSettings.findUnique({ where: { id: 1 } });
  await prisma.sacSettings.upsert({ where: { id: 1 }, update: { auditorUserId: auditor.id }, create: { id: 1, auditorUserId: auditor.id } });
  await prisma.sacAccess.createMany({ data: [{ userId: creator.id, canCreate: true, canView: false }, { userId: viewer.id, canCreate: false, canView: true }] });
  const optionRows = await Promise.all([
    ['PROBLEM_TYPE', 'Produto'], ['LOCATION', 'Loja'], ['OCCURRENCE_STATUS', 'Em andamento'], ['COMPLAINT_TYPE', 'Qualidade']
  ].map(([category, label], position) => prisma.sacOption.create({ data: { category, label: `${label} ${suffix}`, normalizedLabel: `${normalize(label)} ${suffix}`, position } })));
  const [problemType, location, occurrenceStatus, complaintType] = optionRows;
  const server = app.listen(0);

  t.after(async () => {
    server.close();
    await prisma.sacComplaint.deleteMany({ where: { createdById: creator.id } });
    await prisma.sacAccess.deleteMany({ where: { userId: { in: [creator.id, viewer.id, auditor.id] } } });
    await prisma.sacOption.deleteMany({ where: { id: { in: optionRows.map((item) => item.id) } } });
    await prisma.sacSettings.update({ where: { id: 1 }, data: { auditorUserId: previousSettings?.auditorUserId || null } });
    await prisma.user.deleteMany({ where: { id: { in: [admin.id, creator.id, viewer.id, auditor.id, storeUser.id, storeUserB.id, storeUserNoLink.id] } } });
    await prisma.productionStore.deleteMany({ where: { id: { in: [storeA.id, storeB.id] } } });
    await prisma.$disconnect();
  });

  const base = `http://127.0.0.1:${server.address().port}/api`;
  const [adminCookie, creatorCookie, viewerCookie, auditorCookie, storeCookie, storeCookieB, storeNoLinkCookie] = await Promise.all([
    login(base, admin.email, password),
    login(base, creator.email, password),
    login(base, viewer.email, password),
    login(base, auditor.email, password),
    login(base, storeUser.email, password),
    login(base, storeUserB.email, password),
    login(base, storeUserNoLink.email, password)
  ]);
  const deniedSettings = await request(base, '/admin/sac-settings', creatorCookie);
  assert.equal(deniedSettings.status, 403);
  const savedSettings = await request(base, '/admin/sac-settings', adminCookie, { method: 'PUT', body: JSON.stringify({ creatorUserIds: [creator.id], viewerUserIds: [viewer.id], auditorUserId: auditor.id }) });
  assert.equal(savedSettings.status, 200, await savedSettings.clone().text());
  assert.equal((await (await request(base, '/sac/access', viewerCookie)).json()).hasAccess, true);
  assert.equal((await (await request(base, '/sac/capabilities', auditorCookie)).json()).canAudit, true);

  const optionsPayload = await (await request(base, '/sac/options', creatorCookie)).json();
  assert.equal(Array.isArray(optionsPayload.STORE), true);
  assert.equal(optionsPayload.STORE.some((item) => item.id === storeA.id), true);

  const payload = {
    customerName: 'Maria Silva', occurrenceDate: '2026-11-17', problemTypeId: problemType.id, locationId: location.id,
    purchaseStoreId: storeA.id, suggestedOriginStoreId: storeA.id, occurrenceStatusId: occurrenceStatus.id,
    complaintText: 'Produto entregue fora do padrão.', complaintTypeId: complaintType.id, actionTaken: 'Cliente atendido e orientado.',
    treatmentOwner: 'SAC', observation: 'Observação interna sensível', resolution: 'Troca solicitada.'
  };
  const deniedCreate = await request(base, '/sac/complaints', viewerCookie, { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(deniedCreate.status, 403);

  const created = await request(base, '/sac/complaints', creatorCookie, { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(created.status, 201, await created.clone().text());
  const complaint = await created.json();
  assert.equal(complaint.workflowStatus, 'RASCUNHO');

  const submitted = await request(base, `/sac/complaints/${complaint.id}/submit`, creatorCookie, { method: 'POST' });
  assert.equal(submitted.status, 200, await submitted.clone().text());
  const pendingEdit = await request(base, `/sac/complaints/${complaint.id}`, creatorCookie, { method: 'PUT', body: JSON.stringify({ ...payload, customerName: 'Cliente Alterada' }) });
  assert.equal(pendingEdit.status, 200, await pendingEdit.clone().text());
  const pendingEditPayload = await pendingEdit.json();
  assert.equal(pendingEditPayload.workflowStatus, 'PENDENTE_AUDITORIA');
  assert.equal(pendingEditPayload.customerName, 'Cliente Alterada');
  const viewerEdit = await request(base, `/sac/complaints/${complaint.id}`, viewerCookie, { method: 'PUT', body: JSON.stringify({ ...payload, customerName: 'Alteração indevida' }) });
  assert.equal(viewerEdit.status, 403);
  const viewerDelete = await request(base, `/sac/complaints/${complaint.id}`, viewerCookie, { method: 'DELETE' });
  assert.equal(viewerDelete.status, 403);
  const nonAuditorReturn = await request(base, `/sac/complaints/${complaint.id}/return`, adminCookie, { method: 'POST', body: JSON.stringify({ reason: 'Teste' }) });
  assert.equal(nonAuditorReturn.status, 403);
  const missingReason = await request(base, `/sac/complaints/${complaint.id}/return`, auditorCookie, { method: 'POST', body: JSON.stringify({ reason: '' }) });
  assert.equal(missingReason.status, 400);
  const returned = await request(base, `/sac/complaints/${complaint.id}/return`, auditorCookie, { method: 'POST', body: JSON.stringify({ reason: 'Detalhar a ação realizada.' }) });
  assert.equal(returned.status, 200, await returned.clone().text());

  const corrected = await request(base, `/sac/complaints/${complaint.id}`, creatorCookie, { method: 'PUT', body: JSON.stringify({ ...payload, actionTaken: 'Cliente atendido, orientado e troca autorizada.' }) });
  assert.equal(corrected.status, 200, await corrected.clone().text());
  assert.equal((await request(base, `/sac/complaints/${complaint.id}/submit`, creatorCookie, { method: 'POST' })).status, 200);
  const resubmitted = await (await request(base, `/sac/complaints/${complaint.id}`, viewerCookie)).json();
  assert.equal(resubmitted.offenderStoreId, null);
  assert.equal(resubmitted.noResponsibleStore, false);

  const secondCreated = await request(base, '/sac/complaints', creatorCookie, { method: 'POST', body: JSON.stringify({ ...payload, customerName: 'Segunda Cliente' }) });
  const secondComplaint = await secondCreated.json();
  assert.equal((await request(base, `/sac/complaints/${secondComplaint.id}/submit`, creatorCookie, { method: 'POST' })).status, 200);
  const queueDenied = await request(base, `/sac/complaints/${complaint.id}/audit-navigation`, creatorCookie);
  assert.equal(queueDenied.status, 403);
  const queue = await request(base, `/sac/complaints/${complaint.id}/audit-navigation`, auditorCookie);
  assert.equal(queue.status, 200, await queue.clone().text());
  const queuePayload = await queue.json();
  assert.equal(queuePayload.total >= 2, true);
  assert.equal(queuePayload.position > 0, true);
  assert.equal(Number.isInteger(queuePayload.next?.id), true);
  assert.equal(Number.isInteger(queuePayload.previous?.id), true);
  if (queuePayload.total === 2) {
    assert.equal(queuePayload.next.id, secondComplaint.id);
    assert.equal(queuePayload.previous.id, secondComplaint.id);
  }
  const deletedPending = await request(base, `/sac/complaints/${secondComplaint.id}`, creatorCookie, { method: 'DELETE' });
  assert.equal(deletedPending.status, 204, await deletedPending.clone().text());
  assert.equal((await request(base, `/sac/complaints/${secondComplaint.id}`, creatorCookie)).status, 404);

  const missingStore = await request(base, `/sac/complaints/${complaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({}) });
  assert.equal(missingStore.status, 400);
  const bothChoices = await request(base, `/sac/complaints/${complaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ offenderStoreId: storeB.id, noResponsibleStore: true }) });
  assert.equal(bothChoices.status, 400);
  const audited = await request(base, `/sac/complaints/${complaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ offenderStoreId: storeB.id, reason: 'Origem confirmada.' }) });
  assert.equal(audited.status, 200, await audited.clone().text());
  assert.equal((await audited.json()).workflowStatus, 'AUDITADA');
  const auditedDelete = await request(base, `/sac/complaints/${complaint.id}`, creatorCookie, { method: 'DELETE' });
  assert.equal(auditedDelete.status, 409);

  const reaudited = await request(base, `/sac/complaints/${complaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ offenderStoreId: storeA.id, reason: 'Loja responsável corrigida.' }) });
  assert.equal(reaudited.status, 200, await reaudited.clone().text());
  const reauditedPayload = await reaudited.json();
  assert.equal(reauditedPayload.workflowStatus, 'AUDITADA');
  assert.equal(reauditedPayload.offenderStore.id, storeA.id);
  assert.equal(reauditedPayload.noResponsibleStore, false);

  const filtered = await request(base, '/sac/complaints?workflowStatus=AUDITADA&pageSize=50', viewerCookie);
  assert.equal(filtered.status, 200, await filtered.clone().text());
  assert.equal((await filtered.json()).items.some((item) => item.id === complaint.id), true);
  const detail = await request(base, `/sac/complaints/${complaint.id}`, viewerCookie);
  const detailPayload = await detail.json();
  assert.deepEqual(detailPayload.history.map((entry) => entry.action).reverse(), ['CRIADA', 'ENVIADA', 'EDITADA', 'DEVOLVIDA', 'EDITADA', 'REENVIADA', 'AUDITADA', 'REAUDITADA']);
  assert.equal(detailPayload.offenderStore.id, storeA.id);
  assert.equal(detailPayload.offenderStore.label, storeA.displayName);
  const reauditEntry = detailPayload.history.find((entry) => entry.action === 'REAUDITADA');
  assert.equal(reauditEntry.reason, 'Loja responsável corrigida.');
  assert.equal(reauditEntry.changes.offenderStoreId.from, storeB.id);
  assert.equal(reauditEntry.changes.offenderStoreId.to, storeA.id);

  const noneComplaintCreated = await request(base, '/sac/complaints', creatorCookie, { method: 'POST', body: JSON.stringify({ ...payload, customerName: 'Cliente Sem Loja', occurrenceDate: '2026-11-18' }) });
  assert.equal(noneComplaintCreated.status, 201, await noneComplaintCreated.clone().text());
  const noneComplaint = await noneComplaintCreated.json();
  assert.equal((await request(base, `/sac/complaints/${noneComplaint.id}/submit`, creatorCookie, { method: 'POST' })).status, 200);
  const auditedNone = await request(base, `/sac/complaints/${noneComplaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ noResponsibleStore: true }) });
  assert.equal(auditedNone.status, 200, await auditedNone.clone().text());
  const nonePayload = await auditedNone.json();
  assert.equal(nonePayload.noResponsibleStore, true);
  assert.equal(nonePayload.offenderStoreId, null);
  const reauditedNone = await request(base, `/sac/complaints/${noneComplaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ offenderStoreId: storeB.id, reason: 'Passou a ter loja responsável.' }) });
  assert.equal(reauditedNone.status, 200, await reauditedNone.clone().text());
  const reauditedNonePayload = await reauditedNone.json();
  assert.equal(reauditedNonePayload.workflowStatus, 'AUDITADA');
  assert.equal(reauditedNonePayload.noResponsibleStore, false);
  assert.equal(reauditedNonePayload.offenderStore.id, storeB.id);
  const backToNone = await request(base, `/sac/complaints/${noneComplaint.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ noResponsibleStore: true }) });
  assert.equal(backToNone.status, 200, await backToNone.clone().text());
  assert.equal((await backToNone.json()).noResponsibleStore, true);

  const draftCreated = await request(base, '/sac/complaints', creatorCookie, { method: 'POST', body: JSON.stringify({ ...payload, customerName: 'Cliente Rascunho' }) });
  assert.equal(draftCreated.status, 201, await draftCreated.clone().text());
  const draft = await draftCreated.json();
  assert.equal(draft.workflowStatus, 'RASCUNHO');
  const draftAudit = await request(base, `/sac/complaints/${draft.id}/audit`, auditorCookie, { method: 'POST', body: JSON.stringify({ offenderStoreId: storeA.id }) });
  assert.equal(draftAudit.status, 409);

  const deactivated = await request(base, `/admin/sac-options/${complaintType.id}`, adminCookie, { method: 'PUT', body: JSON.stringify({ active: false }) });
  assert.equal(deactivated.status, 200, await deactivated.clone().text());
  const preserved = await request(base, `/sac/complaints/${complaint.id}`, viewerCookie);
  assert.equal((await preserved.json()).complaintType.label, complaintType.label);

  const storeDeniedNoLink = await request(base, '/sac/my-store/complaints', storeNoLinkCookie);
  assert.equal(storeDeniedNoLink.status, 403);
  const storeDeniedCreator = await request(base, '/sac/my-store/complaints', creatorCookie);
  assert.equal(storeDeniedCreator.status, 403);

  const storeListA = await request(base, '/sac/my-store/complaints?dateFrom=2026-11-01&dateTo=2026-11-30', storeCookie);
  assert.equal(storeListA.status, 200, await storeListA.clone().text());
  const storeListAPayload = await storeListA.json();
  assert.equal(storeListAPayload.items.some((item) => item.id === complaint.id), true);
  assert.equal(storeListAPayload.items.some((item) => item.id === noneComplaint.id), false);
  const storeItem = storeListAPayload.items.find((item) => item.id === complaint.id);
  assert.equal(storeItem.customerName, 'M*** S***');
  assert.equal(Object.prototype.hasOwnProperty.call(storeItem, 'observation'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(storeItem, 'history'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(storeItem, 'createdBy'), false);

  const storeListB = await request(base, '/sac/my-store/complaints?dateFrom=2026-11-01&dateTo=2026-11-30', storeCookieB);
  assert.equal(storeListB.status, 200, await storeListB.clone().text());
  const storeListBPayload = await storeListB.json();
  assert.equal(storeListBPayload.items.some((item) => item.id === complaint.id), false);
  assert.equal(storeListBPayload.items.some((item) => item.id === noneComplaint.id), false);

  const storeDetail = await request(base, `/sac/my-store/complaints/${complaint.id}`, storeCookie);
  assert.equal(storeDetail.status, 200, await storeDetail.clone().text());
  const storeDetailPayload = await storeDetail.json();
  assert.equal(storeDetailPayload.customerName, 'M*** S***');
  assert.equal(Object.prototype.hasOwnProperty.call(storeDetailPayload, 'observation'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(storeDetailPayload, 'history'), false);

  const storeDetailWrongStore = await request(base, `/sac/my-store/complaints/${complaint.id}`, storeCookieB);
  assert.equal(storeDetailWrongStore.status, 404);
  const storeDetailNone = await request(base, `/sac/my-store/complaints/${noneComplaint.id}`, storeCookieB);
  assert.equal(storeDetailNone.status, 404);

  const filteredNone = await request(base, `/sac/complaints?offenderStoreId=none&workflowStatus=AUDITADA&pageSize=50`, viewerCookie);
  assert.equal(filteredNone.status, 200, await filteredNone.clone().text());
  assert.equal((await filteredNone.json()).items.some((item) => item.id === noneComplaint.id), true);
});

function normalize(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
