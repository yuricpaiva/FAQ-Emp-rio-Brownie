const sampleCatalog = require('./workshopSampleCatalog');
const { cachedGet, everestConfig } = require('./everestWorkshopApi');

const UNAVAILABLE_MESSAGE = 'Não foi possível consultar os itens e custos do Everest agora.';
const COMPONENT_PACKAGING = 280;
const COMPONENT_INPUT = 281;
const COMPONENT_PRODUCT = 708;

class WorkshopCatalogError extends Error {
  constructor(message, statusCode = 503) {
    super(message);
    this.statusCode = statusCode;
  }
}

let override = null;

function setCatalog(catalog) {
  override = catalog;
}

function resetCatalog() {
  override = null;
}

function unavailableCatalog() {
  return {
    source: 'unavailable',
    sample: false,
    available: false,
    async searchItems() { throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE); },
    async searchBaseProducts() { throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE); },
    async getComposition() { throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE); },
    async getItemsByIds() { throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE); },
  };
}

function selectCatalog() {
  if (override) return override;
  const requested = String(process.env.WORKSHOP_CATALOG_SOURCE || '').trim().toLowerCase();
  if (requested === 'sample') return sampleCatalog;
  if (requested === 'everest' || (!requested && everestConfig().configured)) return everestCatalog;
  return unavailableCatalog();
}

function getStatus() {
  const catalog = selectCatalog();
  return {
    source: catalog.source,
    sample: Boolean(catalog.sample),
    available: catalog.available !== false,
  };
}

/**
 * Custo unitário na unidade padrão do item (sg_unidademedida):
 * - PRODUCAO: custo_unitario da primeira linha da árvore da ficha, ou
 *   vl_custo_producao / qt_producao quando o unitário não vier preenchido.
 * - MEDIO: custo_medio ou vl_custo_medio, quando não há custo de produção.
 * - null: os dois ausentes, nulos ou iguais a zero. A linha fica sem custo.
 */
function chooseUnitCost(row) {
  const production = positiveNumber(row?.custo_unitario);
  const productionTotal = positiveNumber(row?.vl_custo_producao);
  const productionYield = positiveNumber(row?.qt_producao);
  if (production !== null) return { unitCost: production, costSource: 'PRODUCAO' };
  if (productionTotal !== null && productionYield !== null) {
    return { unitCost: productionTotal / productionYield, costSource: 'PRODUCAO' };
  }
  const average = positiveNumber(row?.custo_medio ?? row?.vl_custo_medio);
  if (average !== null) return { unitCost: average, costSource: 'MEDIO' };
  return { unitCost: null, costSource: null };
}

function positiveNumber(value) {
  const number = readNumber(value);
  if (number === null || number <= 0) return null;
  return number;
}

function readNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const text = String(value).trim();
  let normalized = text;
  if (text.includes(',') && text.includes('.')) normalized = text.replace(/\./g, '').replace(',', '.');
  else if (text.includes(',')) normalized = text.replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function asList(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const list = payload.itens || payload.items || payload.data || payload.linhas || payload.resultado || payload.records;
  return Array.isArray(list) ? list : [];
}

function isInactive(row) {
  return Number(row?.at_situacao) === 71;
}

function isPackaging(row) {
  if (Number(row?.at_tipo_componente) === COMPONENT_PACKAGING) return true;
  const group = `${row?.ds_grupo || ''} ${row?.ds_grandegrupo || ''}`.toLowerCase();
  return group.includes('embalag');
}

function mapSearchRow(row) {
  const cost = chooseUnitCost(row);
  return {
    everestItemId: String(row.id_item ?? row.id ?? ''),
    code: String(row.cd_item ?? row.codigo ?? row.id_item ?? ''),
    description: String(row.ds_item ?? row.descricao ?? ''),
    unit: String(row.sg_unidademedida || row.ds_embalagempadrao || 'UN'),
    unitCost: cost.unitCost,
    costSource: cost.costSource,
    packaging: isPackaging(row),
    hasRecipe: Boolean(row.tem_composicao || row.tem_ficha),
    active: !isInactive(row),
    everestComponentType: row.at_tipo_componente === undefined || row.at_tipo_componente === null
      ? null
      : Number(row.at_tipo_componente),
  };
}

function mapComponent(row) {
  const componentType = Number(row.at_tipo_componente);
  if (componentType === COMPONENT_PRODUCT) return null;
  const cost = chooseUnitCost(row);
  return {
    everestItemId: String(row.id_item ?? ''),
    code: String(row.cd_item ?? row.id_item ?? ''),
    description: String(row.ds_item ?? ''),
    unit: String(row.sg_unidademedida || 'UN'),
    quantity: readNumber(row.qt_aplicada) ?? 0,
    utilizationPercent: readNumber(row.pr_aproveitamento) || 100,
    unitCost: cost.unitCost,
    costSource: cost.costSource,
    packaging: componentType === COMPONENT_PACKAGING || isPackaging(row),
    hasRecipe: Boolean(row.tem_composicao),
    active: !isInactive(row),
    everestComponentType: Number.isFinite(componentType) ? componentType : (isPackaging(row) ? COMPONENT_PACKAGING : COMPONENT_INPUT),
  };
}

