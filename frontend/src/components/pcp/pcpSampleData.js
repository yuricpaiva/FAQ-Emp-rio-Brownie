export const PCP_STORES = [
  { id: "loja-fabrica", name: "Fábrica EB" },
  { id: "loja-centro", name: "Loja Centro" },
  { id: "loja-shopping", name: "Loja Shopping" },
];

export const PCP_ORDER_STATUS = {
  rascunho: { id: "rascunho", label: "Rascunho" },
  em_producao: { id: "em_producao", label: "Em produção" },
  finalizada: { id: "finalizada", label: "Finalizada" },
  cancelada: { id: "cancelada", label: "Cancelada" },
};

/** Ordens ilustrativas — substituir pela API quando existir. */
export const PCP_SAMPLE_ORDERS = [
  {
    id: "PCP-2026-0058",
    product: "Brownie tradicional",
    storeId: "loja-fabrica",
    date: "2026-03-22",
    plannedQty: 150,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0057",
    product: "Cookie chocolate",
    storeId: "loja-shopping",
    date: "2026-03-22",
    plannedQty: 95,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0056",
    product: "Bolo de pote",
    storeId: "loja-centro",
    date: "2026-03-21",
    plannedQty: 65,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0055",
    product: "Mini brownie",
    storeId: "loja-fabrica",
    date: "2026-03-21",
    plannedQty: 210,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0054",
    product: "Brownie nozes",
    storeId: "loja-fabrica",
    date: "2026-03-20",
    plannedQty: 100,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0053",
    product: "Brownie brigadeiro",
    storeId: "loja-centro",
    date: "2026-03-20",
    plannedQty: 75,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0052",
    product: "Cookie chocolate",
    storeId: "loja-fabrica",
    date: "2026-03-19",
    plannedQty: 110,
    actualQty: 40,
    status: "em_producao",
    costCents: 48000,
    wasteCents: 7000,
    durationHours: 1.5,
  },
  {
    id: "PCP-2026-0051",
    product: "Bolo de pote",
    storeId: "loja-shopping",
    date: "2026-03-19",
    plannedQty: 55,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0050",
    product: "Brownie tradicional",
    storeId: "loja-fabrica",
    date: "2026-03-18",
    plannedQty: 125,
    actualQty: 60,
    status: "em_producao",
    costCents: 92000,
    wasteCents: 11000,
    durationHours: 2.8,
  },
  {
    id: "PCP-2026-0049",
    product: "Mini brownie",
    storeId: "loja-centro",
    date: "2026-03-18",
    plannedQty: 170,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0048",
    product: "Brownie tradicional",
    storeId: "loja-fabrica",
    date: "2026-03-17",
    plannedQty: 140,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0047",
    product: "Cookie chocolate",
    storeId: "loja-centro",
    date: "2026-03-17",
    plannedQty: 90,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0046",
    product: "Bolo de pote",
    storeId: "loja-shopping",
    date: "2026-03-16",
    plannedQty: 70,
    actualQty: 28,
    status: "em_producao",
    costCents: 52000,
    wasteCents: 8000,
    durationHours: 1.8,
  },
  {
    id: "PCP-2026-0045",
    product: "Mini brownie",
    storeId: "loja-fabrica",
    date: "2026-03-16",
    plannedQty: 180,
    actualQty: 120,
    status: "em_producao",
    costCents: 99000,
    wasteCents: 14000,
    durationHours: 3.4,
  },
  {
    id: "PCP-2026-0044",
    product: "Brownie nozes",
    storeId: "loja-fabrica",
    date: "2026-03-15",
    plannedQty: 110,
    actualQty: 108,
    status: "finalizada",
    costCents: 168000,
    wasteCents: 22000,
    durationHours: 5.6,
  },
  {
    id: "PCP-2026-0043",
    product: "Brownie brigadeiro",
    storeId: "loja-centro",
    date: "2026-03-15",
    plannedQty: 80,
    actualQty: 80,
    status: "finalizada",
    costCents: 124000,
    wasteCents: 9000,
    durationHours: 4.1,
  },
  {
    id: "PCP-2026-0042",
    product: "Brownie tradicional",
    storeId: "loja-fabrica",
    date: "2026-03-14",
    plannedQty: 120,
    actualQty: 118,
    status: "finalizada",
    costCents: 186000,
    wasteCents: 42000,
    durationHours: 6.5,
  },
  {
    id: "PCP-2026-0041",
    product: "Cookie chocolate",
    storeId: "loja-fabrica",
    date: "2026-03-14",
    plannedQty: 80,
    actualQty: 54,
    status: "em_producao",
    costCents: 98000,
    wasteCents: 12000,
    durationHours: 3.2,
  },
  {
    id: "PCP-2026-0040",
    product: "Bolo de pote",
    storeId: "loja-centro",
    date: "2026-03-14",
    plannedQty: 60,
    actualQty: 0,
    status: "rascunho",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0039",
    product: "Brownie nozes",
    storeId: "loja-fabrica",
    date: "2026-03-13",
    plannedQty: 100,
    actualQty: 97,
    status: "finalizada",
    costCents: 152000,
    wasteCents: 28000,
    durationHours: 5.1,
  },
  {
    id: "PCP-2026-0038",
    product: "Mini brownie",
    storeId: "loja-shopping",
    date: "2026-03-13",
    plannedQty: 200,
    actualQty: 0,
    status: "cancelada",
    costCents: 0,
    wasteCents: 0,
    durationHours: 0,
  },
  {
    id: "PCP-2026-0037",
    product: "Brownie brigadeiro",
    storeId: "loja-fabrica",
    date: "2026-03-12",
    plannedQty: 90,
    actualQty: 90,
    status: "finalizada",
    costCents: 141000,
    wasteCents: 9000,
    durationHours: 4.4,
  },
  {
    id: "PCP-2026-0036",
    product: "Cookie chocolate",
    storeId: "loja-centro",
    date: "2026-03-12",
    plannedQty: 70,
    actualQty: 68,
    status: "finalizada",
    costCents: 87000,
    wasteCents: 7000,
    durationHours: 3.8,
  },
  {
    id: "PCP-2026-0035",
    product: "Bolo de pote",
    storeId: "loja-shopping",
    date: "2026-03-11",
    plannedQty: 50,
    actualQty: 48,
    status: "finalizada",
    costCents: 72000,
    wasteCents: 5000,
    durationHours: 2.1,
  },
  {
    id: "PCP-2026-0034",
    product: "Brownie tradicional",
    storeId: "loja-fabrica",
    date: "2026-03-11",
    plannedQty: 130,
    actualQty: 130,
    status: "finalizada",
    costCents: 198000,
    wasteCents: 31000,
    durationHours: 6.2,
  },
  {
    id: "PCP-2026-0033",
    product: "Cookie chocolate",
    storeId: "loja-fabrica",
    date: "2026-03-10",
    plannedQty: 85,
    actualQty: 85,
    status: "finalizada",
    costCents: 94000,
    wasteCents: 6000,
    durationHours: 3.5,
  },
  {
    id: "PCP-2026-0032",
    product: "Mini brownie",
    storeId: "loja-centro",
    date: "2026-03-10",
    plannedQty: 160,
    actualQty: 155,
    status: "finalizada",
    costCents: 112000,
    wasteCents: 18000,
    durationHours: 4.0,
  },
];

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function parseIsoDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const PLAN_STATUS_LABEL = {
  finalizado: "Finalizado",
  em_andamento: "Em andamento",
  nao_iniciado: "Não iniciado",
};

