import { useCallback, useState } from "react";
import AccessibleDialog from "../../AccessibleDialog";
import ItemCombobox from "./ItemCombobox";
import { getWorkshopComposition, searchWorkshopBaseProducts, workshopError } from "../../../services/workshopService";
import { lineFromCatalog, suggestComponentType, toDecimalInput } from "../../../utils/workshopCost";

function NewProductDialog({ onClose, onCreate }) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState("blank");
  const [base, setBase] = useState(null);
  const [composition, setComposition] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const search = useCallback((term) => searchWorkshopBaseProducts(term), []);

  const chooseBase = async (item) => {
    setBase(item);
    setComposition(null);
    setError("");
    setLoading(true);
    try {
      const data = await getWorkshopComposition(item.everestItemId);
      setComposition(data);
    } catch (requestError) {
      setError(workshopError(requestError, "Não foi possível consultar os itens e custos do Everest agora."));
    } finally {
      setLoading(false);
    }
  };

  const emptyRecipe = mode === "existing" && composition && composition.items?.length === 0;
  const canCreate = name.trim() && (mode === "blank" || (base && composition && !emptyRecipe && !loading));

  const create = () => {
    if (!canCreate) return;
    if (mode === "blank") {
      onCreate({ name: name.trim(), yieldQuantity: "1", yieldUnit: "UN", items: [] });
      return;
    }
    onCreate({
      name: name.trim(),
      baseEverestItemId: composition.everestItemId,
      baseEverestCode: composition.code,
      baseName: composition.name,
      yieldQuantity: toDecimalInput(composition.yieldQuantity || 1),
      yieldUnit: composition.yieldUnit || "UN",
      costsUpdatedAt: new Date().toISOString(),
      items: (composition.items || []).map((item) => lineFromCatalog({
        ...item,
        componentType: item.componentType || suggestComponentType(item),
      }, item.quantity, item.componentType || suggestComponentType(item))),
    });
  };

  return (
    <AccessibleDialog labelId="workshop-new-title" onClose={onClose} className="pcp-oficina__dialog">
      <h2 id="workshop-new-title">Novo produto</h2>
      <label className="pcp-oficina__field" htmlFor="workshop-new-name">
        Nome do produto
        <input id="workshop-new-name" value={name} onChange={(event) => setName(event.target.value)} autoFocus maxLength={120} />
      </label>
      <div className="pcp-oficina__choices" role="radiogroup" aria-label="Como começar">
        <label className={mode === "blank" ? "is-selected" : ""}>
          <input type="radio" name="workshop-start" checked={mode === "blank"} onChange={() => setMode("blank")} />
          <strong>Começar em branco</strong>
          <span>Monte a composição item por item.</span>
        </label>
        <label className={mode === "existing" ? "is-selected" : ""}>
          <input type="radio" name="workshop-start" checked={mode === "existing"} onChange={() => setMode("existing")} />
          <strong>A partir de um produto existente</strong>
          <span>Copie a composição de um produto que já tem ficha técnica.</span>
        </label>
      </div>
      {mode === "existing" ? (
        <ItemCombobox label="Produto com ficha técnica" placeholder="Busque por código ou nome" search={search} onSelect={chooseBase} emptyLabel="produto" />
      ) : null}
      {loading ? <p>Carregando ficha...</p> : null}
      {base && composition && !emptyRecipe ? (
        <p className="pcp-oficina__hint">
          {composition.name}: {composition.items.length} {composition.items.length === 1 ? "item" : "itens"}, rendimento {toDecimalInput(composition.yieldQuantity)} {composition.yieldUnit}.
        </p>
      ) : null}
      {emptyRecipe ? <p className="pcp-oficina__alert" role="alert">Este produto não tem ficha técnica com itens. Escolha outro ou comece em branco.</p> : null}
      {error ? (
        <p className="pcp-oficina__alert" role="alert">
          {error}
          {base ? <button type="button" onClick={() => chooseBase(base)}>Tentar novamente</button> : null}
        </p>
      ) : null}
      <div className="pcp-oficina__dialog-actions">
        <button type="button" className="pcp-oficina__button" onClick={onClose}>Cancelar</button>
        <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={create} disabled={!canCreate}>Criar e montar</button>
      </div>
    </AccessibleDialog>
  );
}

export default NewProductDialog;
