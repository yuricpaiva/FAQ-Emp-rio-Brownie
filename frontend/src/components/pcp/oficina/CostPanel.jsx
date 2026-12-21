import { normalizeDecimalInput } from "../../../utils/decimalInput";
import { formatCostDate, formatMoney, formatPercent, formatQuantity, formatUnitCost, partialCostLabel } from "../../../utils/workshopCost";

function CostPanel({
  calculation,
  yieldUnit,
  targetPrice,
  onTargetPrice,
  priceError,
  costsUpdatedAt,
  sample,
  canRefresh,
  refreshing,
  onRefresh,
  changes,
  idSuffix = "",
}) {
  const ranked = [...calculation.lines]
    .filter((line) => line.lineCost)
    .sort((left, right) => right.lineCost - left.lineCost);
  const showPrice = String(targetPrice || "").trim() && calculation.margin;

  return (
    <aside className="pcp-oficina__cost" aria-label="Painel de custo">
      <p className="pcp-oficina__cost-kicker">Custo por unidade</p>
      <p className="pcp-oficina__cost-hero">
        <strong>{calculation.unitCost === null ? "—" : formatMoney(calculation.unitCost)}</strong>
        <span>por {yieldUnit || "UN"}</span>
      </p>
      <p className="pcp-oficina__cost-total">
        Custo total da receita <strong>{formatMoney(calculation.recipeCost || 0)}</strong>
        <span>Rendimento {formatQuantity(calculation.yieldQuantity) || "—"} {yieldUnit}</span>
      </p>
      {calculation.partial ? (
        <div className="pcp-oficina__warning" role="status">
          <strong>{partialCostLabel(calculation.missingCount)}</strong>
          <ul>
            {calculation.missingItems.map((item) => <li key={item.key || item.everestItemId}>{item.description}</li>)}
          </ul>
        </div>
      ) : null}
      <label className="pcp-oficina__field" htmlFor={`workshop-target-price${idSuffix}`}>
        Preço de venda pretendido (opcional)
        <input
          id={`workshop-target-price${idSuffix}`}
          inputMode="decimal"
          value={String(targetPrice || "").replace(".", ",")}
          onChange={(event) => {
            const next = normalizeDecimalInput(event.target.value);
            if (next === null) return;
            onTargetPrice(next);
          }}
          aria-invalid={priceError ? "true" : undefined}
          aria-describedby={priceError ? `workshop-target-price-error${idSuffix}` : undefined}
        />
      </label>
      {priceError ? <p id={`workshop-target-price-error${idSuffix}`} className="pcp-oficina__field-error">{priceError}</p> : null}
      {showPrice ? (
        <dl className="pcp-oficina__margin">
          <div><dt>Margem</dt><dd>{formatMoney(calculation.margin.reais)} ({formatPercent(calculation.margin.percent)})</dd></div>
          <div><dt>Custo sobre o preço</dt><dd>{formatPercent(calculation.margin.costOverPrice)}</dd></div>
        </dl>
      ) : null}
      <section className="pcp-oficina__share" aria-label="Participação no custo">
        <h3>Participação no custo</h3>
        {ranked.length === 0 ? <p>Nenhum item com custo ainda.</p> : null}
        <ol>
          {ranked.map((line) => (
            <li key={line.key || `${line.everestItemId}-${line.componentType}`}>
              <span>{line.description}</span>
              <span className="pcp-oficina__share-track" aria-hidden="true"><i style={{ width: `${Math.max(2, line.share * 100)}%` }} /></span>
              <strong>{formatPercent(line.share)}</strong>
              <em>{formatMoney(line.lineCost)}</em>
            </li>
          ))}
        </ol>
      </section>
      {changes?.length ? (
        <div className="pcp-oficina__warning" role="status">
          <strong>Custos atualizados. Salve o rascunho para gravar.</strong>
          <ul>
            {changes.map((change) => (
              <li key={change.everestItemId}>{change.description}: {formatUnitCost(change.previousUnitCost)} → {formatUnitCost(change.unitCost)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="pcp-oficina__cost-date">
        {sample ? "Dados de exemplo. " : null}
        {costsUpdatedAt ? `Custos do Everest de ${formatCostDate(costsUpdatedAt)}` : "Os custos entram ao adicionar os itens."}
      </p>
      {canRefresh ? (
        <button type="button" className="pcp-oficina__button" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Atualizando..." : "Atualizar custos"}
        </button>
      ) : null}
    </aside>
  );
}

export default CostPanel;
