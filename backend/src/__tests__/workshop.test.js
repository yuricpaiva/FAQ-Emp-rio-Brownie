const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const app = require('../app');
const catalog = require('../services/everestWorkshopCatalog');
const { calculateWorkshop } = require('../services/workshopCost');

const prisma = new PrismaClient();
const UNAVAILABLE = 'Não foi possível consultar os itens e custos do Everest agora.';

const sugar = catalogItem('1001', 'ACUCAR', 'ACUCAR CRISTAL', 'KG', 3.1489);
const dpo = catalogItem('1002', 'DPO', 'DPO', 'KG', 52.1019);
const milk = catalogItem('1003', 'LEITE-PO', 'LEITE EM PO', 'KG', 36.0837);
const salt = catalogItem('1004', 'SAL', 'SAL', 'KG', 1.1525);
const essence = catalogItem('5001', 'ESSENCIA', 'ESSENCIA SEM CUSTO', 'ML', null);
const inactive = catalogItem('6001', 'CHOC-INAT', 'CHOCOLATE INATIVO', 'KG', 20, { active: false });
const jar = catalogItem('2001', 'POTE', 'POTE 500ML', 'UN', 0.85, { packaging: true, everestComponentType: 280 });
const catalogItems = [sugar, dpo, milk, salt, essence, inactive, jar];

function catalogItem(everestItemId, code, description, unit, unitCost, extra = {}) {
  return {
    everestItemId,
    code,
    description,
    unit,
    unitCost,
    costSource: unitCost ? 'MEDIO' : null,
    packaging: Boolean(extra.packaging),
    hasRecipe: Boolean(extra.hasRecipe),
    active: extra.active !== false,
    everestComponentType: extra.everestComponentType ?? (extra.packaging ? 280 : 281),
  };
}

function installCatalog({ unavailable = false } = {}) {
  const byId = new Map(catalogItems.map((item) => [item.everestItemId, item]));
  catalog.setCatalog({
    source: unavailable ? 'unavailable' : 'everest',
    sample: false,
    available: !unavailable,
    async searchItems(search) {
      if (unavailable) throw new catalog.WorkshopCatalogError(UNAVAILABLE);
      const term = String(search || '').toLowerCase();
      const found = catalogItems.filter((item) => item.active && `${item.code} ${item.description}`.toLowerCase().includes(term));
      return { items: found.slice(0, 30), hasMore: found.length > 30 };
    },
    async searchBaseProducts(search) {
      if (unavailable) throw new catalog.WorkshopCatalogError(UNAVAILABLE);
      const term = String(search || '').toLowerCase();
      return {
        items: [{ everestItemId: '1582', code: '1582', description: 'GELATO DE NINHO A GRANEL', unit: 'KG', hasRecipe: true, unitCost: 14.3074, active: true }]
          .filter((item) => `${item.code} ${item.description}`.toLowerCase().includes(term)),
        hasMore: false,
      };
    },
    async getComposition(everestItemId) {
      if (unavailable) throw new catalog.WorkshopCatalogError(UNAVAILABLE);
      if (String(everestItemId) === '7002') {
        return { everestItemId: '7002', code: '7002', name: 'PRODUTO SEM ITENS NA FICHA', unit: 'UN', hasRecipe: true, yieldQuantity: 1, yieldUnit: 'UN', items: [] };
      }
      if (String(everestItemId) !== '1582') return null;
      return {
        everestItemId: '1582',
        code: '1582',
        name: 'GELATO DE NINHO A GRANEL',
        unit: 'KG',
        hasRecipe: true,
        yieldQuantity: 95.2,
        yieldUnit: 'KG',
        items: [
          { ...sugar, quantity: 12.66, utilizationPercent: 100 },
          { ...dpo, quantity: 10.638, utilizationPercent: 100 },
          { ...milk, quantity: 21.277, utilizationPercent: 100 },
          { ...salt, quantity: 0.16, utilizationPercent: 100 },
        ],
      };
    },
    async getItemsByIds(ids) {
      if (unavailable) throw new catalog.WorkshopCatalogError(UNAVAILABLE);
      return ids.map((id) => byId.get(String(id)) || null);
    },
  });
}

function gelatoItems(extra = {}) {
  return [
    line(sugar, '12,66'),
    line(dpo, '10.638'),
    line(milk, '21,277'),
    { ...line(salt, '0,16'), ...extra },
  ];
}

function line(item, quantity, componentType = 'INSUMO') {
  return { everestItemId: item.everestItemId, quantity, componentType, utilizationPercent: 100 };
}

