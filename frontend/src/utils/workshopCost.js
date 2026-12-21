function normalizeDecimalText(value) {
  return String(value ?? "").trim().replace(",", ".");
}

export function toFiniteNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const normalized = normalizeDecimalText(value).replace(/\.$/, "");
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

export function parsePositiveDecimal(value) {
  const normalized = normalizeDecimalText(value);
  if (!/^\d+(?:\.\d{0,4})?$/.test(normalized)) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number <= 0) return null;
  return number;
}

function parseUnitCost(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = toFiniteNumber(value);
  if (number === null || number <= 0) return null;
  return number;
}

export function parseTargetPriceCents(value) {
  if (value === null || value === undefined || String(value).trim() === "") return { cents: null };
  const normalized = normalizeDecimalText(value);
  if (!/^\d+(?:\.\d{1,4})?$/.test(normalized)) return { error: true };
  const number = Number(normalized);
  if (!Number.isFinite(number) || number <= 0) return { error: true };
  const cents = Math.round((number + Number.EPSILON) * 100);
  if (!Number.isInteger(cents) || cents <= 0) return { error: true };
  return { cents };
}

function lineCost(quantity, unitCost, utilizationPercent) {
  const quantityNumber = toFiniteNumber(quantity);
  if (quantityNumber === null || quantityNumber <= 0) return { invalid: true, missing: false, cost: null };
  const costNumber = parseUnitCost(unitCost);
  const utilization = utilizationPercent === null || utilizationPercent === undefined || utilizationPercent === ""
    ? 100
    : toFiniteNumber(utilizationPercent);
  if (costNumber === null) return { invalid: false, missing: true, cost: null };
  if (utilization === null || utilization <= 0) return { invalid: true, missing: false, cost: null };
  return { invalid: false, missing: false, cost: (quantityNumber * costNumber) / (utilization / 100) };
}

export function calculateWorkshop({ yieldQuantity, targetPrice = null, items = [] }) {
  const yieldNumber = toFiniteNumber(yieldQuantity);
  const lines = items.map((item) => {
    const computed = lineCost(item.quantity, item.unitCost, item.utilizationPercent ?? 100);
    return { ...item, invalidQuantity: computed.invalid, missingCost: computed.missing, lineCost: computed.cost };
  });
  const recipeCost = lines.reduce((sum, line) => sum + (line.lineCost || 0), 0);
  const unitCost = Number.isFinite(yieldNumber) && yieldNumber > 0 ? recipeCost / yieldNumber : null;
  const costed = lines.map((line) => ({
    ...line,
    share: line.lineCost && recipeCost > 0 ? line.lineCost / recipeCost : 0,
  }));
  const subtotal = (componentType) => costed
    .filter((line) => line.componentType === componentType && line.lineCost)
    .reduce((sum, line) => sum + line.lineCost, 0);
  const missingItems = costed.filter((line) => line.missingCost);
  const priceNumber = targetPrice === null || targetPrice === undefined || targetPrice === "" ? null : toFiniteNumber(targetPrice);
  const margin = priceNumber && priceNumber > 0 && unitCost !== null
    ? { reais: priceNumber - unitCost, percent: (priceNumber - unitCost) / priceNumber, costOverPrice: unitCost / priceNumber }
    : null;
  return {
    lines: costed,
    recipeCost,
    unitCost,
    partial: missingItems.length > 0,
    missingCount: missingItems.length,
    missingItems,
    inputSubtotal: subtotal("INSUMO"),
    complementSubtotal: subtotal("COMPLEMENTO"),
    margin,
    yieldQuantity: yieldNumber,
  };
}

export function suggestComponentType(item = {}) {
  if (item.packaging || Number(item.everestComponentType) === 280) return "COMPLEMENTO";
  return "INSUMO";
}

