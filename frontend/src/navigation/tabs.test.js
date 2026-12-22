import { describe, expect, it } from "vitest";
import { articleSlugFromPath, isWidePagePath, moveTabToIndex, reorderTabs, tabFromPath, tabInsertIndex } from "./tabs";

describe("tabFromPath", () => {
  it("agrupa as telas de compras na mesma aba", () => {
    expect(tabFromPath("/compras/pedidos").id).toBe("compras");
    expect(tabFromPath("/compras/pedidos/novo").id).toBe("compras");
    expect(tabFromPath("/compras/pedidos/12/conferencia").id).toBe("compras");
  });

  it("usa a categoria como aba e deixa o artigo para resolução posterior", () => {
    expect(tabFromPath("/categoria/ti", [{ slug: "ti", name: "TI" }])).toMatchObject({
      id: "knowledge:ti",
      title: "TI",
    });
    expect(tabFromPath("/artigo/como-solicitar-suporte")).toBeNull();
    expect(articleSlugFromPath("/artigo/como-solicitar-suporte")).toBe("como-solicitar-suporte");
  });

  it("separa início, BI e PCP", () => {
    expect(tabFromPath("/").id).toBe("inicio");
    expect(tabFromPath("/power-bi").id).toBe("power-bi");
    expect(tabFromPath("/pcp-eb/oficina/3").id).toBe("pcp");
  });
});

describe("isWidePagePath", () => {
  it("usa a largura ampla nas telas de compras e do PCP", () => {
    expect(isWidePagePath("/compras/pedidos")).toBe(true);
    expect(isWidePagePath("/compras/pedidos/novo")).toBe(true);
    expect(isWidePagePath("/compras/pedidos/12/conferencia")).toBe(true);
    expect(isWidePagePath("/pcp-eb/oficina/3")).toBe(true);
    expect(isWidePagePath("/")).toBe(false);
  });
});

describe("reorderTabs", () => {
  const tabs = [{ id: "inicio" }, { id: "compras" }, { id: "power-bi" }, { id: "ti" }];

  it("leva a aba para a direita, depois da aba de destino", () => {
    expect(reorderTabs(tabs, "inicio", "power-bi").map((tab) => tab.id)).toEqual([
      "compras",
      "power-bi",
      "inicio",
      "ti",
    ]);
  });

  it("leva a aba para a esquerda, antes da aba de destino", () => {
    expect(reorderTabs(tabs, "ti", "compras").map((tab) => tab.id)).toEqual([
      "inicio",
      "ti",
      "compras",
      "power-bi",
    ]);
  });
});

describe("moveTabToIndex", () => {
  const tabs = [{ id: "inicio" }, { id: "compras" }, { id: "power-bi" }, { id: "ti" }];

  it("reposiciona a aba no índice pedido", () => {
    expect(moveTabToIndex(tabs, "ti", 0).map((tab) => tab.id)).toEqual([
      "ti",
      "inicio",
      "compras",
      "power-bi",
    ]);
    expect(moveTabToIndex(tabs, "inicio", 2).map((tab) => tab.id)).toEqual([
      "compras",
      "power-bi",
      "inicio",
      "ti",
    ]);
  });
});

describe("tabInsertIndex", () => {
  const rects = [
    { id: "inicio", left: 0, width: 80 },
    { id: "compras", left: 84, width: 140 },
    { id: "ti", left: 228, width: 70 },
  ];

  it("usa o meio da aba vizinha para decidir o encaixe", () => {
    expect(tabInsertIndex(rects, "ti", 20)).toBe(0);
    expect(tabInsertIndex(rects, "ti", 90)).toBe(1);
    expect(tabInsertIndex(rects, "ti", 200)).toBe(2);
  });
});
