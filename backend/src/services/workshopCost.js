const { hasAtMostFourDecimalPlaces, normalizeDecimalText } = require('../utils/decimal');

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const normalized = normalizeDecimalText(value).replace(/\.$/, '');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function parsePositiveDecimal(value) {
  const normalized = normalizeDecimalText(value);
  if (!hasAtMostFourDecimalPlaces(normalized)) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number <= 0) return null;
  return number;
}

function parseUtilization(value) {
  if (value === null || value === undefined || value === '') return 100;
  const normalized = normalizeDecimalText(value);
  if (!/^\d+(?:\.\d{1,4})?$/.test(normalized)) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number <= 0 || number > 100) return null;
  return number;
}

function parseUnitCost(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = toFiniteNumber(value);
  if (number === null || number <= 0) return null;
  return number;
}

function parseTargetPriceCents(value) {
  if (value === null || value === undefined || String(value).trim() === '') return { cents: null };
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
  if (quantityNumber === null || quantityNumber <= 0) {
    return { invalid: true, missing: false, cost: null };
  }
  const costNumber = parseUnitCost(unitCost);
  const utilization = utilizationPercent === null || utilizationPercent === undefined || utilizationPercent === ''
    ? 100
    : toFiniteNumber(utilizationPercent);
  if (costNumber === null) return { invalid: false, missing: true, cost: null };
  if (utilization === null || utilization <= 0) return { invalid: true, missing: false, cost: null };
  return { invalid: false, missing: false, cost: (quantityNumber * costNumber) / (utilization / 100) };
}

function calculateWorkshop({ yieldQuantity, targetPrice = null, items = [] }) {
  const yieldNumber = toFiniteNumber(yieldQuantity);
  const lines = items.map((item) => {
    const computed = lineCost(item.quantity, item.unitCost, item.utilizationPercent ?? 100);
    return {
      ...item,
      invalidQuantity: computed.invalid,
      missingCost: computed.missing,
      lineCost: computed.cost,
    };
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
  const priceNumber = targetPrice === null || targetPrice === undefined || targetPrice === ''
    ? null
    : toFiniteNumber(targetPrice);
  const margin = priceNumber && priceNumber > 0 && unitCost !== null
    ? {
      reais: priceNumber - unitCost,
      percent: (priceNumber - unitCost) / priceNumber,
      costOverPrice: unitCost / priceNumber,
    }
    : null;

  return {
    lines: costed,
    recipeCost,
    unitCost,
    partial: missingItems.length > 0,
    missingCount: missingItems.length,
    missingItems,
    inputSubtotal: subtotal('INSUMO'),
    complementSubtotal: subtotal('COMPLEMENTO'),
    margin,
    yieldQuantity: yieldNumber,
  };
}

function suggestComponentType(item = {}) {
  const componentType = Number(item.everestComponentType);
  if (item.packaging || componentType === 280) return 'COMPLEMENTO';
  return 'INSUMO';
}

module.exports = {
  calculateWorkshop,
  lineCost,
  parsePositiveDecimal,
  parseTargetPriceCents,
  parseUnitCost,
  parseUtilization,
  suggestComponentType,
  toFiniteNumber,
};
