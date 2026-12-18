const OPERATIONS_PREFIXES = [
  "/pcp-eb",
  "/planejamento-producao",
  "/contagem-estoque",
  "/forms",
  "/compras",
  "/sac",
  "/reservas-mesas",
];

const MANAGEMENT_PREFIXES = ["/power-bi", "/ranking-bolao", "/admin"];

function item(id, label, to, icon) {
  return { id, label, to, icon };
}

export function sectionForPath(pathname) {
  const path = pathname || "/";
  if (OPERATIONS_PREFIXES.some((prefix) => path.startsWith(prefix))) return "operations";
  if (path.startsWith("/eventos") || path === "/reservas" || path.startsWith("/reservas/")) return "agenda";
  if (path.startsWith("/categoria") || path.startsWith("/artigo")) return "knowledge";
  if (MANAGEMENT_PREFIXES.some((prefix) => path.startsWith(prefix))) return "management";
  return null;
}

export function nextOpenMenu(current, menuId) {
  return current === menuId ? null : menuId;
}

export function buildNavigation({ hasRole, categories = [], access }) {
  const primary = [
    item("home", "Início", "/", "home"),
    item("assistant", "Browninho", "/assistente", "browninho"),
  ];

  const operationItems = [];
  if (hasRole(["admin", "production_manager"])) {
    operationItems.push(item("pcp", "PCP EB", "/pcp-eb", "factory"));
    operationItems.push(item("planning", "Planejamento", "/planejamento-producao", "clipboard-check"));
  }
  if (hasRole(["store", "admin", "production_manager"])) {
    operationItems.push(item("stock", "Contagem de estoque", "/contagem-estoque", "package-check"));
  }
  if (access.forms) {
    operationItems.push(item("form-entries", "Preenchimentos", "/forms/preenchimentos", "file-text"));
    if (hasRole(["admin"])) operationItems.push(item("form-models", "Modelos de formulário", "/forms/modelos", "file-text"));
  }
  if (hasRole(["creator", "admin"]) && access.purchases) {
    operationItems.push(item("purchases", "Pedidos de compra", "/compras/pedidos", "shopping-cart"));
  }
  if (access.sac) operationItems.push(item("sac", "Reclamações do SAC", "/sac/reclamacoes", "message-square-warning"));
  if (hasRole(["store"])) operationItems.push(item("store-sac", "Reclamações da loja", "/sac/minha-loja", "message-square-warning"));
  if (access.tableReservations) operationItems.push(item("tables", "Central de Reservas", "/reservas-mesas", "calendar-check"));

  const managementItems = [];
  if (access.powerBi) managementItems.push(item("power-bi", "Power BI", "/power-bi", "bar-chart"));
  if (access.pool) managementItems.push(item("pool", "Ranking do Bolão", "/ranking-bolao", "trophy"));
  if (hasRole(["creator", "admin"])) managementItems.push(item("content", "Painel de conteúdo", "/admin/dashboard", "layout-dashboard"));
  if (hasRole(["admin"])) managementItems.push(item("settings", "Configurações", "/admin/configuracoes", "settings"));

  const groups = [
    {
      id: "agenda",
      label: "Agenda",
      icon: "calendar-range",
      items: [
        item("events", "Eventos da empresa", "/eventos", "calendar-days"),
        item("resources", "Reservas de recursos", "/reservas", "calendar-range"),
      ],
    },
    {
      id: "knowledge",
      label: "Conhecimento",
      icon: "book-open",
      items: categories.map((category) => item(category.id, category.name, `/categoria/${category.slug}`, category.iconKey)),
    },
    { id: "operations", label: "Operações", icon: "wrench", items: operationItems },
  ];
  if (managementItems.length) groups.push({ id: "management", label: "Gestão", icon: "settings", items: managementItems });

  return { primary, groups };
}

export const PROFILE_MENU = [
  { id: "profile", label: "Editar perfil" },
  { id: "logout", label: "Sair" },
];
