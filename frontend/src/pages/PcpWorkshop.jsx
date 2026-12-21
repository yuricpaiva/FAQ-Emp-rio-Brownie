import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Copy, Plus, Trash2 } from "lucide-react";
import PcpShell from "../components/PcpShell";
import AccessibleDialog from "../components/AccessibleDialog";
import SystemNotification from "../components/SystemNotification";
import NewProductDialog from "../components/pcp/oficina/NewProductDialog";
import { blankWorkshopDraft, formatCostDate, formatMoney, partialCostLabel } from "../utils/workshopCost";
import { deleteWorkshopProduct, duplicateWorkshopProduct, listWorkshopProducts, workshopError } from "../services/workshopService";

function PcpWorkshop() {
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [sample, setSample] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("updated");
  const [selected, setSelected] = useState([]);
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState(location.state?.message ? { variant: "success", text: location.state.message } : null);
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeDelete = useCallback(() => { if (!deleting) setPendingDelete(null); }, [deleting]);

  const load = () => {
    setLoading(true);
    setError("");
    listWorkshopProducts({ search, sort })
      .then((data) => {
        setProducts(data.products || []);
        setSample(Boolean(data.sample));
      })
      .catch((requestError) => setError(workshopError(requestError, "Não foi possível carregar as criações.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const handle = setTimeout(load, 300);
    return () => clearTimeout(handle);
  }, [search, sort]);

  const toggle = (id) => {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  };

  const start = (seed) => {
    const draft = blankWorkshopDraft(seed);
    sessionStorage.setItem("faq-eb-workshop-new-draft", JSON.stringify(draft));
    navigate("/pcp-eb/oficina/nova", { state: { draft } });
  };

  const duplicate = async (product) => {
    try {
      const copy = await duplicateWorkshopProduct(product.id);
      navigate(`/pcp-eb/oficina/${copy.id}`);
    } catch (requestError) {
      setNotice({ variant: "error", text: workshopError(requestError, "Não foi possível duplicar a criação.") });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteWorkshopProduct(pendingDelete.id);
      setSelected((current) => current.filter((id) => id !== pendingDelete.id));
      setPendingDelete(null);
      setNotice({ variant: "success", text: "Criação excluída." });
      load();
    } catch (requestError) {
      setNotice({ variant: "error", text: workshopError(requestError, "Não foi possível excluir a criação.") });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="page-stack pcp-bi pcp-oficina">
      <PcpShell contextLabel="Oficina" />
      <div className="pcp-oficina__scroll">
        <header className="pcp-oficina__header">
          <div>
            <h1>Oficina</h1>
            <p>Monte produtos novos e veja o custo antes de decidir.</p>
            <p className="pcp-oficina__note">Rascunhos da Oficina não alteram o Everest nem o planejamento de produção.</p>
            {sample ? <p className="pcp-oficina__sample" role="status">Dados de exemplo</p> : null}
          </div>
          <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" />
            Novo produto
          </button>
        </header>
        <div className="pcp-oficina__toolbar">
          <label htmlFor="workshop-search">Buscar criação
            <input id="workshop-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome do produto" />
          </label>
          <label htmlFor="workshop-sort">Ordenar
            <select id="workshop-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="updated">Última alteração</option>
              <option value="name">Nome</option>
            </select>
          </label>
          <button
            type="button"
            className="pcp-oficina__button"
            disabled={selected.length < 2 || selected.length > 3}
            onClick={() => navigate(`/pcp-eb/oficina/comparar?ids=${selected.join(",")}`)}
          >
            Comparar ({selected.length})
          </button>
          {selected.length === 3 ? <p>Compare até 3 produtos por vez.</p> : null}
        </div>
        {loading ? <p className="pcp-oficina__status">Carregando criações...</p> : null}
        {error ? <p className="pcp-oficina__alert" role="alert">{error} <button type="button" onClick={load}>Tentar novamente</button></p> : null}
        {!loading && !error && products.length === 0 && !search.trim() ? (
          <div className="pcp-oficina__empty">
            <p>Nenhum produto montado ainda.</p>
            <p>Crie um produto novo para calcular o custo e avaliar a viabilidade.</p>
            <button type="button" className="pcp-oficina__button pcp-oficina__button--primary" onClick={() => setCreating(true)}>Novo produto</button>
          </div>
        ) : null}
        {!loading && !error && products.length === 0 && search.trim() ? (
          <p className="pcp-oficina__empty">Nenhuma criação encontrada para "{search.trim()}".</p>
        ) : null}
        {!loading && products.length > 0 ? (
          <div className="pcp-oficina__table-wrap">
            <table className="pcp-oficina__table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Comparar</span></th>
                  <th scope="col">Produto</th>
                  <th scope="col">Custo por unidade</th>
                  <th scope="col">Itens</th>
                  <th scope="col">Última alteração</th>
                  <th scope="col">Alterado por</th>
                  <th scope="col">Ações</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td data-label="Comparar">
                      <input
                        type="checkbox"
                        aria-label={`Selecionar ${product.name} para comparar`}
                        checked={selected.includes(product.id)}
                        disabled={!selected.includes(product.id) && selected.length >= 3}
                        onChange={() => toggle(product.id)}
                      />
                    </td>
                    <td data-label="Produto"><strong>{product.name}</strong></td>
                    <td data-label="Custo por unidade" className="pcp-oficina__num">
                      {formatMoney(product.unitCost || 0)}
                      <span> por {product.yieldUnit}</span>
                      {product.partial ? <em className="pcp-oficina__tag">parcial</em> : null}
                      {product.partial ? <span className="sr-only">{partialCostLabel(product.missingCount)}</span> : null}
                    </td>
                    <td data-label="Itens" className="pcp-oficina__num">{product.itemCount}</td>
                    <td data-label="Última alteração">{formatCostDate(product.updatedAt)}</td>
                    <td data-label="Alterado por">{product.updatedByName || "—"}</td>
                    <td data-label="Ações" className="pcp-oficina__actions">
                      <Link to={`/pcp-eb/oficina/${product.id}`}>Abrir</Link>
                      <button type="button" onClick={() => duplicate(product)}><Copy size={14} aria-hidden="true" />Duplicar</button>
                      <button type="button" className="is-danger" onClick={() => setPendingDelete(product)}><Trash2 size={14} aria-hidden="true" />Excluir</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
      {creating ? <NewProductDialog onClose={closeCreate} onCreate={start} /> : null}
      {pendingDelete ? (
        <AccessibleDialog labelId="workshop-delete-title" onClose={closeDelete}>
          <h2 id="workshop-delete-title">Excluir criação</h2>
          <p>Excluir a criação "{pendingDelete.name}"? Essa ação não pode ser desfeita.</p>
          <div className="pcp-oficina__dialog-actions">
            <button type="button" className="pcp-oficina__button" onClick={() => setPendingDelete(null)} disabled={deleting}>Cancelar</button>
            <button type="button" className="pcp-oficina__button pcp-oficina__button--danger" onClick={confirmDelete} disabled={deleting}>{deleting ? "Excluindo..." : "Excluir"}</button>
          </div>
        </AccessibleDialog>
      ) : null}
      {notice ? <SystemNotification variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</SystemNotification> : null}
    </section>
  );
}

export default PcpWorkshop;
