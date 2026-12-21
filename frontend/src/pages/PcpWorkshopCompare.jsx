import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PcpShell from "../components/PcpShell";
import { compareWorkshopProducts, workshopError } from "../services/workshopService";
import { formatCostDate, formatMoney, formatPercent, formatQuantity } from "../utils/workshopCost";

function itemKey(item) {
  return `${item.everestItemId}::${item.description}`;
}

function PcpWorkshopCompare() {
  const [params] = useSearchParams();
  const idsParam = params.get("ids") || "";
  const ids = idsParam.split(",").map((id) => id.trim()).filter(Boolean);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ids.length < 2 || ids.length > 3) {
      setLoading(false);
      setError("Selecione pelo menos 2 criações para comparar.");
      return undefined;
    }
    setLoading(true);
    compareWorkshopProducts(ids)
      .then((data) => setProducts(data.products || []))
      .catch((requestError) => setError(workshopError(requestError, "Selecione pelo menos 2 criações para comparar.")))
      .finally(() => setLoading(false));
    return undefined;
  }, [idsParam]);

  const cheapest = useMemo(() => {
    const costs = products.map((product) => product.unitCost).filter((value) => Number.isFinite(value));
    return costs.length ? Math.min(...costs) : null;
  }, [products]);

  const rows = useMemo(() => {
    const map = new Map();
    products.forEach((product, productIndex) => {
      product.items.forEach((item) => {
        const key = itemKey(item);
        if (!map.has(key)) map.set(key, { key, description: item.description, code: item.everestCode, cells: [] });
        map.get(key).cells[productIndex] = item;
      });
    });
    return [...map.values()];
  }, [products]);

  return (
    <section className="page-stack pcp-bi pcp-oficina">
      <PcpShell contextLabel="Comparar" />
      <div className="pcp-oficina__scroll">
        <header className="pcp-oficina__header">
          <div>
            <h1>Comparar criações</h1>
            <p>A comparação usa os custos salvos de cada rascunho.</p>
          </div>
          <Link className="pcp-oficina__button" to="/pcp-eb/oficina">Voltar para a lista</Link>
        </header>
        {loading ? <p>Carregando criação...</p> : null}
        {error ? <p className="pcp-oficina__alert" role="alert">{error}</p> : null}
        {!loading && !error ? (
          <>
            <div className="pcp-oficina__compare-cards">
              {products.map((product) => {
                const delta = cheapest === null || product.unitCost === null ? null : product.unitCost - cheapest;
                return (
                  <article key={product.id}>
                    <h2>{product.name}</h2>
                    {product.baseName ? <p>Baseado em: {product.baseName}</p> : null}
                    <p>Rendimento {formatQuantity(product.yieldQuantity)} {product.yieldUnit}</p>
                    <p>Custo total da receita <strong>{formatMoney(product.recipeCost || 0)}</strong></p>
                    <p className="pcp-oficina__cost-hero"><strong>{formatMoney(product.unitCost || 0)}</strong> <span>por {product.yieldUnit}</span></p>
                    {delta !== null && delta > 0.004 ? <p>+ {formatMoney(delta)} em relação à mais barata</p> : <p>Menor custo por unidade</p>}
                    {product.targetPriceCents ? (
                      <>
                        <p>Preço pretendido {formatMoney(product.targetPriceCents / 100)}</p>
                        {product.margin ? <p>Margem {formatMoney(product.margin.reais)} ({formatPercent(product.margin.percent)})</p> : null}
                        {product.margin ? <p>Custo sobre o preço {formatPercent(product.margin.costOverPrice)}</p> : null}
                      </>
                    ) : null}
                    <p>{product.costsUpdatedAt ? `Custos do Everest de ${formatCostDate(product.costsUpdatedAt)}` : "Custos salvos"}</p>
                  </article>
                );
              })}
            </div>
            <div className="pcp-oficina__table-wrap pcp-oficina__compare">
              <table className="pcp-oficina__table">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    {products.map((product) => <th scope="col" key={product.id}>{product.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{row.code} {row.description}</th>
                      {products.map((product, index) => {
                        const cell = row.cells[index];
                        return (
                          <td key={product.id} className="pcp-oficina__num">
                            {cell ? `${formatQuantity(cell.quantity)} ${cell.unit} · ${cell.lineCost === null ? "Sem custo" : formatMoney(cell.lineCost)}` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}

export default PcpWorkshopCompare;
