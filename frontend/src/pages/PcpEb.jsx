import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RotateCcw, Search } from "lucide-react";
import PcpShell from "../components/PcpShell";
import BrazilianDateInput from "../components/pcp/BrazilianDateInput";
import {
  PCP_SAMPLE_ORDERS,
  PCP_STORES,
  formatProductionOption,
  getStoreName,
} from "../components/pcp/pcpSampleData";

const SAMPLE_STORES = PCP_STORES;
const SAMPLE_PRODUCTIONS = PCP_SAMPLE_ORDERS.map((order) => ({
  id: order.id,
  label: order.product,
  storeId: order.storeId,
  date: order.date,
}));

const EMPTY_FILTERS = {
  dateFrom: "2026-03-01",
  dateTo: "2026-03-31",
  storeId: "",
  productionId: "",
};

/** Dados ilustrativos para layout do BI — substituir pela API quando existir. */
const SAMPLE = {
  kpis: [
    {
      id: "tempo",
      label: "Tempo de produção",
      value: "186 h",
      delta: "+8%",
      deltaTone: "up",
      note: "vs. período anterior",
    },
    {
      id: "custo",
      label: "Custo total",
      value: "R$ 48.320",
      delta: "-3%",
      deltaTone: "down",
      note: "vs. período anterior",
    },
    {
      id: "desperdicio",
      label: "Desperdício",
      value: "R$ 2.140",
      delta: "+12%",
      deltaTone: "warn",
      note: "falta vs. ficha técnica",
    },
  ],
  costSeries: [
    { day: "01", custo: 1420, desperdicio: 90 },
    { day: "05", custo: 1680, desperdicio: 110 },
    { day: "09", custo: 1540, desperdicio: 75 },
    { day: "13", custo: 1890, desperdicio: 140 },
    { day: "17", custo: 1760, desperdicio: 95 },
    { day: "21", custo: 2010, desperdicio: 160 },
    { day: "25", custo: 1920, desperdicio: 120 },
    { day: "29", custo: 2100, desperdicio: 180 },
  ],
  timeSeries: [
    { day: "Seg", horas: 28 },
    { day: "Ter", horas: 31 },
    { day: "Qua", horas: 26 },
    { day: "Qui", horas: 34 },
    { day: "Sex", horas: 38 },
    { day: "Sáb", horas: 19 },
    { day: "Dom", horas: 10 },
  ],
  yieldDeviations: [
    { product: "Brownie tradicional", valor: 620 },
    { product: "Brownie nozes", valor: 480 },
    { product: "Cookie chocolate", valor: 310 },
    { product: "Bolo de pote", valor: 240 },
    { product: "Brownie brigadeiro", valor: 180 },
    { product: "Mini brownie", valor: 110 },
  ],
};

const CHART = {
  brand: "#3f2418",
  brandMid: "#73574b",
  accent: "#b54732",
  soft: "#c4a484",
  grid: "rgba(107, 70, 52, 0.12)",
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const axisCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});

function formatAxisCurrency(value) {
  return axisCurrency.format(value).replace(/\u00a0/g, " ");
}

function ChartTooltip({ active, payload, label, valueFormatter }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="pcp-bi-tooltip">
      <strong>{label}</strong>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="pcp-bi-tooltip__row">
          <span style={{ background: entry.color }} />
          <em>{entry.name}</em>
          <b>{valueFormatter(entry.value)}</b>
        </div>
      ))}
    </div>
  );
}

function filtersEqual(left, right) {
  return (
    left.dateFrom === right.dateFrom
    && left.dateTo === right.dateTo
    && left.storeId === right.storeId
    && left.productionId === right.productionId
  );
}

function isDefaultFilters(value) {
  return filtersEqual(value, EMPTY_FILTERS);
}

