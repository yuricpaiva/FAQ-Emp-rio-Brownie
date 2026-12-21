const { PrismaClient, Prisma } = require('@prisma/client');
const catalog = require('../services/everestWorkshopCatalog');
const { hasAtMostFourDecimalPlaces, normalizeDecimalText } = require('../utils/decimal');
const {
  calculateWorkshop,
  parsePositiveDecimal,
  parseTargetPriceCents,
  parseUtilization,
  suggestComponentType,
} = require('../services/workshopCost');

const prisma = new PrismaClient();
const COMPONENT_TYPES = ['INSUMO', 'COMPLEMENTO'];

function fail(res, status, error) {
  return res.status(status).json({ error });
}

function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

function decimalToNumber(value) {
  if (value === null || value === undefined) return null;
  const number = Number(value.toString());
  return Number.isFinite(number) ? number : null;
}

function decimalText(value, places = 6) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const fixed = Number(value).toFixed(places);
  return fixed.replace(/\.?0+$/, '') || '0';
}

function sameTimestamp(stored, received) {
  if (!received) return false;
  const left = new Date(stored).getTime();
  const right = new Date(received).getTime();
  return Number.isFinite(left) && Number.isFinite(right) && left === right;
}

function normalizeSearch(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function author(id, name) {
  if (!id && !name) return null;
  return { id: id || null, name: name || '' };
}

function centsToPrice(cents) {
  if (cents === null || cents === undefined) return null;
  return cents / 100;
}

function serializeProduct(product, { activeById = null } = {}) {
  const items = [...product.items].sort((left, right) => left.position - right.position).map((item) => {
    const liveActive = activeById ? activeById.get(item.everestItemId) : undefined;
    return {
      id: item.id,
      position: item.position,
      everestItemId: item.everestItemId,
      everestCode: item.everestCode,
      description: item.description,
      unit: item.unit,
      componentType: item.componentType,
      everestComponentType: item.everestComponentType,
      quantity: decimalToNumber(item.quantity),
      utilizationPercent: decimalToNumber(item.utilizationPercent),
      unitCost: decimalToNumber(item.unitCost),
      costSource: item.costSource,
      active: liveActive === undefined ? item.activeSnapshot : liveActive,
      packaging: Number(item.everestComponentType) === 280,
    };
  });
  const calculated = calculateWorkshop({
    yieldQuantity: decimalToNumber(product.yieldQuantity),
    targetPrice: centsToPrice(product.targetPriceCents),
    items,
  });
  return {
    id: product.id,
    name: product.name,
    baseEverestItemId: product.baseEverestItemId,
    baseEverestCode: product.baseEverestCode,
    baseName: product.baseName,
    yieldQuantity: decimalToNumber(product.yieldQuantity),
    yieldUnit: product.yieldUnit,
    targetPriceCents: product.targetPriceCents,
    costsUpdatedAt: product.costsUpdatedAt,
    duplicatedFromId: product.duplicatedFromId,
    createdBy: author(product.createdById, product.createdByName),
    updatedBy: author(product.updatedById, product.updatedByName),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
    partial: calculated.partial,
    missingCount: calculated.missingCount,
    recipeCost: calculated.recipeCost,
    unitCost: calculated.unitCost,
    inputSubtotal: calculated.inputSubtotal,
    complementSubtotal: calculated.complementSubtotal,
    margin: calculated.margin,
    itemCount: items.length,
    items: calculated.lines.map((line) => ({
      ...line,
      lineCost: line.lineCost,
      share: line.share,
    })),
  };
}

function listItem(product) {
  const full = serializeProduct(product);
  return {
    id: full.id,
    name: full.name,
    unitCost: full.unitCost,
    yieldUnit: full.yieldUnit,
    partial: full.partial,
    missingCount: full.missingCount,
    itemCount: full.itemCount,
    updatedAt: full.updatedAt,
    updatedByName: full.updatedBy?.name || '',
    costsUpdatedAt: full.costsUpdatedAt,
  };
}

async function loadProduct(id) {
  return prisma.workshopProduct.findUnique({
    where: { id },
    include: { items: { orderBy: { position: 'asc' } } },
  });
}

function decimalError(value, zeroMessage, placesMessage) {
  const normalized = normalizeDecimalText(value);
  if (!/^\d+(?:\.\d+)?$/.test(normalized) || !(Number(normalized) > 0)) return zeroMessage;
  if (!hasAtMostFourDecimalPlaces(normalized)) return placesMessage;
  return '';
}

function validatePayload(body) {
  const name = String(body?.name ?? '').trim();
  if (!name || name.length > 120) return { error: 'Informe um nome de 1 a 120 caracteres.' };
  const yieldError = decimalError(body?.yieldQuantity, 'Informe um rendimento maior que zero.', 'Use no máximo 4 casas decimais no rendimento.');
  if (yieldError) return { error: yieldError };
  const yieldQuantity = parsePositiveDecimal(body?.yieldQuantity);
  const yieldUnit = String(body?.yieldUnit ?? '').trim();
  if (!yieldUnit || yieldUnit.length > 20) return { error: 'Informe a unidade do rendimento.' };
  const price = parseTargetPriceCents(body?.targetPrice ?? (body?.targetPriceCents === null || body?.targetPriceCents === undefined ? '' : body.targetPriceCents / 100));
  if (body?.targetPriceCents !== undefined && body?.targetPrice === undefined && body.targetPriceCents !== null) {
    if (!Number.isInteger(body.targetPriceCents) || body.targetPriceCents <= 0) {
      return { error: 'Informe um preço maior que zero ou deixe em branco.' };
    }
  }
  if (price.error) return { error: 'Informe um preço maior que zero ou deixe em branco.' };
  if (!Array.isArray(body?.items)) return { error: 'Informe a composição do produto.' };
  if (body.items.length > 200) return { error: 'A composição pode ter no máximo 200 itens.' };
  const items = [];
  for (const raw of body.items) {
    const everestItemId = String(raw?.everestItemId ?? '').trim();
    if (!everestItemId || everestItemId.length > 40) return { error: 'Selecione um item válido.' };
    const quantityError = decimalError(raw?.quantity, 'Informe uma quantidade maior que zero.', 'Use no máximo 4 casas decimais na quantidade.');
    if (quantityError) return { error: quantityError };
    const quantity = parsePositiveDecimal(raw?.quantity);
    const componentType = String(raw?.componentType || '').trim().toUpperCase();
    if (!COMPONENT_TYPES.includes(componentType)) return { error: 'A classificação do item deve ser Insumo ou Complemento.' };
    const utilizationPercent = parseUtilization(raw?.utilizationPercent);
    if (utilizationPercent === null) return { error: 'O aproveitamento precisa ser maior que zero e no máximo 100.' };
    items.push({ everestItemId, quantity, componentType, utilizationPercent });
  }
  const targetPriceCents = body?.targetPrice === undefined && Number.isInteger(body?.targetPriceCents)
    ? body.targetPriceCents
    : price.cents;
  return {
    value: {
      name,
      yieldQuantity,
      yieldUnit,
      targetPriceCents: targetPriceCents || null,
      baseEverestItemId: cleanOptional(body?.baseEverestItemId, 40),
      baseEverestCode: cleanOptional(body?.baseEverestCode, 40),
      baseName: cleanOptional(body?.baseName, 160),
      items,
    },
  };
}

function cleanOptional(value, max) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  return text.slice(0, max);
}