function resolvePlanStatus(statuses) {
  const list = [...statuses];
  if (list.some((status) => status === "em_producao")) return "em_andamento";
  if (list.every((status) => status === "rascunho")) return "nao_iniciado";
  if (list.every((status) => status === "finalizada" || status === "cancelada")) return "finalizado";
  if (list.some((status) => status === "rascunho") && list.some((status) => status === "finalizada" || status === "cancelada")) {
    return "em_andamento";
  }
  return "nao_iniciado";
}

/** Planejamentos diários derivados das ordens — um card por dia. */
export const PCP_SAMPLE_PLANS = (() => {
  const byDate = new Map();

  for (const order of PCP_SAMPLE_ORDERS) {
    const current = byDate.get(order.date) || {
      date: order.date,
      orderCount: 0,
      plannedQty: 0,
      actualQty: 0,
      storeIds: new Set(),
      statuses: new Set(),
    };

    current.orderCount += 1;
    current.plannedQty += order.plannedQty;
    current.actualQty += order.actualQty;
    current.storeIds.add(order.storeId);
    current.statuses.add(order.status);
    byDate.set(order.date, current);
  }

  return [...byDate.values()]
    .sort((left, right) => left.date.localeCompare(right.date))
    .map((plan) => {
      const date = parseIsoDate(plan.date);
      const status = resolvePlanStatus(plan.statuses);
      return {
        id: `plan-${plan.date}`,
        date: plan.date,
        weekday: WEEKDAY_SHORT[date.getDay()],
        orderCount: plan.orderCount,
        plannedQty: plan.plannedQty,
        actualQty: plan.actualQty,
        storeCount: plan.storeIds.size,
        status,
        statusLabel: PLAN_STATUS_LABEL[status],
      };
    });
})();

export function formatProductionOption(order) {
  return `${order.id} · ${order.product || order.label}`;
}

export function getStoreName(storeId) {
  return PCP_STORES.find((store) => store.id === storeId)?.name || "—";
}