function PcpEb() {
  const data = SAMPLE;
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [resultsKey, setResultsKey] = useState(0);

  const productionOptions = useMemo(() => {
    return SAMPLE_PRODUCTIONS.filter((production) => {
      if (draftFilters.storeId && production.storeId !== draftFilters.storeId) return false;
      if (draftFilters.dateFrom && production.date < draftFilters.dateFrom) return false;
      if (draftFilters.dateTo && production.date > draftFilters.dateTo) return false;
      return true;
    });
  }, [draftFilters.dateFrom, draftFilters.dateTo, draftFilters.storeId]);

  const selectedProduction = SAMPLE_PRODUCTIONS.find((item) => item.id === appliedFilters.productionId);
  const canClear = !isDefaultFilters(draftFilters) || !isDefaultFilters(appliedFilters);
  const canSearch = !filtersEqual(draftFilters, appliedFilters);

  const setDraftFilter = (field, value) => {
    setDraftFilters((current) => {
      const next = { ...current, [field]: value };
      if (field === "storeId" || field === "dateFrom" || field === "dateTo") {
        const stillVisible = SAMPLE_PRODUCTIONS.some((production) => {
          if (next.productionId !== production.id) return false;
          if (next.storeId && production.storeId !== next.storeId) return false;
          if (next.dateFrom && production.date < next.dateFrom) return false;
          if (next.dateTo && production.date > next.dateTo) return false;
          return true;
        });
        if (!stillVisible) next.productionId = "";
      }
      return next;
    });
  };

  const refreshResults = () => {
    setResultsKey((current) => current + 1);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setAppliedFilters(draftFilters);
    refreshResults();
  };

  const handleClear = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    refreshResults();
  };

  const contextLabel = selectedProduction
    ? `${selectedProduction.id} · ${selectedProduction.label}`
    : appliedFilters.storeId
      ? getStoreName(appliedFilters.storeId)
      : "";

  return (
    <section className="page-stack pcp-bi">
      <PcpShell contextLabel={contextLabel} />

      <div className="pcp-bi__body">
        <form
          className="pcp-bi__filters"
          aria-label="Filtros do dashboard"
          onSubmit={handleSearch}
        >
          <label className="pcp-bi__filter">
            <span>De</span>
            <BrazilianDateInput
              aria-label="Data inicial"
              value={draftFilters.dateFrom}
              onChange={(next) => setDraftFilter("dateFrom", next)}
            />
          </label>

          <label className="pcp-bi__filter">
            <span>Até</span>
            <BrazilianDateInput
              aria-label="Data final"
              value={draftFilters.dateTo}
              min={draftFilters.dateFrom || undefined}
              onChange={(next) => setDraftFilter("dateTo", next)}
            />
          </label>

          <label className="pcp-bi__filter">
            <span>Loja</span>
            <select
              value={draftFilters.storeId}
              onChange={(event) => setDraftFilter("storeId", event.target.value)}
            >
              <option value="">Todas as lojas</option>
              {SAMPLE_STORES.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name}
                </option>
              ))}
            </select>
          </label>

          <label className="pcp-bi__filter pcp-bi__filter--wide">
            <span>Produção</span>
            <select
              value={draftFilters.productionId}
              onChange={(event) => setDraftFilter("productionId", event.target.value)}
            >
              <option value="">Todas as produções</option>
              {productionOptions.map((production) => (
                <option key={production.id} value={production.id}>
                  {formatProductionOption(production)}
                </option>
              ))}
            </select>
          </label>

          <div className="pcp-bi__filter-actions">
            <button
              type="button"
              className="pcp-bi__filter-clear"
              onClick={handleClear}
              disabled={!canClear}
            >
              <RotateCcw size={12} aria-hidden="true" />
              Limpar
            </button>
            <button type="submit" className="pcp-bi__filter-search" disabled={!canSearch}>
              <Search size={12} aria-hidden="true" />
              Buscar
            </button>
          </div>
        </form>

      <div key={resultsKey} className="pcp-bi__results">
      <div className="pcp-bi__kpis">
        {data.kpis.map((kpi) => (
          <article key={kpi.id} className="pcp-bi__kpi">
            <div className="pcp-bi__kpi-top">
              <span>{kpi.label}</span>
              <small className={`pcp-bi__delta pcp-bi__delta--${kpi.deltaTone}`}>{kpi.delta}</small>
            </div>
            <strong>{kpi.value}</strong>
            <small className="pcp-bi__kpi-note">{kpi.note}</small>
          </article>
        ))}
      </div>

      <div className="pcp-bi__charts">
        <article className="pcp-bi__panel pcp-bi__panel--wide">
          <header className="pcp-bi__panel-head">
            <h2>Custo e desperdício</h2>
            <p>Evolução diária no período</p>
          </header>
          <div className="pcp-bi__chart-frame" aria-label="Gráfico de custo e desperdício">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.costSeries} margin={{ top: 16, right: 12, left: 10, bottom: 6 }}>
                <defs>
                  <linearGradient id="pcpCostFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.brand} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={CHART.brand} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="pcpWasteFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={CHART.accent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: CHART.brandMid, fontSize: 11 }} tickMargin={6} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={64}
                  tickMargin={8}
                  tick={{ fill: CHART.brandMid, fontSize: 11 }}
                  tickFormatter={formatAxisCurrency}
                />
                <Tooltip
                  content={<ChartTooltip valueFormatter={(value) => currency.format(value)} />}
                  cursor={{ stroke: CHART.soft, strokeWidth: 1 }}
                />
                <Area
                  type="monotone"
                  dataKey="custo"
                  name="Custo"
                  stroke={CHART.brand}
                  strokeWidth={2.2}
                  fill="url(#pcpCostFill)"
                  activeDot={{ r: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="desperdicio"
                  name="Desperdício"
                  stroke={CHART.accent}
                  strokeWidth={2}
                  fill="url(#pcpWasteFill)"
                  activeDot={{ r: 4 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="pcp-bi__legend">
            <span><i style={{ background: CHART.brand }} />Custo</span>
            <span><i style={{ background: CHART.accent }} />Desperdício</span>
          </div>
        </article>

        <article className="pcp-bi__panel">
          <header className="pcp-bi__panel-head">
            <h2>Tempo de produção</h2>
            <p>Horas por dia da semana</p>
          </header>
          <div className="pcp-bi__chart-frame pcp-bi__chart-frame--compact" aria-label="Gráfico de tempo de produção">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.timeSeries} margin={{ top: 12, right: 10, left: 4, bottom: 4 }}>
                <CartesianGrid stroke={CHART.grid} vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: CHART.brandMid, fontSize: 11 }} tickMargin={6} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={32}
                  tickMargin={8}
                  tick={{ fill: CHART.brandMid, fontSize: 11 }}
                />
                <Tooltip content={<ChartTooltip valueFormatter={(value) => `${value} h`} />} cursor={{ fill: "rgba(63, 36, 24, 0.05)" }} />
                <Bar dataKey="horas" name="Horas" radius={[6, 6, 0, 0]} fill={CHART.brand} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      <article className="pcp-bi__panel">
        <header className="pcp-bi__panel-head">
          <div>
            <h2>Desvio de rendimento</h2>
            <p>Falta vs. ficha técnica, por produto (R$)</p>
          </div>
        </header>
        <div className="pcp-bi__chart-frame pcp-bi__chart-frame--bars" aria-label="Gráfico de desvio de rendimento por produto">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              layout="vertical"
              data={data.yieldDeviations}
              margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
            >
              <CartesianGrid stroke={CHART.grid} horizontal={false} />
              <XAxis
                type="number"
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                tick={{ fill: CHART.brandMid, fontSize: 11 }}
                tickFormatter={formatAxisCurrency}
              />
              <YAxis
                type="category"
                dataKey="product"
                width={140}
                tickLine={false}
                axisLine={false}
                tickMargin={6}
                tick={{ fill: CHART.brand, fontSize: 11, fontWeight: 600 }}
              />
              <Tooltip content={<ChartTooltip valueFormatter={(value) => currency.format(value)} />} cursor={{ fill: "rgba(63, 36, 24, 0.05)" }} />
              <Bar dataKey="valor" name="Desvio" radius={[0, 6, 6, 0]} maxBarSize={22}>
                {data.yieldDeviations.map((entry) => (
                  <Cell
                    key={entry.product}
                    fill={entry.valor >= 400 ? CHART.accent : entry.valor >= 200 ? CHART.soft : CHART.brand}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>
      </div>
      </div>
    </section>
  );
}

export default PcpEb;