async function resolveLines(rawItems, existingItems = []) {
  let resolved = null;
  let unavailable = false;
  try {
    resolved = await catalog.getItemsByIds(rawItems.map((item) => item.everestItemId));
  } catch (error) {
    if (!error.statusCode) throw error;
    unavailable = true;
  }
  const rows = [];
  const usedExisting = new Set();
  for (let index = 0; index < rawItems.length; index += 1) {
    const raw = rawItems[index];
    const live = resolved ? resolved[index] : null;
    if (live) {
      rows.push(rowFromLive(raw, live, index));
      continue;
    }
    if (resolved && !live) return { error: 'Selecione um item válido.', status: 400 };
    const previousIndex = existingItems.findIndex((item, itemIndex) => (
      !usedExisting.has(itemIndex) && item.everestItemId === raw.everestItemId
    ));
    if (previousIndex === -1) {
      return { error: 'Não foi possível consultar os itens e custos do Everest agora.', status: 503 };
    }
    usedExisting.add(previousIndex);
    rows.push(rowFromSaved(raw, existingItems[previousIndex], index));
  }
  return { rows, costsRefreshed: !unavailable && Boolean(resolved) };
}

function rowFromLive(raw, live, index) {
  return {
    position: index,
    everestItemId: live.everestItemId,
    everestCode: String(live.code || live.everestItemId),
    description: String(live.description || ''),
    unit: String(live.unit || 'UN'),
    componentType: raw.componentType,
    everestComponentType: live.everestComponentType ?? (live.packaging ? 280 : 281),
    quantity: decimalText(raw.quantity, 4),
    utilizationPercent: decimalText(raw.utilizationPercent, 4),
    unitCost: live.unitCost === null || live.unitCost === undefined ? null : decimalText(live.unitCost, 6),
    costSource: live.costSource || null,
    activeSnapshot: live.active !== false,
  };
}

