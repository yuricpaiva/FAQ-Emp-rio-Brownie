import { describe, expect, it } from "vitest";
import { PROFILE_MENU, buildNavigation, nextOpenMenu, sectionForPath } from "./model";

const role = (current) => (roles) => roles.includes(current);

const allAccess = {
  powerBi: true,
  forms: true,
  purchases: true,
  sac: true,
  tableReservations: true,
  pool: true,
};

const noAccess = {
  powerBi: false,
  forms: false,
  purchases: false,
  sac: false,
  tableReservations: false,
  pool: false,
};

describe("sectionForPath", () => {
  it("não marca seção em início e no Browninho", () => {
    expect(sectionForPath("/")).toBeNull();
    expect(sectionForPath("/assistente")).toBeNull();
  });

  it("separa reservas de recursos da central de reservas", () => {
    expect(sectionForPath("/reservas")).toBe("agenda");
    expect(sectionForPath("/reservas/sala")).toBe("agenda");
    expect(sectionForPath("/reservas-mesas")).toBe("operations");
    expect(sectionForPath("/eventos")).toBe("agenda");
  });

  it("marca operações, conhecimento e gestão pelo caminho", () => {
    expect(sectionForPath("/pcp-eb/ordens")).toBe("operations");
    expect(sectionForPath("/categoria/bolos")).toBe("knowledge");
    expect(sectionForPath("/artigo/1")).toBe("knowledge");
    expect(sectionForPath("/admin/configuracoes")).toBe("management");
    expect(sectionForPath("/power-bi")).toBe("management");
    expect(sectionForPath("/ranking-bolao")).toBe("management");
  });
});

describe("nextOpenMenu", () => {
  it("abre, fecha o mesmo e troca para outro", () => {
    expect(nextOpenMenu(null, "agenda")).toBe("agenda");
    expect(nextOpenMenu("agenda", "agenda")).toBeNull();
    expect(nextOpenMenu("agenda", "profile")).toBe("profile");
  });
});

describe("buildNavigation", () => {
  it("mostra o conjunto completo para admin com todos os acessos", () => {
    const nav = buildNavigation({
      hasRole: role("admin"),
      categories: [{ id: "1", name: "Bolos", slug: "bolos", iconKey: "cake" }],
      access: allAccess,
    });
    expect(nav.primary.map((item) => item.label)).toEqual(["Início", "Browninho"]);
    expect(nav.groups.map((group) => group.label)).toEqual(["Agenda", "Conhecimento", "Operações", "Gestão"]);
    expect(nav.groups.find((group) => group.id === "operations").items.map((item) => item.label)).toEqual([
      "PCP EB",
      "Planejamento",
      "Contagem de estoque",
      "Preenchimentos",
      "Modelos de formulário",
      "Pedidos de compra",
      "Reclamações do SAC",
      "Central de Reservas",
    ]);
    expect(nav.groups.find((group) => group.id === "management").items.map((item) => item.label)).toEqual([
      "Power BI",
      "Ranking do Bolão",
      "Painel de conteúdo",
      "Configurações",
    ]);
    expect(nav.groups.find((group) => group.id === "knowledge").items).toEqual([
      { id: "1", label: "Bolos", to: "/categoria/bolos", icon: "cake" },
    ]);
  });

  it("mostra só o que a loja pode ver e esconde Gestão", () => {
    const nav = buildNavigation({
      hasRole: role("store"),
      categories: [],
      access: noAccess,
    });
    expect(nav.groups.map((group) => group.id)).toEqual(["agenda", "knowledge", "operations"]);
    expect(nav.groups.find((group) => group.id === "operations").items.map((item) => item.label)).toEqual([
      "Contagem de estoque",
      "Reclamações da loja",
    ]);
    expect(nav.groups.find((group) => group.id === "knowledge").items).toEqual([]);
  });

  it("esconde pedidos de compra sem o acesso, mesmo para creator", () => {
    const nav = buildNavigation({
      hasRole: role("creator"),
      categories: [],
      access: { ...noAccess },
    });
    const labels = nav.groups.find((group) => group.id === "operations").items.map((item) => item.label);
    expect(labels).not.toContain("Pedidos de compra");
    expect(nav.groups.find((group) => group.id === "management").items.map((item) => item.label)).toEqual([
      "Painel de conteúdo",
    ]);
  });
});

describe("PROFILE_MENU", () => {
  it("usa Editar perfil e Sair", () => {
    expect(PROFILE_MENU.map((item) => item.label)).toEqual(["Editar perfil", "Sair"]);
  });
});
