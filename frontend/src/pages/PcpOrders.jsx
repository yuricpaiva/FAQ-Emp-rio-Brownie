import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, RotateCcw } from "lucide-react";
import PcpShell from "../components/PcpShell";
import { isoToBrazilian } from "../components/pcp/BrazilianDateInput";
import {
  PCP_ORDER_STATUS,
  PCP_SAMPLE_ORDERS,
  PCP_SAMPLE_PLANS,
  PCP_STORES,
  getStoreName,
} from "../components/pcp/pcpSampleData";

const EMPTY_FILTERS = {
  storeId: "",
  status: "",
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

function filtersEqual(left, right) {
  return left.storeId === right.storeId && left.status === right.status;
}

function isDefaultFilters(value) {
  return filtersEqual(value, EMPTY_FILTERS);
}

function formatCardDate(iso) {
  const [, month, day] = iso.split("-");
  return `${day}/${month}`;
}

function PcpOrders() {
  const defaultPlanId = PCP_SAMPLE_PLANS[PCP_SAMPLE_PLANS.length - 1]?.id || "";
  const [selectedPlanId, setSelectedPlanId] = useState(defaultPlanId);
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [resultsKey, setResultsKey] = useState(0);
  const trackRef = useRef(null);

  const selectedPlan = useMemo(
    () => PCP_SAMPLE_PLANS.find((plan) => plan.id === selectedPlanId) || PCP_SAMPLE_PLANS.at(-1),
    [selectedPlanId]
  );

  const orders = useMemo(() => {
    if (!selectedPlan) return [];
    return PCP_SAMPLE_ORDERS.filter((order) => {
      if (order.date !== selectedPlan.date) return false;
      if (appliedFilters.storeId && order.storeId !== appliedFilters.storeId) return false;
      if (appliedFilters.status && order.status !== appliedFilters.status) return false;
      return true;
    });
  }, [appliedFilters, selectedPlan]);

  const canClear = !isDefaultFilters(draftFilters) || !isDefaultFilters(appliedFilters);
  const canApplySecondary = !filtersEqual(draftFilters, appliedFilters);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !selectedPlanId) return;
    const active = track.querySelector(`[data-plan-id="${selectedPlanId}"]`);
    if (!(active instanceof HTMLElement)) return;
    active.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [selectedPlanId]);

  const scrollPlans = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = Math.max(220, track.clientWidth * 0.7);
    track.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  const selectPlan = (planId) => {
    setSelectedPlanId(planId);
    setResultsKey((current) => current + 1);
  };

  const applySecondaryFilters = () => {
    setAppliedFilters(draftFilters);
    setResultsKey((current) => current + 1);
  };

  const handleClear = () => {
    setDraftFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setResultsKey((current) => current + 1);
  };

  return (
    <section className="page-stack pcp-bi pcp-orders">
      <PcpShell />

      <div className="pcp-bi__body">
        <div className="pcp-orders__plans" aria-label="Planejamentos">
          <button
            type="button"
            className="pcp-orders__plans-nav"
            aria-label="Planejamentos anteriores"
            onClick={() => scrollPlans(-1)}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>

          <div ref={trackRef} className="pcp-orders__plans-track" role="list">
            {PCP_SAMPLE_PLANS.map((plan) => {
              const isActive = plan.id === selectedPlan?.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  role="listitem"
                  data-plan-id={plan.id}
                  className={`pcp-orders__plan-card${isActive ? " is-active" : ""}`}
                  aria-pressed={isActive}
                  aria-label={`${plan.weekday} ${formatCardDate(plan.date)}, ${plan.statusLabel}`}
                  onClick={() => selectPlan(plan.id)}
                >
                  <span
                    className={`pcp-orders__plan-dot pcp-orders__plan-dot--${plan.status}`}
                    title={plan.statusLabel}
                    aria-hidden="true"
                  />
                  <span className="pcp-orders__plan-weekday">{plan.weekday}</span>
                  <strong className="pcp-orders__plan-date">{formatCardDate(plan.date)}</strong>
                  <span className="pcp-orders__plan-count">
                    {plan.orderCount} {plan.orderCount === 1 ? "ordem" : "ordens"}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="pcp-orders__plans-nav"
            aria-label="Próximos planejamentos"
            onClick={() => scrollPlans(1)}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="pcp-orders__toolbar">
          <label className="pcp-bi__filter">
            <span>Loja</span>
            <select
              value={draftFilters.storeId}
              onChange={(event) => setDraftFilters((current) => ({ ...current, storeId: event.target.value }))}
            >
              <option value="">Todas as lojas</option>
              {PCP_STORES.map((store) => (
                <option key={store.id} value={store.id}>{store.name}</option>
              ))}
            </select>
          </label>

          <label className="pcp-bi__filter">
            <span>Status</span>
            <select
              value={draftFilters.status}
              onChange={(event) => setDraftFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value="">Todos</option>
              {Object.values(PCP_ORDER_STATUS).map((status) => (
                <option key={status.id} value={status.id}>{status.label}</option>
              ))}
            </select>
          </label>

          <div className="pcp-bi__filter-actions">
            <button type="button" className="pcp-bi__filter-clear" onClick={handleClear} disabled={!canClear}>
              <RotateCcw size={12} aria-hidden="true" />
              Limpar
            </button>
            <button
              type="button"
              className="pcp-bi__filter-search"
              onClick={applySecondaryFilters}
              disabled={!canApplySecondary}
            >
              Aplicar
            </button>
          </div>
        </div>

        <div key={resultsKey} className="pcp-orders__results">
          <div className="pcp-orders__meta">
            <strong>{orders.length}</strong>
            <span>
              {orders.length === 1 ? "ordem" : "ordens"}
              {selectedPlan ? ` em ${isoToBrazilian(selectedPlan.date)}` : ""}
            </span>
          </div>

          <div className="pcp-orders__table-wrap">
            <table className="pcp-orders__table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Produto</th>
                  <th>Loja</th>
                  <th>Planejado</th>
                  <th>Produzido</th>
                  <th>Status</th>
                  <th>Custo</th>
                  <th>Desperdício</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="pcp-orders__empty">
                      Nenhuma ordem neste planejamento.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const status = PCP_ORDER_STATUS[order.status];
                    return (
                      <tr key={order.id}>
                        <td data-label="ID"><strong>{order.id}</strong></td>
                        <td data-label="Produto">{order.product}</td>
                        <td data-label="Loja">{getStoreName(order.storeId)}</td>
                        <td data-label="Planejado">{order.plannedQty}</td>
                        <td data-label="Produzido">{order.actualQty}</td>
                        <td data-label="Status">
                          <span className={`pcp-orders__status pcp-orders__status--${order.status}`}>
                            {status?.label || order.status}
                          </span>
                        </td>
                        <td data-label="Custo">{currency.format(order.costCents / 100)}</td>
                        <td data-label="Desperdício">{currency.format(order.wasteCents / 100)}</td>
                        <td data-label="Ações">
                          <button type="button" className="pcp-orders__action" aria-disabled="true" disabled>
                            <Eye size={14} aria-hidden="true" />
                            Ver
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}

export default PcpOrders;