function draft(overrides = {}) {
  return {
    name: 'Gelato de teste',
    yieldQuantity: '95,2',
    yieldUnit: 'KG',
    targetPrice: '',
    items: gelatoItems(),
    ...overrides,
  };
}

async function request(base, path, { method = 'GET', cookie, body } = {}) {
  return fetch(`${base}${path}`, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function login(base, email, password) {
  const response = await request(base, '/api/auth/login', { method: 'POST', body: { email, password } });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}

async function json(response, status = 200) {
  if (response.status !== status) assert.fail(`Esperado ${status}, recebido ${response.status}: ${await response.text()}`);
  return response.json();
}

test('cálculo da oficina segue a ficha de conferência, aproveitamento, custo parcial e margem', () => {
  const result = calculateWorkshop({
    yieldQuantity: 95.2,
    items: [
      { quantity: '12,66', unitCost: 3.1489, utilizationPercent: 100, componentType: 'INSUMO', description: 'ACUCAR CRISTAL' },
      { quantity: 10.638, unitCost: 52.1019, utilizationPercent: 100, componentType: 'INSUMO', description: 'DPO' },
      { quantity: 21.277, unitCost: 36.0837, utilizationPercent: 100, componentType: 'INSUMO', description: 'LEITE EM PO' },
      { quantity: 0.16, unitCost: 1.1525, utilizationPercent: 100, componentType: 'INSUMO', description: 'SAL' },
    ],
  });
  assert.ok(Math.abs(result.recipeCost - 1362.06) < 0.01);
  assert.ok(Math.abs(result.unitCost - 14.3074) < 0.0001);
  assert.equal(result.partial, false);

  const otherYield = calculateWorkshop({ yieldQuantity: 2, items: [{ quantity: 1, unitCost: 10, utilizationPercent: 100, componentType: 'INSUMO' }] });
  assert.equal(otherYield.unitCost, 5);

  const utilization = calculateWorkshop({
    yieldQuantity: 1,
    items: [{ quantity: 10, unitCost: 2, utilizationPercent: 80, componentType: 'COMPLEMENTO' }],
  });
  assert.equal(utilization.lines[0].lineCost, 25);
  assert.equal(utilization.complementSubtotal, 25);

  const partial = calculateWorkshop({
    yieldQuantity: 1,
    targetPrice: 20,
    items: [
      { quantity: 1, unitCost: 5, utilizationPercent: 100, componentType: 'INSUMO', description: 'Com custo' },
      { quantity: 1, unitCost: null, utilizationPercent: 100, componentType: 'INSUMO', description: 'Sem custo' },
    ],
  });
  assert.equal(partial.partial, true);
  assert.equal(partial.missingCount, 1);
  assert.equal(partial.recipeCost, 5);
  assert.equal(partial.margin.reais, 15);
  assert.equal(partial.margin.percent, 0.75);
  assert.equal(partial.margin.costOverPrice, 0.25);

  const production = catalog.chooseUnitCost({ custo_unitario: 0, vl_custo_producao: 1362.06, qt_producao: 95.2, custo_medio: 3 });
  assert.equal(production.costSource, 'PRODUCAO');
  assert.ok(Math.abs(production.unitCost - 14.30735294) < 0.0001);
  const average = catalog.chooseUnitCost({ custo_unitario: 0, custo_medio: 3.1489 });
  assert.equal(average.costSource, 'MEDIO');
  assert.equal(catalog.chooseUnitCost({ custo_medio: 0, vl_custo_medio: null }).unitCost, null);
  const component = catalog.mapComponent({ id_item: 10, cd_item: 'EMB', ds_item: 'Pote', sg_unidademedida: 'UN', qt_aplicada: '1', pr_aproveitamento: 100, at_tipo_componente: 280, custo_medio: 0.85 });
  assert.equal(component.packaging, true);
  assert.equal(catalog.mapComponent({ at_tipo_componente: 708, id_item: 1 }), null);
});

test('a oficina só consulta o Everest', () => {
  const files = ['everestWorkshopApi.js', 'everestWorkshopCatalog.js', 'workshopSampleCatalog.js'];
  files.forEach((file) => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'services', file), 'utf8');
    assert.equal(/\b(INSERT|UPDATE|DELETE)\s+/i.test(source), false);
    ['POST', 'PUT', 'PATCH', 'DELETE'].forEach((verb) => {
      assert.equal(new RegExp(`method:\\s*['"]${verb}['"]`).test(source), false, file);
    });
  });
  const api = fs.readFileSync(path.join(__dirname, '..', 'services', 'everestWorkshopApi.js'), 'utf8');
  assert.match(api, /method:\s*'GET'/);
});

