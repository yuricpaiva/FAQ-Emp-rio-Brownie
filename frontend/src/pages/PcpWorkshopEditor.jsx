import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Copy, Plus } from "lucide-react";
import PcpShell from "../components/PcpShell";
import AccessibleDialog from "../components/AccessibleDialog";
import SystemNotification from "../components/SystemNotification";
import useUnsavedChanges from "../hooks/useUnsavedChanges";
import ItemCombobox from "../components/pcp/oficina/ItemCombobox";
import CostPanel from "../components/pcp/oficina/CostPanel";
import { normalizeDecimalInput } from "../utils/decimalInput";
import {
  addQuantities,
  blankWorkshopDraft,
  calculateWorkshop,
  draftFromProduct,
  formatMoney,
  formatPercent,
  formatUnitCost,
  lineFromCatalog,
  suggestComponentType,
  validateWorkshopDraft,
} from "../utils/workshopCost";
import {
  createWorkshopProduct,
  deleteWorkshopProduct,
  duplicateWorkshopProduct,
  getWorkshopProduct,
  getWorkshopStatus,
  refreshWorkshopCosts,
  searchWorkshopItems,
  updateWorkshopProduct,
  workshopError,
} from "../services/workshopService";

const STORAGE_KEY = "faq-eb-workshop-new-draft";

function snapshot(draft) {
  return JSON.stringify({
    name: draft.name,
    baseEverestItemId: draft.baseEverestItemId,
    baseName: draft.baseName,
    yieldQuantity: draft.yieldQuantity,
    yieldUnit: draft.yieldUnit,
    targetPrice: draft.targetPrice,
    costsUpdatedAt: draft.costsUpdatedAt,
    items: draft.items.map((item) => ({
      everestItemId: item.everestItemId,
      quantity: item.quantity,
      componentType: item.componentType,
      utilizationPercent: item.utilizationPercent,
      unitCost: item.unitCost,
      unit: item.unit,
      description: item.description,
    })),
  });
}