export function validateWorkshopDraft(draft) {
  const errors = {};
  const name = String(draft?.name || "").trim();
  if (!name || name.length > 120) errors.name = "Informe um nome de 1 a 120 caracteres.";
  if (!String(draft?.yieldUnit || "").trim()) errors.yieldUnit = "Informe a unidade do rendimento.";
  if (!parsePositiveDecimal(draft?.yieldQuantity)) errors.yieldQuantity = "Informe um rendimento maior que zero.";
  if (String(draft?.targetPrice || "").trim() && parseTargetPriceCents(draft.targetPrice).error) {
    errors.targetPrice = "Informe um preço maior que zero ou deixe em branco.";
  }
  (draft?.items || []).forEach((item, index) => {
    if (!parsePositiveDecimal(item.quantity)) errors[`quantity-${index}`] = "Informe uma quantidade maior que zero.";
  });
  return errors;
}

export function partialCostLabel(count) {
  if (!count) return "";
  return count === 1 ? "Custo parcial: 1 item sem custo" : `Custo parcial: ${count} itens sem custo`;
}

export function formatQuantity(value) {
  const number = toFiniteNumber(value);
  if (number === null) return "";
  return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 }).format(number);
}

export function formatMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "Sem custo";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number);
}

export function formatUnitCost(value) {
  if (value === null || value === undefined || value === "") return "Sem custo";
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return "Sem custo";
  const small = number < 0.01;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: small ? 4 : 2,
    maximumFractionDigits: small ? 4 : 2,
  }).format(number);
}

export function formatPercent(ratio) {
  const number = Number(ratio);
  if (!Number.isFinite(number)) return "0,0%";
  return new Intl.NumberFormat("pt-BR", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(number);
}

export function formatCostDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date).replace(",", "");
}

export function toDecimalInput(value) {
  if (value === null || value === undefined || value === "") return "";
  return String(value).replace(".", ",");
}

export function lineFromCatalog(item, quantity = "", componentType) {
  return {
    key: `${item.everestItemId}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    everestItemId: String(item.everestItemId),
    everestCode: item.code || item.everestCode || String(item.everestItemId),
    description: item.description || item.name || "",
    unit: item.unit || "UN",
    componentType: componentType || suggestComponentType(item),
    everestComponentType: item.everestComponentType ?? (item.packaging ? 280 : 281),
    quantity: toDecimalInput(quantity),
    utilizationPercent: item.utilizationPercent ?? 100,
    unitCost: item.unitCost ?? null,
    costSource: item.costSource || null,
    active: item.active !== false,
    packaging: Boolean(item.packaging),
    hasRecipe: Boolean(item.hasRecipe),
  };
}

export function blankWorkshopDraft(seed = {}) {
  return {
    id: null,
    name: seed.name || "",
    baseEverestItemId: seed.baseEverestItemId || "",
    baseEverestCode: seed.baseEverestCode || "",
    baseName: seed.baseName || "",
    yieldQuantity: seed.yieldQuantity || "1",
    yieldUnit: seed.yieldUnit || "UN",
    targetPrice: seed.targetPrice || "",
    updatedAt: null,
    costsUpdatedAt: seed.costsUpdatedAt || null,
    items: seed.items || [],
  };
}

export function draftFromProduct(product) {
  return {
    id: product.id,
    name: product.name,
    baseEverestItemId: product.baseEverestItemId || "",
    baseEverestCode: product.baseEverestCode || "",
    baseName: product.baseName || "",
    yieldQuantity: toDecimalInput(product.yieldQuantity),
    yieldUnit: product.yieldUnit || "UN",
    targetPrice: product.targetPriceCents ? toDecimalInput(product.targetPriceCents / 100) : "",
    updatedAt: product.updatedAt,
    costsUpdatedAt: product.costsUpdatedAt,
    items: (product.items || []).map((item) => lineFromCatalog(item, item.quantity, item.componentType)),
  };
}

export function addQuantities(left, right) {
  const sum = (toFiniteNumber(left) || 0) + (toFiniteNumber(right) || 0);
  const rounded = Math.round(sum * 10000) / 10000;
  return String(rounded);
}