test('oficina: permissão, rascunho, cálculo, conflito, duplicação, comparação e catálogo', async (t) => {
  process.env.JWT_SECRET ||= 'workshop-tests-secret';
  installCatalog();
  const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const password = 'workshop-test-123';
  const passwordHash = await bcrypt.hash(password, 4);
  const users = await Promise.all(['admin', 'production_manager', 'reader', 'store', 'creator'].map((role) => (
    prisma.user.create({ data: { name: `Oficina ${role}`, email: `workshop-${role}-${suffix}@test.local`, passwordHash, role } })
  )));
  const [admin, manager, reader, store, creator] = users;
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const createdIds = [];

  t.after(async () => {
    catalog.resetCatalog();
    server.close();
    if (createdIds.length) await prisma.workshopProduct.deleteMany({ where: { id: { in: createdIds } } });
    await prisma.workshopProduct.deleteMany({ where: { name: { contains: suffix } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });
  });

  assert.equal((await request(base, '/api/workshop/products')).status, 401);
  const cookies = {
    admin: await login(base, admin.email, password),
    manager: await login(base, manager.email, password),
    reader: await login(base, reader.email, password),
    store: await login(base, store.email, password),
    creator: await login(base, creator.email, password),
  };
  for (const role of ['reader', 'store', 'creator']) {
    assert.equal((await request(base, '/api/workshop/products', { cookie: cookies[role] })).status, 403);
  }
  assert.equal((await request(base, '/api/workshop/products', { cookie: cookies.manager })).status, 200);

  const invalidName = await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ name: '  ' }) });
  assert.equal(invalidName.status, 400);
  assert.match((await invalidName.json()).error, /nome/i);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ yieldQuantity: '0' }) })).status, 400);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ items: [line(sugar, '0')] }) })).status, 400);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ items: [line(sugar, '-1')] }) })).status, 400);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ items: [line(sugar, '1,12345')] }) })).status, 400);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ items: [{ ...line(sugar, '1'), componentType: 'OUTRO' }] }) })).status, 400);
  assert.equal((await request(base, '/api/workshop/products', { method: 'POST', cookie: cookies.admin, body: draft({ targetPrice: '0' }) })).status, 400);

  const created = await json(await request(base, '/api/workshop/products', {
    method: 'POST',
    cookie: cookies.admin,
    body: draft({ name: `Gelato ${suffix}`, targetPrice: '20' }),
  }), 201);
  createdIds.push(created.id);
  assert.equal(created.createdBy.id, admin.id);
  assert.ok(Math.abs(created.recipeCost - 1362.06) < 0.01);
  assert.ok(Math.abs(created.unitCost - 14.3074) < 0.0001);
  assert.equal(created.partial, false);
  assert.ok(created.margin.reais > 0);
  assert.equal(created.items[0].everestCode, 'ACUCAR');
  assert.equal(created.items[0].unitCost, 3.1489);

  const listed = await json(await request(base, `/api/workshop/products?search=${encodeURIComponent('gelato')}&sort=name`, { cookie: cookies.manager }));
  assert.equal(listed.products.some((product) => product.id === created.id), true);

  const opened = await json(await request(base, `/api/workshop/products/${created.id}`, { cookie: cookies.manager }));
  assert.equal(opened.name, created.name);

  const conflict = await request(base, `/api/workshop/products/${created.id}`, {
    method: 'PUT',
    cookie: cookies.manager,
    body: draft({ name: `Gelato ${suffix}`, updatedAt: '2000-01-01T00:00:00.000Z' }),
  });
  assert.equal(conflict.status, 409);

  const updated = await json(await request(base, `/api/workshop/products/${created.id}`, {
    method: 'PUT',
    cookie: cookies.manager,
    body: draft({
      name: `Gelato ${suffix}`,
      updatedAt: created.updatedAt,
      yieldQuantity: '1',
      yieldUnit: 'UN',
      items: [{ ...line(sugar, '2'), utilizationPercent: 50 }, line(essence, '1', 'COMPLEMENTO')],
    }),
  }));
  assert.equal(updated.updatedBy.id, manager.id);
  assert.equal(updated.partial, true);
  assert.equal(updated.missingCount, 1);
  assert.ok(Math.abs(updated.recipeCost - 12.5956) < 0.0001);
  assert.equal(updated.items[1].componentType, 'COMPLEMENTO');

  const originalAfterEdit = await json(await request(base, `/api/workshop/products/${created.id}`, { cookie: cookies.admin }));
  const copy = await json(await request(base, `/api/workshop/products/${created.id}/duplicate`, { method: 'POST', cookie: cookies.admin }), 201);
  createdIds.push(copy.id);
  assert.equal(copy.name, `${created.name} (cópia)`);
  assert.equal(copy.duplicatedFromId, created.id);
  const copyEdited = await json(await request(base, `/api/workshop/products/${copy.id}`, {
    method: 'PUT',
    cookie: cookies.admin,
    body: draft({ name: `Copia alterada ${suffix}`, updatedAt: copy.updatedAt, items: [line(jar, '2', 'COMPLEMENTO')], yieldQuantity: '1', yieldUnit: 'UN' }),
  }));
  assert.equal(copyEdited.items.length, 1);
  const originalStill = await json(await request(base, `/api/workshop/products/${created.id}`, { cookie: cookies.admin }));
  assert.equal(originalStill.name, originalAfterEdit.name);
  assert.equal(originalStill.items.length, originalAfterEdit.items.length);

  const third = await json(await request(base, '/api/workshop/products', {
    method: 'POST',
    cookie: cookies.admin,
    body: draft({ name: `Terceiro ${suffix}`, yieldQuantity: '1', yieldUnit: 'UN', items: [line(jar, '1', 'COMPLEMENTO')] }),
  }), 201);
  createdIds.push(third.id);
  const compared = await json(await request(base, `/api/workshop/compare?ids=${created.id},${copy.id},${third.id}`, { cookie: cookies.admin }));
  assert.equal(compared.products.length, 3);
  assert.equal((await request(base, `/api/workshop/compare?ids=${created.id}`, { cookie: cookies.admin })).status, 400);
  assert.equal((await request(base, `/api/workshop/compare?ids=1,2,3,4`, { cookie: cookies.admin })).status, 400);

  const found = await json(await request(base, '/api/workshop/catalog/items?search=acucar', { cookie: cookies.admin }));
  assert.equal(found.items.some((item) => item.everestItemId === '1001'), true);
  assert.equal(found.items.some((item) => item.everestItemId === '6001'), false);
  const composition = await json(await request(base, '/api/workshop/catalog/base-products/1582/composition', { cookie: cookies.admin }));
  assert.equal(composition.items.length, 4);
  assert.equal(composition.yieldQuantity, 95.2);
  assert.equal((await request(base, '/api/workshop/catalog/base-products/999/composition', { cookie: cookies.admin })).status, 404);

  installCatalog({ unavailable: true });
  const down = await request(base, '/api/workshop/catalog/items?search=acucar', { cookie: cookies.admin });
  assert.equal(down.status, 503);
  assert.equal((await down.json()).error, UNAVAILABLE);
  const kept = await json(await request(base, `/api/workshop/products/${created.id}`, {
    method: 'PUT',
    cookie: cookies.admin,
    body: draft({
      name: `Gelato ${suffix}`,
      updatedAt: updated.updatedAt,
      yieldQuantity: '1',
      yieldUnit: 'UN',
      items: [
        { everestItemId: sugar.everestItemId, quantity: '3', componentType: 'INSUMO', utilizationPercent: 50 },
        { everestItemId: essence.everestItemId, quantity: '1', componentType: 'COMPLEMENTO', utilizationPercent: 100 },
      ],
    }),
  }));
  assert.equal(kept.items[0].unitCost, 3.1489);
  assert.equal((await request(base, `/api/workshop/products/${created.id}/refresh-costs`, { method: 'POST', cookie: cookies.admin })).status, 503);
  const savedWhileDown = await json(await request(base, `/api/workshop/products/${created.id}`, { cookie: cookies.admin }));
  assert.equal(savedWhileDown.name, `Gelato ${suffix}`);

  installCatalog();
  const refreshed = await json(await request(base, `/api/workshop/products/${created.id}/refresh-costs`, { method: 'POST', cookie: cookies.admin }));
  assert.equal(refreshed.items[0].unitCost, 3.1489);
  assert.equal((await request(base, `/api/workshop/products/${copy.id}`, { method: 'DELETE', cookie: cookies.manager })).status, 200);
  assert.equal((await request(base, `/api/workshop/products/${copy.id}`, { cookie: cookies.admin })).status, 404);
  assert.equal((await request(base, '/api/workshop/products/0', { cookie: cookies.admin })).status, 400);
});
