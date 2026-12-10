import { ChevronLeft, ChevronRight, History, Info } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import AccessibleDialog from "./AccessibleDialog";
import { getPurchaseOrderEditHistory } from "../services/purchaseOrderService";
import { formatDate } from "../utils/purchaseOrders";

const CHANGE_TYPE_LABELS = {
  field: "Campo",
  item_added: "Produto adicionado",
  item_removed: "Produto removido",
  item_changed: "Produto alterado",
  addition_added: "Acréscimo adicionado",
  addition_removed: "Acréscimo removido",
};

function ChangeRow({ change }) {
  if (change.type === "field") {
    return (
      <li className="purchase-edit-history__change">
        <span className="purchase-edit-history__change-type">{CHANGE_TYPE_LABELS.field}</span>
        <div>
          <strong>{change.label}</strong>
          <p>
            <span>{change.from}</span>
            <span aria-hidden="true">→</span>
            <span>{change.to}</span>
          </p>
        </div>
      </li>
    );
  }

  if (change.type === "item_changed") {
    return (
      <li className="purchase-edit-history__change">
        <span className="purchase-edit-history__change-type">{CHANGE_TYPE_LABELS.item_changed}</span>
        <div>
          <strong>{change.label}</strong>
          <ul className="purchase-edit-history__nested">
            {(change.fields || []).map((field) => (
              <li key={`${change.label}-${field.label}`}>
                <span>{field.label}</span>
                <p>
                  <span>{field.from}</span>
                  <span aria-hidden="true">→</span>
                  <span>{field.to}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </li>
    );
  }

  return (
    <li className="purchase-edit-history__change">
      <span className="purchase-edit-history__change-type">{CHANGE_TYPE_LABELS[change.type] || "Alteração"}</span>
      <div>
        <strong>{change.label}</strong>
        {change.detail ? <p>{change.detail}</p> : null}
      </div>
    </li>
  );
}

export default function PurchaseOrderEditHistoryModal({ orderId, orderNumber, open, onClose }) {
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [entries, setEntries] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 8, total: 0, totalPages: 1, hasPrevious: false, hasNext: false });

  const load = useCallback((nextPage = 1) => {
    if (!orderId) return;
    setLoading(true);
    setError("");
    getPurchaseOrderEditHistory(orderId, { page: nextPage, pageSize: 8 })
      .then((result) => {
        setEntries(result.entries || []);
        setPagination(result.pagination || { page: nextPage, pageSize: 8, total: 0, totalPages: 1, hasPrevious: false, hasNext: false });
        setPage(result.pagination?.page || nextPage);
      })
      .catch(() => setError("Não foi possível carregar o histórico de edição."))
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => {
    if (!open) return;
    setPage(1);
    load(1);
  }, [open, load]);

  if (!open) return null;

  return (
    <AccessibleDialog
      className="modal-card--wide purchase-edit-history-dialog"
      backdropClassName="purchase-edit-history-backdrop"
      labelId="purchase-edit-history-title"
      onClose={onClose}
    >
      <div className="modal-card__header">
        <div>
          <h3 id="purchase-edit-history-title">Histórico de edição</h3>
          <p>Alterações registradas no pedido {orderNumber}.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar histórico">×</button>
      </div>

      <div className="purchase-edit-history">
        {loading && (
          <div className="purchase-edit-history__state" aria-busy="true">
            <History size={18} aria-hidden="true" />
            <span>Carregando histórico...</span>
          </div>
        )}

        {!loading && error && (
          <div className="purchase-edit-history__state purchase-edit-history__state--error">
            <strong>Falha ao carregar</strong>
            <p>{error}</p>
            <button className="purchase-button" type="button" onClick={() => load(page)}>Tentar novamente</button>
          </div>
        )}

        {!loading && !error && pagination.total === 0 && (
          <div className="purchase-edit-history__state">
            <Info size={18} aria-hidden="true" />
            <strong>Nenhuma edição registrada</strong>
            <p>Este pedido ainda não foi alterado depois da criação.</p>
          </div>
        )}

        {!loading && !error && entries.length > 0 && (
          <ol className="purchase-edit-history__list">
            {entries.map((entry) => (
              <li key={entry.id} className="purchase-edit-history__entry">
                <header>
                  <div>
                    <strong>{entry.actor?.name || "Usuário"}</strong>
                    <span>{formatDate(entry.createdAt, true)}</span>
                  </div>
                  <small>{entry.changes?.length || 0} alteração{(entry.changes?.length || 0) === 1 ? "" : "ões"}</small>
                </header>
                {entry.summary?.length > 0 && (
                  <ul className="purchase-edit-history__summary">
                    {entry.summary.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                )}
                <ul className="purchase-edit-history__changes">
                  {(entry.changes || []).map((change, index) => (
                    <ChangeRow key={`${entry.id}-${change.type}-${change.label}-${index}`} change={change} />
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      {!loading && !error && pagination.total > 0 && (
        <nav className="purchase-edit-history__pagination" aria-label="Paginação do histórico">
          <button
            type="button"
            className="purchase-button"
            onClick={() => load(page - 1)}
            disabled={!pagination.hasPrevious}
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Anterior
          </button>
          <span>
            Página {pagination.page} de {pagination.totalPages}
            <small>{pagination.total} registro{pagination.total === 1 ? "" : "s"}</small>
          </span>
          <button
            type="button"
            className="purchase-button"
            onClick={() => load(page + 1)}
            disabled={!pagination.hasNext}
          >
            Próxima
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </AccessibleDialog>
  );
}
