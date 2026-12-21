const { calculateWorkshop } = require('./workshopCost');

/**
 * Catálogo de desenvolvimento. Estes registros não vêm do Everest.
 * A Oficina só usa este módulo quando WORKSHOP_CATALOG_SOURCE=sample
 * e a interface mostra o aviso "Dados de exemplo".
 */

const INGREDIENTS = [
  item('1001', 'ACUCAR', 'ACUCAR CRISTAL', 'KG', { unitCost: 3.1489, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1002', 'DPO', 'DPO', 'KG', { unitCost: 52.1019, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1003', 'LEITE-PO', 'LEITE EM PO', 'KG', { unitCost: 36.0837, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1004', 'SAL', 'SAL', 'KG', { unitCost: 1.1525, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1005', 'FARINHA', 'FARINHA DE TRIGO', 'KG', { unitCost: 4.5, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1006', 'CACAU', 'CACAU EM PO', 'KG', { unitCost: 28, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1007', 'CONDENSADO', 'LEITE CONDENSADO', 'KG', { unitCost: 8.4, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1008', 'CHOC', 'CHOCOLATE EM BARRA', 'KG', { unitCost: 32, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1009', 'MANTEIGA', 'MANTEIGA SEM SAL', 'KG', { unitCost: 42.9, costSource: 'MEDIO', everestComponentType: 281 }),
  item('1010', 'OVO', 'OVO', 'UN', { unitCost: 0.72, costSource: 'MEDIO', everestComponentType: 281 }),
  item('2001', 'POTE', 'POTE 500ML', 'UN', { unitCost: 0.85, costSource: 'MEDIO', packaging: true, everestComponentType: 280 }),
  item('5001', 'ESSENCIA', 'ESSENCIA SEM CUSTO', 'ML', { unitCost: null, costSource: null, everestComponentType: 281 }),
  item('6001', 'CHOC-INAT', 'CHOCOLATE INATIVO', 'KG', { unitCost: 20, costSource: 'MEDIO', active: false, everestComponentType: 281 }),
  item('8001', 'CAIXA', 'CAIXA DE PRESENTE', 'UN', { unitCost: 1.25, costSource: 'MEDIO', packaging: true, everestComponentType: 280 }),
];

const RECIPES = {
  1582: recipe(95.2, 'KG', [
    line('1001', 12.66),
    line('1002', 10.638),
    line('1003', 21.277),
    line('1004', 0.16),
  ]),
  3001: recipe(1, 'KG', [
    line('1007', 0.5),
    line('1008', 0.2),
  ]),
  3002: recipe(1, 'KG', [
    line('1005', 0.4),
    line('1006', 0.15),
  ]),
  4001: recipe(1, 'UN', [
    line('3001', 0.12),
    line('3002', 0.18),
    line('2001', 1),
  ]),
  7002: recipe(1, 'UN', []),
};

function item(everestItemId, code, description, unit, extra = {}) {
  return {
    everestItemId,
    code,
    description,
    unit,
    active: extra.active !== false,
    packaging: Boolean(extra.packaging),
    hasRecipe: Boolean(extra.hasRecipe),
    unitCost: extra.unitCost === undefined ? null : extra.unitCost,
    costSource: extra.costSource || null,
    everestComponentType: extra.everestComponentType ?? null,
  };
}

function line(everestItemId, quantity, utilizationPercent = 100) {
  return { everestItemId, quantity, utilizationPercent };
}

function recipe(yieldQuantity, yieldUnit, items) {
  return { yieldQuantity, yieldUnit, items };
}

function productionCost(everestItemId, seen = new Set()) {
  if (seen.has(everestItemId)) return null;
  const recipeData = RECIPES[everestItemId];
  if (!recipeData || !recipeData.items.length) return null;
  const nextSeen = new Set(seen);
  nextSeen.add(everestItemId);
  const calculated = calculateWorkshop({
    yieldQuantity: recipeData.yieldQuantity,
    items: recipeData.items.map((entry) => {
      const source = findItem(entry.everestItemId);
      const nested = source?.hasRecipe ? productionCost(entry.everestItemId, nextSeen) : null;
      return {
        quantity: entry.quantity,
        utilizationPercent: entry.utilizationPercent,
        unitCost: nested === null ? source?.unitCost ?? null : nested,
        componentType: 'INSUMO',
      };
    }),
  });
  if (calculated.partial || calculated.unitCost === null) return null;
  return calculated.unitCost;
}

const PRODUCTS = [
  item('1582', '1582', 'GELATO DE NINHO A GRANEL', 'KG', { hasRecipe: true }),
  item('3001', '3001', 'RECHEIO DE BRIGADEIRO BRANCO A GRANEL', 'KG', { hasRecipe: true }),
  item('3002', '3002', 'FT MASSA DE BROWNIE', 'KG', { hasRecipe: true }),
  item('4001', '4001', 'MINI BOLO', 'UN', { hasRecipe: true }),
  item('7002', '7002', 'PRODUTO SEM ITENS NA FICHA', 'UN', { hasRecipe: true }),
];

const ALL_ITEMS = [...INGREDIENTS, ...PRODUCTS];
const byId = new Map(ALL_ITEMS.map((entry) => [entry.everestItemId, entry]));

PRODUCTS.forEach((product) => {
  const cost = productionCost(product.everestItemId);
  product.unitCost = cost;
  product.costSource = cost === null ? null : 'PRODUCAO';
});

function findItem(everestItemId) {
  return byId.get(String(everestItemId)) || null;
}

function normalizeSearch(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function searchPool(pool, search, limit = 30) {
  const term = normalizeSearch(search);
  if (term.length < 2) return { items: [], hasMore: false };
  const matches = pool.filter((entry) => {
    if (!entry.active) return false;
    return normalizeSearch(`${entry.code} ${entry.description}`).includes(term);
  });
  return {
    items: matches.slice(0, limit).map(publicItem),
    hasMore: matches.length > limit,
  };
}

function publicItem(entry) {
  const recipeData = RECIPES[entry.everestItemId];
  return {
    everestItemId: entry.everestItemId,
    code: entry.code,
    description: entry.description,
    unit: entry.unit,
    unitCost: entry.unitCost,
    costSource: entry.costSource,
    packaging: entry.packaging,
    hasRecipe: entry.hasRecipe,
    active: entry.active,
    everestComponentType: entry.everestComponentType,
    yieldQuantity: recipeData?.yieldQuantity ?? null,
    yieldUnit: recipeData?.yieldUnit || entry.unit,
  };
}

function compositionLine(entry) {
  const source = findItem(entry.everestItemId);
  const nestedCost = source?.hasRecipe ? productionCost(source.everestItemId) : null;
  const unitCost = nestedCost === null ? source?.unitCost ?? null : nestedCost;
  return {
    everestItemId: source.everestItemId,
    code: source.code,
    description: source.description,
    unit: source.unit,
    quantity: entry.quantity,
    utilizationPercent: entry.utilizationPercent,
    unitCost,
    costSource: source.hasRecipe && unitCost !== null ? 'PRODUCAO' : source.costSource,
    packaging: source.packaging,
    hasRecipe: source.hasRecipe,
    active: source.active,
    everestComponentType: source.everestComponentType,
  };
}

const sampleCatalog = {
  source: 'sample',
  sample: true,
  available: true,
  async searchItems(search) {
    return searchPool(ALL_ITEMS, search);
  },
  async searchBaseProducts(search) {
    return searchPool(ALL_ITEMS.filter((entry) => entry.hasRecipe), search);
  },
  async getComposition(everestItemId) {
    const source = findItem(everestItemId);
    if (!source) return null;
    const recipeData = RECIPES[source.everestItemId];
    if (!source.hasRecipe || !recipeData) {
      return {
        everestItemId: source.everestItemId,
        code: source.code,
        name: source.description,
        unit: source.unit,
        hasRecipe: false,
        yieldQuantity: 1,
        yieldUnit: source.unit || 'UN',
        items: [],
      };
    }
    return {
      everestItemId: source.everestItemId,
      code: source.code,
      name: source.description,
      unit: source.unit,
      hasRecipe: true,
      yieldQuantity: recipeData.yieldQuantity,
      yieldUnit: recipeData.yieldUnit,
      items: recipeData.items.map(compositionLine),
    };
  },
  async getItemsByIds(ids) {
    return ids.map((id) => {
      const source = findItem(id);
      return source ? publicItem(source) : null;
    });
  },
};

module.exports = sampleCatalog;
