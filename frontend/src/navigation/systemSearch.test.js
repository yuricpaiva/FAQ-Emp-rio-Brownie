import { describe, expect, it } from "vitest";
import { buildNavigation } from "./model";
import { buildSearchCatalog, filterSearchCatalog, normalizeSearch } from "./systemSearch";

const role = (current) => (roles) => roles.includes(current);

const allAccess = {
  powerBi: true,
  forms: true,
  purchases: true,
  sac: true,
  tableReservations: true,
  pool: true,
};

describe("normalizeSearch", () => {
  it("ignora acento e caixa", () => {
    expect(normalizeSearch("Relatório")).toBe("relatorio");
  });
});

describe("buildSearchCatalog", () => {
  it("inclui módulos visíveis e funcionalidades internas do admin", () => {
    const navigation = buildNavigation({
      hasRole: role("admin"),
      categories: [{ id: "1", name: "TI", slug: "ti", iconKey: "laptop" }],
      access: allAccess,
    });
    const catalog = buildSearchCatalog({ navigation, hasRole: role("admin"), access: allAccess });
    const labels = catalog.map((item) => item.label);
    expect(labels).toContain("Pedidos de compra");
    expect(labels).toContain("Novo pedido de compra");
    expect(labels).toContain("TI");
    expect(labels).toContain("Power BI");
  });

  it("esconde funcionalidades sem acesso", () => {
    const navigation = buildNavigation({
      hasRole: role("store"),
      categories: [],
      access: { ...allAccess, purchases: false, powerBi: false, forms: false },
    });
    const catalog = buildSearchCatalog({
      navigation,
      hasRole: role("store"),
      access: { ...allAccess, purchases: false, powerBi: false, forms: false },
    });
    const labels = catalog.map((item) => item.label);
    expect(labels).toContain("Contagem de estoque");
    expect(labels).not.toContain("Pedidos de compra");
    expect(labels).not.toContain("Novo pedido de compra");
    expect(labels).not.toContain("Power BI");
  });
});

describe("filterSearchCatalog", () => {
  const catalog = [
    { id: "purchases", kind: "module", label: "Pedidos de compra", hint: "Operações", to: "/compras/pedidos", keywords: "compras pedido" },
    { id: "new-purchase", kind: "feature", label: "Novo pedido de compra", hint: "Compras", to: "/compras/pedidos/novo", keywords: "criar pedido" },
    { id: "power-bi", kind: "module", label: "Power BI", hint: "Gestão", to: "/power-bi", keywords: "bi dashboard" },
  ];

  it("encontra módulo por apelido sem acento", () => {
    expect(filterSearchCatalog(catalog, "compras").map((item) => item.id)).toEqual(["purchases", "new-purchase"]);
  });

  it("devolve o catálogo inteiro quando a busca está vazia", () => {
    expect(filterSearchCatalog(catalog, "  ")).toHaveLength(3);
  });

  it("não trata TI como pedaço de Marketing ou artigos", () => {
    const items = [
      { id: "ti", kind: "knowledge", label: "TI", hint: "Conhecimento", to: "/categoria/ti", keywords: "" },
      { id: "marketing", kind: "knowledge", label: "Marketing", hint: "Conhecimento", to: "/categoria/marketing", keywords: "" },
      { id: "content", kind: "module", label: "Painel de conteúdo", hint: "Gestão", to: "/admin/dashboard", keywords: "artigos painel conteudo" },
    ];
    expect(filterSearchCatalog(items, "TI").map((item) => item.id)).toEqual(["ti"]);
  });
});