function rowFromSaved(raw, saved, index) {
  return {
    position: index,
    everestItemId: saved.everestItemId,
    everestCode: saved.everestCode,
    description: saved.description,
    unit: saved.unit,
    componentType: raw.componentType,
    everestComponentType: saved.everestComponentType,
    quantity: decimalText(raw.quantity, 4),
    utilizationPercent: decimalText(raw.utilizationPercent, 4),
    unitCost: saved.unitCost === null || saved.unitCost === undefined ? null : decimalText(saved.unitCost, 6),
    costSource: saved.costSource,
    activeSnapshot: saved.activeSnapshot,
  };
}

function productData(value, user, rows, { costsRefreshed, previousCostsUpdatedAt = null, duplicatedFromId = null, creating = false }) {
  return {
    name: value.name,
    baseEverestItemId: value.baseEverestItemId,
    baseEverestCode: value.baseEverestCode,
    baseName: value.baseName,
    yieldQuantity: value.yieldQuantity,
    yieldUnit: value.yieldUnit,
    targetPriceCents: value.targetPriceCents,
    costsUpdatedAt: costsRefreshed || rows.length === 0 ? new Date() : previousCostsUpdatedAt,
    ...(creating ? { createdById: user.id, createdByName: user.name, duplicatedFromId } : {}),
    updatedById: user.id,
    updatedByName: user.name,
    items: { create: rows },
  };
}

async function status(_req, res) {
  return res.json(catalog.getStatus());
}

async function list(req, res) {
  const products = await prisma.workshopProduct.findMany({ include: { items: true } });
  const term = normalizeSearch(req.query.search);
  const filtered = term
    ? products.filter((product) => normalizeSearch(product.name).includes(term))
    : products;
  const sort = String(req.query.sort || 'updated');
  filtered.sort((left, right) => (
    sort === 'name'
      ? left.name.localeCompare(right.name, 'pt-BR')
      : new Date(right.updatedAt) - new Date(left.updatedAt)
  ));
  return res.json({
    ...catalog.getStatus(),
    products: filtered.map(listItem),
  });
}

async function create(req, res) {
  const parsed = validatePayload(req.body);
  if (parsed.error) return fail(res, 400, parsed.error);
  const resolved = await resolveLines(parsed.value.items);
  if (resolved.error) return fail(res, resolved.status, resolved.error);
  const product = await prisma.workshopProduct.create({
    data: productData(parsed.value, req.user, resolved.rows, { costsRefreshed: resolved.costsRefreshed, creating: true }),
    include: { items: { orderBy: { position: 'asc' } } },
  });
  return res.status(201).json(serializeProduct(product));
}