const everestCatalog = {
  source: 'everest',
  sample: false,
  available: true,
  async searchItems(search) {
    return searchEverest(search, false);
  },
  async searchBaseProducts(search) {
    return searchEverest(search, true);
  },
  async getComposition(everestItemId) {
    const id = encodeURIComponent(String(everestItemId));
    const company = everestConfig().company;
    const query = company ? `?cd_empresa=${encodeURIComponent(company)}` : '';
    const payload = await cachedGet(`adm/fichatecnica/item/${id}${query}`);
    const rows = asList(payload);
    if (!rows.length) return null;
    const header = rows[0] || {};
    const items = rows.slice(1).map(mapComponent).filter((line) => line && line.everestItemId && line.quantity > 0);
    return {
      everestItemId: String(header.id_item ?? everestItemId),
      code: String(header.cd_item ?? ''),
      name: String(header.ds_item ?? ''),
      unit: String(header.sg_unidademedida || 'UN'),
      hasRecipe: items.length > 0,
      yieldQuantity: readNumber(header.qt_producao) || 1,
      yieldUnit: String(header.sg_unidademedida || 'UN'),
      items,
    };
  },
  async getItemsByIds(ids) {
    const results = [];
    for (const id of ids) {
      results.push(await readEverestItem(id));
    }
    return results;
  },
};

async function searchEverest(search, onlyRecipes) {
  const term = String(search || '').trim();
  if (term.length < 2) return { items: [], hasMore: false };
  const entity = encodeURIComponent(everestConfig().entity);
  const payload = await cachedGet(`componente/item/busca/${entity}?x-Pagina=1&tx_busca=${encodeURIComponent(term)}`);
  const rows = asList(payload).filter((row) => !isInactive(row));
  const limited = rows.slice(0, 12);
  const items = [];
  for (const row of limited) {
    const mapped = mapSearchRow(row);
    if (!mapped.everestItemId) continue;
    const detailed = await readEverestItem(mapped.everestItemId);
    const merged = detailed ? { ...mapped, ...detailed, description: detailed.description || mapped.description } : mapped;
    if (onlyRecipes && !merged.hasRecipe) continue;
    items.push(merged);
  }
  return { items: items.slice(0, 30), hasMore: rows.length > limited.length };
}

async function readEverestItem(everestItemId) {
  const id = encodeURIComponent(String(everestItemId));
  const company = everestConfig().company;
  const query = company ? `?cd_empresa=${encodeURIComponent(company)}` : '';
  try {
    const tree = await cachedGet(`adm/fichatecnica/item/${id}${query}`);
    const rows = asList(tree);
    if (rows.length) {
      const header = rows[0];
      const components = rows.slice(1).map(mapComponent).filter(Boolean);
      const cost = chooseUnitCost(header);
      let unitCost = cost.unitCost;
      let costSource = cost.costSource;
      if (unitCost === null) {
        const average = await readAverageCost(id);
        unitCost = average.unitCost;
        costSource = average.costSource;
      }
      return {
        everestItemId: String(header.id_item ?? everestItemId),
        code: String(header.cd_item ?? everestItemId),
        description: String(header.ds_item ?? ''),
        unit: String(header.sg_unidademedida || 'UN'),
        unitCost,
        costSource,
        packaging: isPackaging(header),
        hasRecipe: components.length > 0,
        active: !isInactive(header),
        everestComponentType: header.at_tipo_componente === undefined ? null : Number(header.at_tipo_componente),
        yieldQuantity: readNumber(header.qt_producao),
        yieldUnit: String(header.sg_unidademedida || 'UN'),
      };
    }
  } catch (error) {
    if (error.statusCode === 503) throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE);
  }
  try {
    const detail = await cachedGet(`adm/item/${id}`);
    const row = Array.isArray(detail) ? detail[0] : (detail?.item || detail);
    if (!row || typeof row !== 'object') return null;
    const average = await readAverageCost(id);
    return {
      ...mapSearchRow(row),
      everestItemId: String(row.id_item ?? everestItemId),
      unitCost: average.unitCost,
      costSource: average.costSource,
      hasRecipe: false,
    };
  } catch (error) {
    if (error.statusCode === 503) throw new WorkshopCatalogError(UNAVAILABLE_MESSAGE);
    return null;
  }
}

async function readAverageCost(id) {
  try {
    const payload = await cachedGet(`adm/fichatecnica/insumo/${id}`);
    const row = Array.isArray(payload) ? payload[0] : (asList(payload)[0] || payload);
    return chooseUnitCost(row || {});
  } catch (_error) {
    return { unitCost: null, costSource: null };
  }
}

async function searchItems(search) {
  return selectCatalog().searchItems(search);
}

async function searchBaseProducts(search) {
  return selectCatalog().searchBaseProducts(search);
}

async function getComposition(everestItemId) {
  return selectCatalog().getComposition(everestItemId);
}

async function getItemsByIds(ids) {
  return selectCatalog().getItemsByIds(ids);
}

module.exports = {
  COMPONENT_INPUT,
  COMPONENT_PACKAGING,
  COMPONENT_PRODUCT,
  WorkshopCatalogError,
  chooseUnitCost,
  getComposition,
  getItemsByIds,
  getStatus,
  mapComponent,
  mapSearchRow,
  readNumber,
  resetCatalog,
  searchBaseProducts,
  searchItems,
  setCatalog,
};