function readNewDraft(locationDraft) {
  if (locationDraft) return locationDraft;
  try {
    const stored = sessionStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch (_error) {
    return blankWorkshopDraft();
  }
  return blankWorkshopDraft();
}

function PcpWorkshopEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef(null);
  const quantityRef = useRef(null);
  const [draft, setDraft] = useState(() => (isNew ? readNewDraft(location.state?.draft) : blankWorkshopDraft()));
  const [baseline, setBaseline] = useState(() => (isNew ? snapshot(readNewDraft(location.state?.draft)) : ""));
  const [loading, setLoading] = useState(!isNew);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [sample, setSample] = useState(false);
  const [catalogAvailable, setCatalogAvailable] = useState(true);
  const [notice, setNotice] = useState(null);
  const [conflict, setConflict] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [pending, setPending] = useState(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState(null);
  const [swapIndex, setSwapIndex] = useState(null);
  const [unitWarning, setUnitWarning] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [filter, setFilter] = useState("TODOS");
  const [addOpen, setAddOpen] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [costOpen, setCostOpen] = useState(false);
  const [changes, setChanges] = useState([]);
  const [liveText, setLiveText] = useState("");

  const dirty = isNew ? snapshot(draft) !== snapshot(blankWorkshopDraft()) : Boolean(baseline) && snapshot(draft) !== baseline;
  useUnsavedChanges(dirty && !saving);

  const searchItems = useCallback((term) => searchWorkshopItems(term), []);
  const closeAdd = useCallback(() => setAddOpen(false), []);
  const closeCost = useCallback(() => setCostOpen(false), []);
  const closeSwap = useCallback(() => setSwapIndex(null), []);
  const closeDuplicate = useCallback(() => setDuplicatePrompt(null), []);
  const closeDelete = useCallback(() => { if (!deleting) setDeleteOpen(false); }, [deleting]);
  const calculation = useMemo(() => calculateWorkshop({
    yieldQuantity: draft.yieldQuantity,
    targetPrice: draft.targetPrice,
    items: draft.items,
  }), [draft]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 820px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (calculation.unitCost === null) setLiveText("");
      else setLiveText(`${calculation.partial ? "Custo parcial " : "Custo por unidade "}${formatMoney(calculation.unitCost)}`);
    }, 800);
    return () => clearTimeout(handle);
  }, [calculation.unitCost, calculation.partial]);

  useEffect(() => {
    if (!isNew) return undefined;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return undefined;
  }, [draft, isNew]);

  const applyProduct = (product) => {
    const next = draftFromProduct(product);
    setDraft(next);
    setBaseline(snapshot(next));
    setSample(Boolean(product.sample));
    setNotFound(false);
    setLoadError("");
  };

  useEffect(() => {
    getWorkshopStatus()
      .then((status) => {
        setSample(Boolean(status.sample));
        setCatalogAvailable(status.available !== false);
      })
      .catch(() => setCatalogAvailable(false));
  }, []);

  useEffect(() => {
    if (isNew) return undefined;
    let cancelled = false;
    setLoading(true);
    getWorkshopProduct(id)
      .then((product) => { if (!cancelled) applyProduct(product); })
      .catch((error) => {
        if (cancelled) return;
        if (error?.response?.status === 404) setNotFound(true);
        else setLoadError(workshopError(error, "Não foi possível carregar a criação."));
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, isNew]);

  useEffect(() => {
    if (location.state?.saved) setNotice({ variant: "success", text: "Rascunho salvo." });
  }, [location.state]);

  const patch = (partial) => setDraft((current) => ({ ...current, ...partial }));
  const patchItem = (index, partial) => setDraft((current) => ({
    ...current,
    items: current.items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...partial } : item)),
  }));

  const stageItem = (item) => {
    setPending({ item, quantity: "", componentType: suggestComponentType(item) });
    setAddOpen(false);
    setTimeout(() => quantityRef.current?.focus(), 0);
  };

  const commitAdd = (mode) => {
    if (!pending || !pending.quantity) return;
    const line = lineFromCatalog(pending.item, pending.quantity, pending.componentType);
    const existingIndex = draft.items.findIndex((item) => item.everestItemId === line.everestItemId && item.componentType === line.componentType);
    if (existingIndex >= 0 && !mode) {
      setDuplicatePrompt({ line, existingIndex });
      return;
    }
    setDraft((current) => {
      if (mode === "sum") {
        return {
          ...current,
          items: current.items.map((item, index) => (
            index === existingIndex ? { ...item, quantity: addQuantities(item.quantity, line.quantity).replace(".", ",") } : item
          )),
        };
      }
      return { ...current, items: [...current.items, line] };
    });
    setPending(null);
    setDuplicatePrompt(null);
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  const applySwap = (item) => {
    const current = draft.items[swapIndex];
    if (!current) return;
    const next = lineFromCatalog(item, current.quantity, current.componentType);
    next.key = current.key;
    patchItem(swapIndex, next);
    setUnitWarning(next.unit === current.unit ? "" : `A unidade mudou de ${current.unit} para ${next.unit}. Confira a quantidade.`);
    setSwapIndex(null);
  };

  const removeItem = (index) => {
    const removed = draft.items[index];
    setDraft((current) => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }));
    setNotice({
      variant: "info",
      text: `${removed.description} removido da composição.`,
      onUndo: () => {
        setDraft((current) => {
          const items = [...current.items];
          items.splice(Math.min(index, items.length), 0, removed);
          return { ...current, items };
        });
        setNotice(null);
      },
    });
  };

  const save = async () => {
    const errors = validateWorkshopDraft(draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      const body = {
        name: draft.name.trim(),
        yieldQuantity: draft.yieldQuantity,
        yieldUnit: draft.yieldUnit.trim(),
        targetPrice: draft.targetPrice,
        baseEverestItemId: draft.baseEverestItemId || null,
        baseEverestCode: draft.baseEverestCode || null,
        baseName: draft.baseName || null,
        updatedAt: draft.updatedAt,
        items: draft.items.map((item) => ({
          everestItemId: item.everestItemId,
          quantity: item.quantity,
          componentType: item.componentType,
          utilizationPercent: item.utilizationPercent ?? 100,
        })),
      };
      const saved = draft.id ? await updateWorkshopProduct(draft.id, body) : await createWorkshopProduct(body);
      sessionStorage.removeItem(STORAGE_KEY);
      setConflict("");
      setChanges([]);
      if (!draft.id) navigate(`/pcp-eb/oficina/${saved.id}`, { replace: true, state: { saved: true } });
      else {
        applyProduct(saved);
        setNotice({ variant: "success", text: "Rascunho salvo." });
      }
    } catch (error) {
      if (error?.response?.status === 409) setConflict(error.response.data?.error || "Esta criação foi alterada por outra pessoa. Recarregue para ver a versão atual.");
      else setNotice({ variant: "error", text: "Não foi possível salvar o rascunho. Tente novamente." });
    } finally {
      setSaving(false);
    }
  };

  const refresh = async () => {
    if (!draft.id) return;
    setRefreshing(true);
    try {
      const data = await refreshWorkshopCosts(draft.id);
      setDraft((current) => ({
        ...current,
        costsUpdatedAt: data.costsUpdatedAt,
        items: current.items.map((item, index) => {
          const next = data.items[index];
          if (!next) return item;
          return { ...item, unitCost: next.unitCost, costSource: next.costSource, active: next.active !== false, description: next.description || item.description };
        }),
      }));
      setChanges(data.items.filter((item) => item.previousUnitCost !== item.unitCost));
      setCatalogAvailable(true);
    } catch (error) {
      setCatalogAvailable(false);
      setNotice({ variant: "error", text: workshopError(error, "Não foi possível consultar os itens e custos do Everest agora.") });
    } finally {
      setRefreshing(false);
    }
  };

  const duplicate = async () => {
    if (!draft.id) return;
    if (dirty && !window.confirm("A cópia usa a última versão salva. Deseja continuar?")) return;
    try {
      const copy = await duplicateWorkshopProduct(draft.id);
      navigate(`/pcp-eb/oficina/${copy.id}`);
    } catch (error) {
      setNotice({ variant: "error", text: workshopError(error, "Não foi possível duplicar a criação.") });
    }
  };

  const removeProduct = async () => {
    setDeleting(true);
    try {
      await deleteWorkshopProduct(draft.id);
      navigate("/pcp-eb/oficina", { state: { message: "Criação excluída." } });
    } catch (error) {
      setNotice({ variant: "error", text: workshopError(error, "Não foi possível excluir a criação.") });
      setDeleting(false);
    }
  };

  const visibleItems = draft.items
    .map((item, index) => ({ item, index, calc: calculation.lines[index] }))
    .filter(({ item }) => filter === "TODOS" || item.componentType === filter);
  const priceError = fieldErrors.targetPrice;

  const renderCost = (idSuffix = "") => (
    <CostPanel
      idSuffix={idSuffix}
      calculation={calculation}
      yieldUnit={draft.yieldUnit}
      targetPrice={draft.targetPrice}
      onTargetPrice={(value) => patch({ targetPrice: value })}
      priceError={priceError}
      costsUpdatedAt={draft.costsUpdatedAt}
      sample={sample}
      canRefresh={Boolean(draft.id)}
      refreshing={refreshing}
      onRefresh={refresh}
      changes={changes}
    />
  );

  const adder = (
    <div className="pcp-oficina__adder">
      <ItemCombobox inputRef={searchRef} search={searchItems} onSelect={stageItem} disabled={!catalogAvailable} />
      {pending ? (
        <div className="pcp-oficina__pending">
          <p><strong>{pending.item.code}</strong> {pending.item.description}</p>
          <label htmlFor="workshop-add-quantity">Quantidade
            <input
              id="workshop-add-quantity"
              ref={quantityRef}
              inputMode="decimal"
              value={String(pending.quantity).replace(".", ",")}
              onChange={(event) => {
                const next = normalizeDecimalInput(event.target.value);
                if (next === null) return;
                setPending((current) => ({ ...current, quantity: next }));
              }}
            />
          </label>
          <label htmlFor="workshop-add-type">Classificação
            <select id="workshop-add-type" value={pending.componentType} onChange={(event) => setPending((current) => ({ ...current, componentType: event.target.value }))}>
              <option value="INSUMO">Insumo</option>
              <option value="COMPLEMENTO">Complemento</option>
            </select>
          </label>
          <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={() => commitAdd()} disabled={!pending.quantity}>Adicionar</button>
        </div>
      ) : null}
    </div>
  );

  return (
    <section className="page-stack pcp-bi pcp-oficina">
      <PcpShell contextLabel={draft.name || "Oficina"} />
      <div className="pcp-oficina__scroll">
        <p className="sr-only" aria-live="polite">{liveText}</p>
        {sample ? <p className="pcp-oficina__sample" role="status">Dados de exemplo</p> : null}
        {!catalogAvailable ? (
          <p className="pcp-oficina__alert" role="alert">
            Não foi possível consultar os itens e custos do Everest agora.
            <button type="button" onClick={() => getWorkshopStatus().then((status) => setCatalogAvailable(status.available !== false)).catch(() => setCatalogAvailable(false))}>Tentar novamente</button>
          </p>
        ) : null}
        {loading ? <p>Carregando criação...</p> : null}
        {loadError ? <p className="pcp-oficina__alert" role="alert">{loadError}</p> : null}
        {notFound ? (
          <div className="pcp-oficina__empty">
            <p>Esta criação não foi encontrada.</p>
            <Link to="/pcp-eb/oficina">Voltar para a lista</Link>
          </div>
        ) : null}
        {!loading && !notFound ? (
          <>
            <div className="pcp-oficina__unit-sticky" aria-hidden="true">
              <span>Custo por unidade</span>
              <strong>{calculation.unitCost === null ? "—" : formatMoney(calculation.unitCost)}</strong>
            </div>
            <div className="pcp-oficina__layout">
              <div>
                <header className="pcp-oficina__product">
                  <label htmlFor="workshop-name">Nome do produto
                    <input id="workshop-name" value={draft.name} maxLength={120} onChange={(event) => patch({ name: event.target.value })} aria-invalid={fieldErrors.name ? "true" : undefined} />
                  </label>
                  {fieldErrors.name ? <p className="pcp-oficina__field-error">{fieldErrors.name}</p> : null}
                  {draft.baseName ? <p>Baseado em: {draft.baseName}{draft.baseEverestCode ? ` (${draft.baseEverestCode})` : ""}</p> : null}
                  <div className="pcp-oficina__yield">
                    <label htmlFor="workshop-yield">Rendimento
                      <input id="workshop-yield" inputMode="decimal" value={String(draft.yieldQuantity).replace(".", ",")} onChange={(event) => { const next = normalizeDecimalInput(event.target.value); if (next !== null) patch({ yieldQuantity: next }); }} aria-invalid={fieldErrors.yieldQuantity ? "true" : undefined} />
                    </label>
                    <label htmlFor="workshop-yield-unit">Unidade do rendimento
                      <input id="workshop-yield-unit" value={draft.yieldUnit} maxLength={20} onChange={(event) => patch({ yieldUnit: event.target.value })} aria-invalid={fieldErrors.yieldUnit ? "true" : undefined} />
                    </label>
                  </div>
                  {fieldErrors.yieldQuantity ? <p className="pcp-oficina__field-error">{fieldErrors.yieldQuantity}</p> : null}
                  {fieldErrors.yieldUnit ? <p className="pcp-oficina__field-error">{fieldErrors.yieldUnit}</p> : null}
                </header>
                {narrow ? (
                  <button type="button" className="pcp-oficina__button pcp-oficina__add-mobile" onClick={() => setAddOpen(true)}><Plus size={16} aria-hidden="true" />Adicionar item</button>
                ) : adder}
                {unitWarning ? <p className="pcp-oficina__warning" role="status">{unitWarning}</p> : null}
                <div className="pcp-oficina__filters" role="tablist" aria-label="Filtrar composição">
                  {[["TODOS", "Todos"], ["INSUMO", "Insumos"], ["COMPLEMENTO", "Complementos"]].map(([value, label]) => (
                    <button key={value} type="button" className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)}>{label}</button>
                  ))}
                </div>
                {draft.items.length === 0 ? <p className="pcp-oficina__empty">Nenhum item na composição. Busque um insumo, embalagem ou produto para começar.</p> : null}
                {draft.items.length > 0 ? (
                  <div className="pcp-oficina__table-wrap">
                    <table className="pcp-oficina__table">
                      <thead>
                        <tr>
                          <th scope="col">Item</th>
                          <th scope="col">Tipo</th>
                          <th scope="col">Quantidade</th>
                          <th scope="col">Unidade</th>
                          <th scope="col">Custo unitário</th>
                          <th scope="col">Custo da linha</th>
                          <th scope="col">Participação</th>
                          <th scope="col">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleItems.map(({ item, index, calc }) => {
                          const quantityError = fieldErrors[`quantity-${index}`];
                          return (
                            <tr key={item.key}>
                              <td data-label="Item">
                                <strong>{item.everestCode}</strong>
                                <span>{item.description}</span>
                                {item.active === false ? <em className="pcp-oficina__tag">Item inativo no Everest</em> : null}
                              </td>
                              <td data-label="Tipo">
                                <label className="sr-only" htmlFor={`workshop-type-${item.key}`}>Tipo</label>
                                <select id={`workshop-type-${item.key}`} value={item.componentType} onChange={(event) => patchItem(index, { componentType: event.target.value })}>
                                  <option value="INSUMO">Insumo</option>
                                  <option value="COMPLEMENTO">Complemento</option>
                                </select>
                              </td>
                              <td data-label="Quantidade">
                                <input
                                  aria-label={`Quantidade de ${item.description}`}
                                  inputMode="decimal"
                                  value={String(item.quantity).replace(".", ",")}
                                  onChange={(event) => {
                                    const next = normalizeDecimalInput(event.target.value);
                                    if (next !== null) patchItem(index, { quantity: next });
                                  }}
                                  aria-invalid={quantityError ? "true" : undefined}
                                />
                                {quantityError ? <span className="pcp-oficina__field-error">{quantityError}</span> : null}
                              </td>
                              <td data-label="Unidade">{item.unit}</td>
                              <td data-label="Custo unitário" className={`pcp-oficina__num${calc?.missingCost ? " is-missing" : ""}`}>{formatUnitCost(item.unitCost)}</td>
                              <td data-label="Custo da linha" className="pcp-oficina__num">{calc?.lineCost === null || calc?.lineCost === undefined ? "Sem custo" : formatMoney(calc.lineCost)}</td>
                              <td data-label="Participação" className="pcp-oficina__num">{formatPercent(calc?.share || 0)}</td>
                              <td data-label="Ações" className="pcp-oficina__actions">
                                <button type="button" onClick={() => setSwapIndex(index)}>Trocar</button>
                                <button type="button" className="is-danger" onClick={() => removeItem(index)}>Remover</button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th scope="row" colSpan={5}>Insumos</th>
                          <td className="pcp-oficina__num" colSpan={3}>{formatMoney(calculation.inputSubtotal || 0)}</td>
                        </tr>
                        <tr>
                          <th scope="row" colSpan={5}>Complementos</th>
                          <td className="pcp-oficina__num" colSpan={3}>{formatMoney(calculation.complementSubtotal || 0)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : null}
                <div className="pcp-oficina__editor-actions">
                  {dirty ? <span className="pcp-oficina__dirty">Alterações não salvas</span> : null}
                  <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar rascunho"}</button>
                  <button type="button" className="pcp-oficina__button" onClick={duplicate} disabled={!draft.id}><Copy size={14} aria-hidden="true" />Duplicar</button>
                  <button type="button" className="pcp-oficina__button pcp-oficina__button--danger" onClick={() => setDeleteOpen(true)} disabled={!draft.id}>Excluir</button>
                  <Link className="pcp-oficina__button" to="/pcp-eb/oficina">Voltar para a lista</Link>
                </div>
                {conflict ? (
                  <p className="pcp-oficina__alert" role="alert">
                    {conflict}
                    <button type="button" onClick={() => getWorkshopProduct(id).then(applyProduct).then(() => setConflict(""))}>Recarregar</button>
                  </p>
                ) : null}
              </div>
              {narrow ? null : renderCost()}
            </div>
          </>
        ) : null}
      </div>
      <div className="pcp-oficina__mobile-bar">
        <div>
          <span>Custo por unidade</span>
          <strong>{calculation.unitCost === null ? "—" : formatMoney(calculation.unitCost)}</strong>
        </div>
        <button type="button" onClick={() => setCostOpen(true)}>Ver custo</button>
        <button type="button" onClick={save} disabled={saving}>{saving ? "Salvando..." : "Salvar"}</button>
      </div>
      {addOpen ? (
        <AccessibleDialog labelId="workshop-add-title" onClose={closeAdd} className="pcp-oficina__dialog">
          <h2 id="workshop-add-title">Adicionar item</h2>
          {adder}
        </AccessibleDialog>
      ) : null}
      {costOpen ? (
        <AccessibleDialog labelId="workshop-cost-title" onClose={closeCost} className="pcp-oficina__dialog pcp-oficina__cost-dialog">
          <h2 id="workshop-cost-title">Custo</h2>
          {renderCost("-dialog")}
        </AccessibleDialog>
      ) : null}
      {swapIndex !== null ? (
        <AccessibleDialog labelId="workshop-swap-title" onClose={closeSwap} className="pcp-oficina__dialog">
          <h2 id="workshop-swap-title">Trocar item</h2>
          <ItemCombobox label="Novo item" search={searchItems} onSelect={applySwap} autoFocus />
        </AccessibleDialog>
      ) : null}
      {duplicatePrompt ? (
        <AccessibleDialog labelId="workshop-duplicate-title" onClose={closeDuplicate}>
          <h2 id="workshop-duplicate-title">Item já adicionado</h2>
          <p>Este item já está na composição com a mesma classificação. Deseja somar à quantidade existente ou adicionar como outra linha?</p>
          <div className="pcp-oficina__dialog-actions">
            <button type="button" className="pcp-oficina__button" onClick={closeDuplicate}>Cancelar</button>
            <button type="button" className="pcp-oficina__button" onClick={() => commitAdd("new")}>Adicionar outra linha</button>
            <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={() => commitAdd("sum")}>Somar</button>
          </div>
        </AccessibleDialog>
      ) : null}
      {deleteOpen ? (
        <AccessibleDialog labelId="workshop-editor-delete" onClose={closeDelete}>
          <h2 id="workshop-editor-delete">Excluir criação</h2>
          <p>Excluir a criação "{draft.name}"? Essa ação não pode ser desfeita.</p>
          <div className="pcp-oficina__dialog-actions">
            <button type="button" className="pcp-oficina__button" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancelar</button>
            <button type="button" className="pcp-oficina__button pcp-oficina__button--danger" onClick={removeProduct} disabled={deleting}>{deleting ? "Excluindo..." : "Excluir"}</button>
          </div>
        </AccessibleDialog>
      ) : null}
      {notice ? (
        <SystemNotification
          variant={notice.variant}
          autoDismissMs={notice.onUndo ? 7000 : undefined}
          onDismiss={() => setNotice(null)}
          actions={notice.onUndo ? <button type="button" onClick={notice.onUndo}>Desfazer</button> : null}
        >
          {notice.text}
        </SystemNotification>
      ) : null}
    </section>
  );
}

export default PcpWorkshopEditor;
