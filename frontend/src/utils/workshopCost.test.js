import { describe, expect, it } from "vitest";
import {
  addQuantities,
  calculateWorkshop,
  formatMoney,
  formatPercent,
  formatQuantity,
  formatUnitCost,
  validateWorkshopDraft,
} from "./workshopCost";

function compact(value) {
  return String(value).replace(/\s/g, "");
}

describe("cálculo da oficina", () => {
  it("aceita vírgula e confere o exemplo da ficha", () => {
    const result = calculateWorkshop({
      yieldQuantity: "95,2",
      targetPrice: "20,00",
      items: [
        { quantity: "12,66", unitCost: 3.1489, utilizationPercent: 100, componentType: "INSUMO" },
        { quantity: "10,638", unitCost: 52.1019, utilizationPercent: 100, componentType: "INSUMO" },
        { quantity: "21,277", unitCost: 36.0837, utilizationPercent: 100, componentType: "INSUMO" },
        { quantity: "0,16", unitCost: 1.1525, utilizationPercent: 100, componentType: "INSUMO" },
      ],
    });
    expect(result.recipeCost).toBeCloseTo(1362.06, 2);
    expect(result.unitCost).toBeCloseTo(14.3074, 4);
    expect(result.margin.reais).toBeCloseTo(20 - result.unitCost, 4);
    expect(compact(formatMoney(result.recipeCost))).toBe("R$1.362,06");
    expect(compact(formatMoney(result.unitCost))).toBe("R$14,31");
    expect(formatQuantity(12.66)).toBe("12,66");
    expect(formatQuantity("95,20")).toBe("95,2");
    expect(compact(formatUnitCost(0.0019))).toBe("R$0,0019");
    expect(formatPercent(0.153)).toMatch(/15,3\s?%/);
  });

  it("trata aproveitamento, rendimento e item sem custo", () => {
    const result = calculateWorkshop({
      yieldQuantity: 2,
      items: [
        { quantity: 10, unitCost: 2, utilizationPercent: 80, componentType: "COMPLEMENTO" },
        { quantity: 1, unitCost: null, utilizationPercent: 100, componentType: "INSUMO", description: "Essência" },
      ],
    });
    expect(result.lines[0].lineCost).toBe(25);
    expect(result.unitCost).toBe(12.5);
    expect(result.partial).toBe(true);
    expect(result.complementSubtotal).toBe(25);
    expect(result.inputSubtotal).toBe(0);
  });
});

describe("validação do montador", () => {
  it("exige nome, rendimento, preço válido e quantidade maior que zero", () => {
    const errors = validateWorkshopDraft({
      name: " ",
      yieldQuantity: "0",
      yieldUnit: "",
      targetPrice: "0",
      items: [{ quantity: "-1" }, { quantity: "1,5" }],
    });
    expect(errors.name).toMatch(/nome/i);
    expect(errors.yieldQuantity).toBe("Informe um rendimento maior que zero.");
    expect(errors.yieldUnit).toBeTruthy();
    expect(errors.targetPrice).toBe("Informe um preço maior que zero ou deixe em branco.");
    expect(errors["quantity-0"]).toBe("Informe uma quantidade maior que zero.");
    expect(errors["quantity-1"]).toBeUndefined();
    expect(validateWorkshopDraft({ name: "Bolo", yieldQuantity: "1", yieldUnit: "UN", targetPrice: "", items: [] })).toEqual({});
  });

  it("soma quantidades decimais", () => {
    expect(addQuantities("1,5", "2.25")).toBe("3.75");
  });
});