async function get(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Informe um identificador válido.');
  const product = await loadProduct(id);
  if (!product) return fail(res, 404, 'Esta criação não foi encontrada.');
  const activeById = await liveActiveMap(product.items);
  return res.json({ ...serializeProduct(product, { activeById }), ...catalog.getStatus() });
}

async function liveActiveMap(items) {
  if (!items.length || !catalog.getStatus().available) return null;
  try {
    const resolved = await catalog.getItemsByIds(items.map((item) => item.everestItemId));
    const map = new Map();
    items.forEach((item, index) => {
      const live = resolved[index];
      if (live) map.set(item.everestItemId, live.active !== false);
    });
    return map;
  } catch (_error) {
    return null;
  }
}

async function update(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Informe um identificador válido.');
  const parsed = validatePayload(req.body);
  if (parsed.error) return fail(res, 400, parsed.error);
  const current = await loadProduct(id);
  if (!current) return fail(res, 404, 'Esta criação não foi encontrada.');
  if (!sameTimestamp(current.updatedAt, req.body?.updatedAt)) {
    return fail(res, 409, 'Esta criação foi alterada por outra pessoa. Recarregue para ver a versão atual.');
  }
  const resolved = await resolveLines(parsed.value.items, current.items);
  if (resolved.error) return fail(res, resolved.status, resolved.error);
  const product = await prisma.$transaction(async (tx) => {
    await tx.workshopProductItem.deleteMany({ where: { workshopProductId: id } });
    return tx.workshopProduct.update({
      where: { id },
      data: productData(parsed.value, req.user, resolved.rows, {
        costsRefreshed: resolved.costsRefreshed,
        previousCostsUpdatedAt: current.costsUpdatedAt,
      }),
      include: { items: { orderBy: { position: 'asc' } } },
    });
  });
  return res.json(serializeProduct(product));
}

async function remove(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Informe um identificador válido.');
  const current = await prisma.workshopProduct.findUnique({ where: { id } });
  if (!current) return fail(res, 404, 'Esta criação não foi encontrada.');
  await prisma.workshopProduct.delete({ where: { id } });
  return res.json({ ok: true });
}

async function nextCopyName(name) {
  const base = String(name || '').replace(/ \(cópia(?: \d+)?\)$/u, '').trim() || 'Produto';
  const existing = await prisma.workshopProduct.findMany({ select: { name: true } });
  const names = new Set(existing.map((entry) => entry.name));
  const build = (suffix) => {
    const room = Math.max(1, 120 - suffix.length);
    return `${base.slice(0, room).trim()}${suffix}`;
  };
  let candidate = build(' (cópia)');
  let number = 2;
  while (names.has(candidate)) {
    candidate = build(` (cópia ${number})`);
    number += 1;
  }
  return candidate;
}

async function duplicate(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Informe um identificador válido.');
  const current = await loadProduct(id);
  if (!current) return fail(res, 404, 'Esta criação não foi encontrada.');
  const name = await nextCopyName(current.name);
  const product = await prisma.workshopProduct.create({
    data: {
      name,
      baseEverestItemId: current.baseEverestItemId,
      baseEverestCode: current.baseEverestCode,
      baseName: current.baseName,
      yieldQuantity: current.yieldQuantity,
      yieldUnit: current.yieldUnit,
      targetPriceCents: current.targetPriceCents,
      costsUpdatedAt: current.costsUpdatedAt,
      duplicatedFromId: current.id,
      createdById: req.user.id,
      createdByName: req.user.name,
      updatedById: req.user.id,
      updatedByName: req.user.name,
      items: {
        create: current.items.map((item) => ({
          position: item.position,
          everestItemId: item.everestItemId,
          everestCode: item.everestCode,
          description: item.description,
          unit: item.unit,
          componentType: item.componentType,
          everestComponentType: item.everestComponentType,
          quantity: item.quantity,
          utilizationPercent: item.utilizationPercent,
          unitCost: item.unitCost,
          costSource: item.costSource,
          activeSnapshot: item.activeSnapshot,
        })),
      },
    },
    include: { items: { orderBy: { position: 'asc' } } },
  });
  return res.status(201).json(serializeProduct(product));
}

