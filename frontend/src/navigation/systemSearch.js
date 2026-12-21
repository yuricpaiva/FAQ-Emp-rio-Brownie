export function normalizeSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function textMatchesQuery(text, query) {
  const haystack = normalizeSearch(text);
  const q = normalizeSearch(query).trim();
  if (!q) return false;
  const terms = q.split(/[^a-z0-9]+/).filter(Boolean);
  if (!terms.length) return false;
  const words = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  return terms.every((term) => {
    if (term.length <= 2) return words.some((word) => word === term || word.startsWith(term));
    return haystack.includes(term);
  });
}

const MODULE_KEYWORDS = {
  home: "inicio home principal",
  assistant: "browninho ia assistente chat",
  events: "eventos agenda calendario",
  resources: "reservas recursos sala",
  pcp: "pcp producao fabrica",
  planning: "planejamento producao",
  stock: "estoque contagem inventario",
  "form-entries": "formularios preenchimentos",
  "form-models": "formularios modelos",
  purchases: "compras pedido compra fornecedor",
  sac: "sac reclamacao atendimento",
  "store-sac": "sac loja reclamacao",
  tables: "reservas mesas central",
  "power-bi": "bi dashboard relatorio powerbi",
  pool: "bolao ranking",
  content: "artigos painel conteudo",
  settings: "configuracoes admin ajustes",
};

function entry(id, kind, label, hint, to, keywords = "") {
  return { id, kind, label, hint, to, keywords };
}

function featureItems(hasRole, access) {
  const items = [];
  if (hasRole(["admin", "production_manager"])) {
    items.push(entry("pcp-orders", "feature", "Ordens de produção", "PCP EB", "/pcp-eb/ordens", "pcp ordem producao"));
    items.push(entry("pcp-workshop", "feature", "Oficina PCP", "PCP EB", "/pcp-eb/oficina", "oficina criacao produto"));
    items.push(entry("pcp-workshop-new", "feature", "Nova criação da oficina", "PCP EB", "/pcp-eb/oficina/nova", "oficina nova"));
    items.push(entry("planning-new", "feature", "Novo planejamento", "Planejamento", "/planejamento-producao/nova", "planejamento novo"));
  }
  if (hasRole(["creator", "admin"]) && access.purchases) {
    items.push(entry("purchase-new", "feature", "Novo pedido de compra", "Compras", "/compras/pedidos/novo", "compras criar pedido"));
  }
  if (access.sac) {
    items.push(entry("sac-new", "feature", "Nova reclamação do SAC", "SAC", "/sac/reclamacoes/nova", "sac reclamacao nova"));
  }
  if (hasRole(["admin"]) && access.forms) {
    items.push(entry("form-model-new", "feature", "Novo modelo de formulário", "Formulários", "/forms/modelos/novo", "formulario modelo novo"));
  }
  if (hasRole(["creator", "admin"])) {
    items.push(entry("article-new", "feature", "Novo artigo", "Conteúdo", "/admin/artigos/novo", "artigo criar publicar"));
  }
  if (hasRole(["admin"])) {
    items.push(entry("admin-pool", "feature", "Administrar bolão", "Gestão", "/admin/bolao", "bolao admin"));
  }
  return items;
}

export function buildSearchCatalog({ navigation, hasRole, access }) {
  const items = [];
  for (const item of navigation.primary || []) {
    items.push(entry(item.id, "module", item.label, "Módulo", item.to, MODULE_KEYWORDS[item.id] || ""));
  }
  for (const group of navigation.groups || []) {
    for (const item of group.items || []) {
      const kind = group.id === "knowledge" ? "knowledge" : "module";
      items.push(entry(
        `${group.id}:${item.id}`,
        kind,
        item.label,
        group.label,
        item.to,
        `${MODULE_KEYWORDS[item.id] || ""} ${group.label}`,
      ));
    }
  }
  items.push(...featureItems(hasRole, access || {}));
  return items;
}

export function filterSearchCatalog(catalog, query) {
  const q = normalizeSearch(query).trim();
  if (!q) return catalog;
  return catalog
    .map((item) => {
      const label = normalizeSearch(item.label);
      const haystack = `${item.label} ${item.hint || ""} ${item.keywords || ""}`;
      if (!textMatchesQuery(haystack, q)) return null;
      const score = label.startsWith(q) ? 3 : label.includes(q) ? 2 : 1;
      return { item, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

export function groupSearchResults(items) {
  return [
    { id: "module", label: "Módulos", items: items.filter((item) => item.kind === "module") },
    { id: "feature", label: "Funcionalidades", items: items.filter((item) => item.kind === "feature") },
    { id: "knowledge", label: "Conhecimento", items: items.filter((item) => item.kind === "knowledge") },
    { id: "article", label: "Artigos", items: items.filter((item) => item.kind === "article") },
  ].filter((group) => group.items.length);
}
