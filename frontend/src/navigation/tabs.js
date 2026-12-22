const MODULE_TABS = [
  { id: "inicio", title: "Início", home: "/", match: (path) => path === "/" },
  { id: "assistente", title: "Browninho", home: "/assistente", match: (path) => path === "/assistente" || path.startsWith("/assistente/") },
  { id: "eventos", title: "Eventos da empresa", home: "/eventos", match: (path) => path === "/eventos" || path.startsWith("/eventos/") },
  { id: "reservas", title: "Reservas de recursos", home: "/reservas", match: (path) => path === "/reservas" || path.startsWith("/reservas/") },
  { id: "pcp", title: "PCP EB", home: "/pcp-eb", match: (path) => path === "/pcp-eb" || path.startsWith("/pcp-eb/") },
  { id: "planejamento", title: "Planejamento", home: "/planejamento-producao", match: (path) => path === "/planejamento-producao" || path.startsWith("/planejamento-producao/") },
  { id: "estoque", title: "Contagem de estoque", home: "/contagem-estoque", match: (path) => path === "/contagem-estoque" || path.startsWith("/contagem-estoque/") },
  { id: "preenchimentos", title: "Preenchimentos", home: "/forms/preenchimentos", match: (path) => path === "/forms/preenchimentos" || path.startsWith("/forms/preenchimentos/") },
  { id: "modelos", title: "Modelos de formulário", home: "/forms/modelos", match: (path) => path === "/forms/modelos" || path.startsWith("/forms/modelos/") },
  { id: "compras", title: "Pedidos de compra", home: "/compras/pedidos", match: (path) => path === "/compras" || path.startsWith("/compras/") },
  { id: "sac", title: "Reclamações do SAC", home: "/sac/reclamacoes", match: (path) => path === "/sac/reclamacoes" || path.startsWith("/sac/reclamacoes/") },
  { id: "sac-loja", title: "Reclamações da loja", home: "/sac/minha-loja", match: (path) => path === "/sac/minha-loja" || path.startsWith("/sac/minha-loja/") },
  { id: "reservas-mesas", title: "Central de Reservas", home: "/reservas-mesas", match: (path) => path === "/reservas-mesas" || path.startsWith("/reservas-mesas/") },
  { id: "power-bi", title: "Power BI", home: "/power-bi", match: (path) => path === "/power-bi" },
  { id: "bolao", title: "Ranking do Bolão", home: "/ranking-bolao", match: (path) => path === "/ranking-bolao" },
  { id: "admin-bolao", title: "Bolão", home: "/admin/bolao", match: (path) => path === "/admin/bolao" },
  { id: "conteudo", title: "Painel de conteúdo", home: "/admin/dashboard", match: (path) => path === "/admin/dashboard" || path.startsWith("/admin/artigos") },
  { id: "configuracoes", title: "Configurações", home: "/admin/configuracoes", match: (path) => path === "/admin/configuracoes" || path.startsWith("/admin/configuracoes/") },
];

export const HOME_TAB = { id: "inicio", title: "Início", home: "/", path: "/" };

export function splitPath(to) {
  const raw = String(to || "/");
  const hashIndex = raw.indexOf("#");
  const withoutHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const searchIndex = withoutHash.indexOf("?");
  const pathname = (searchIndex >= 0 ? withoutHash.slice(0, searchIndex) : withoutHash) || "/";
  const search = searchIndex >= 0 ? withoutHash.slice(searchIndex) : "";
  return { pathname, search, href: `${pathname}${search}` };
}

export function articleSlugFromPath(pathname) {
  const match = String(pathname || "").match(/^\/artigo\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
}

export function categorySlugFromPath(pathname) {
  const match = String(pathname || "").match(/^\/categoria\/([^/]+)\/?$/);
  return match ? decodeURIComponent(match[1]) : "";
}

export function knowledgeTab(slug, title) {
  return {
    id: `knowledge:${slug}`,
    title: title || slug,
    home: `/categoria/${slug}`,
  };
}

export function tabFromPath(pathname, categories = []) {
  const path = pathname || "/";
  const categorySlug = categorySlugFromPath(path);
  if (categorySlug) {
    const category = categories.find((item) => item.slug === categorySlug);
    return { ...knowledgeTab(categorySlug, category?.name), path };
  }
  if (articleSlugFromPath(path)) return null;
  const moduleTab = MODULE_TABS.find((item) => item.match(path));
  if (!moduleTab) return { id: `path:${path}`, title: "Página", home: path, path };
  return { id: moduleTab.id, title: moduleTab.title, home: moduleTab.home, path };
}

export function reorderTabs(tabs, fromId, toId) {
  if (!fromId || !toId || fromId === toId) return tabs;
  const from = tabs.findIndex((tab) => tab.id === fromId);
  const to = tabs.findIndex((tab) => tab.id === toId);
  if (from < 0 || to < 0) return tabs;
  const next = tabs.filter((tab) => tab.id !== fromId);
  const insertAt = next.findIndex((tab) => tab.id === toId);
  next.splice(from < to ? insertAt + 1 : insertAt, 0, tabs[from]);
  return next;
}

export function moveTabToIndex(tabs, tabId, toIndex) {
  const from = tabs.findIndex((tab) => tab.id === tabId);
  if (from < 0 || !Number.isInteger(toIndex)) return tabs;
  const clamped = Math.max(0, Math.min(toIndex, tabs.length - 1));
  if (from === clamped) return tabs;
  const next = [...tabs];
  const [tab] = next.splice(from, 1);
  next.splice(clamped, 0, tab);
  return next;
}

export function tabInsertIndex(tabRects, tabId, clientX) {
  const others = tabRects.filter((tab) => tab.id !== tabId);
  const index = others.findIndex((tab) => clientX < tab.left + tab.width / 2);
  return index < 0 ? others.length : index;
}

export function isFullPagePath(pathname) {
  return ["/assistente", "/power-bi", "/ranking-bolao"].includes(pathname);
}

export function isWidePagePath(pathname) {
  const path = String(pathname || "");
  return path.startsWith("/pcp-eb") || path === "/compras" || path.startsWith("/compras/");
}