async function compare(req, res) {
  const ids = String(req.query.ids || '').split(',').map((value) => value.trim()).filter(Boolean);
  if (ids.length < 2) return fail(res, 400, 'Selecione pelo menos 2 criações para comparar.');
  if (ids.length > 3) return fail(res, 400, 'Compare até 3 produtos por vez.');
  const parsedIds = ids.map(parseId);
  if (parsedIds.some((id) => !id)) return fail(res, 400, 'Informe um identificador válido.');
  const products = [];
  for (const id of parsedIds) {
    const product = await loadProduct(id);
    if (!product) return fail(res, 404, 'Esta criação não foi encontrada.');
    products.push(serializeProduct(product));
  }
  return res.json({ products });
}

async function refreshCosts(req, res) {
  const id = parseId(req.params.id);
  if (!id) return fail(res, 400, 'Informe um identificador válido.');
  const product = await loadProduct(id);
  if (!product) return fail(res, 404, 'Esta criação não foi encontrada.');
  let resolved;
  try {
    resolved = await catalog.getItemsByIds(product.items.map((item) => item.everestItemId));
  } catch (error) {
    if (error.statusCode) return fail(res, error.statusCode, error.message);
    throw error;
  }
  const current = serializeProduct(product);
  const items = product.items.map((item, index) => {
    const live = resolved[index];
    if (!live) return { error: true };
    return {
      everestItemId: item.everestItemId,
      description: live.description || item.description,
      previousUnitCost: decimalToNumber(item.unitCost),
      unitCost: live.unitCost ?? null,
      costSource: live.costSource || null,
      active: live.active !== false,
      quantity: decimalToNumber(item.quantity),
      utilizationPercent: decimalToNumber(item.utilizationPercent),
      componentType: item.componentType,
    };
  });
  if (items.some((item) => item.error)) return fail(res, 503, 'Não foi possível consultar os itens e custos do Everest agora.');
  const next = calculateWorkshop({
    yieldQuantity: decimalToNumber(product.yieldQuantity),
    targetPrice: centsToPrice(product.targetPriceCents),
    items,
  });
  return res.json({
    costsUpdatedAt: new Date().toISOString(),
    previousRecipeCost: current.recipeCost,
    recipeCost: next.recipeCost,
    previousUnitCost: current.unitCost,
    unitCost: next.unitCost,
    items: items.map((item) => ({
      everestItemId: item.everestItemId,
      description: item.description,
      previousUnitCost: item.previousUnitCost,
      unitCost: item.unitCost,
      costSource: item.costSource,
      active: item.active,
    })),
  });
}

async function catalogItems(req, res) {
  try {
    const result = await catalog.searchItems(req.query.search);
    return res.json({ ...result, ...catalog.getStatus() });
  } catch (error) {
    if (error.statusCode) return fail(res, error.statusCode, error.message);
    throw error;
  }
}

async function baseProducts(req, res) {
  try {
    const result = await catalog.searchBaseProducts(req.query.search);
    return res.json({ ...result, ...catalog.getStatus() });
  } catch (error) {
    if (error.statusCode) return fail(res, error.statusCode, error.message);
    throw error;
  }
}

async function composition(req, res) {
  try {
    const result = await catalog.getComposition(req.params.everestItemId);
    if (!result) return fail(res, 404, 'Este produto não foi encontrado.');
    const items = (result.items || []).map((item) => ({
      ...item,
      componentType: suggestComponentType(item),
    }));
    return res.json({ ...result, items, ...catalog.getStatus() });
  } catch (error) {
    if (error.statusCode) return fail(res, error.statusCode, error.message);
    throw error;
  }
}

function handleError(error, _req, res, next) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) return next(error);
  if (error.statusCode) return fail(res, error.statusCode, error.message);
  return next(error);
}

module.exports = {
  baseProducts,
  catalogItems,
  compare,
  composition,
  create,
  duplicate,
  get,
  handleError,
  list,
  refreshCosts,
  remove,
  status,
  update,
};
