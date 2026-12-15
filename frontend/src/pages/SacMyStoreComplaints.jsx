import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import AccessibleDialog from "../components/AccessibleDialog";
import SystemNotification from "../components/SystemNotification";
import { useAuth } from "../context/AuthContext";
import { formatSacDate, formatSacDateTime, sacStatusLabels } from "../utils/sac";

function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonthKey(monthKey, delta) {
  const [year, month] = monthKey.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return currentMonthKey(date);
}

function monthBounds(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    dateFrom: `${monthKey}-01`,
    dateTo: `${monthKey}-${String(lastDay).padStart(2, "0")}`
  };
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(year, month - 1, 1));
  return label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1);
}

function percentChange(current, previous) {
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function DetailDrawer({ item, loading, error, onClose }) {
  return (
    <AccessibleDialog labelId="sac-my-store-detail-title" className="sac-my-store-drawer" backdropClassName="sac-my-store-drawer__backdrop" onClose={onClose}>
      <div className="sac-my-store-drawer__header">
        <div>
          <div className="sac-detail__title-line">
            <h2 id="sac-my-store-detail-title">Detalhe da reclamação</h2>
            <span className="sac-status sac-status--auditada">{sacStatusLabels.AUDITADA}</span>
          </div>
          {item && <p>{item.customerName} · ocorrência em {formatSacDate(item.occurrenceDate)}</p>}
        </div>
        <button type="button" className="button button--ghost" onClick={onClose}><X size={17} />Fechar</button>
      </div>
      {loading && <div className="sac-loading">Carregando detalhe...</div>}
      {error && <SystemNotification variant="error">{error}</SystemNotification>}
      {!loading && item && (
        <div className="sac-detail__grid sac-my-store-drawer__grid">
          <div className="sac-detail__item"><span>Data da ocorrência</span><div>{formatSacDate(item.occurrenceDate)}</div></div>
          <div className="sac-detail__item"><span>Data da auditoria</span><div>{formatSacDateTime(item.auditedAt)}</div></div>
          <div className="sac-detail__item"><span>Tipo de reclamação</span><div>{item.complaintType?.label}</div></div>
          <div className="sac-detail__item"><span>Tipo de problema</span><div>{item.problemType?.label}</div></div>
          <div className="sac-detail__item"><span>Local</span><div>{item.location?.label}</div></div>
          <div className="sac-detail__item"><span>Cliente</span><div>{item.customerName}</div></div>
          <div className="sac-detail__item sac-detail__item--wide"><span>Relato</span><div>{item.complaintText}</div></div>
          <div className="sac-detail__item sac-detail__item--wide"><span>Ação tomada</span><div>{item.actionTaken}</div></div>
          <div className="sac-detail__item sac-detail__item--wide"><span>Resolução</span><div>{item.resolution || "—"}</div></div>
        </div>
      )}
    </AccessibleDialog>
  );
}

export default function SacMyStoreComplaints() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const maxMonth = currentMonthKey();
  const [monthKey, setMonthKey] = useState(maxMonth);
  const [complaintTypeId, setComplaintTypeId] = useState("");
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const query = useMemo(() => {
    const bounds = monthBounds(monthKey);
    return {
      dateFrom: bounds.dateFrom,
      dateTo: bounds.dateTo,
      ...(complaintTypeId ? { complaintTypeId } : {})
    };
  }, [monthKey, complaintTypeId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/sac/my-store/complaints", { params: query });
      setPayload(response.data);
      setNotice(null);
    } catch (error) {
      setPayload(null);
      setNotice({ variant: "error", text: error.response?.data?.error || "Não foi possível carregar as reclamações da loja." });
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!id) {
      setDetail(null);
      setDetailError(null);
      return undefined;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetailError(null);
    api.get(`/sac/my-store/complaints/${id}`)
      .then((response) => { if (!cancelled) setDetail(response.data); })
      .catch((error) => {
        if (!cancelled) {
          setDetail(null);
          setDetailError(error.response?.data?.error || "Não foi possível abrir o detalhe.");
        }
      })
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  const summary = payload?.summary;
  const storeName = payload?.store?.label || user?.productionStore?.displayName || "sua loja";
  const change = summary ? percentChange(summary.totalCurrentMonth, summary.totalPreviousMonth) : 0;
  const maxBar = Math.max(1, ...(summary?.last3Months || []).map((item) => item.total));
  const openDetail = (complaintId) => navigate(`/sac/minha-loja/${complaintId}`);
  const closeDetail = () => navigate("/sac/minha-loja");

  return (
    <section className="sac-page sac-my-store">
      <div className="sac-my-store__mobile-bar" aria-label="Resumo rápido">
        <strong>{storeName}</strong>
        <span>{formatMonthLabel(monthKey)}</span>
        <em>{summary ? `${summary.totalCurrentMonth} no mês` : "—"}</em>
      </div>

      <header className="sac-page__header">
        <div>
          <h1>Reclamações da minha loja</h1>
          <p>Visão da unidade <strong>{storeName}</strong>.</p>
          <p className="sac-my-store__notice">Aqui aparecem apenas reclamações já auditadas em que sua loja foi indicada como responsável. Os dados do cliente são mascarados e as observações internas da auditoria não são exibidas.</p>
        </div>
        <div className="sac-month-nav" aria-label="Navegador de mês">
          <button type="button" aria-label="Mês anterior" onClick={() => setMonthKey((value) => shiftMonthKey(value, -1))}><ChevronLeft size={18} /></button>
          <strong>{formatMonthLabel(monthKey)}</strong>
          <button type="button" aria-label="Próximo mês" disabled={monthKey >= maxMonth} onClick={() => setMonthKey((value) => shiftMonthKey(value, 1))}><ChevronRight size={18} /></button>
        </div>
      </header>

      {notice && <SystemNotification variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</SystemNotification>}

      <div className="sac-my-store__summary">
        <article className="sac-my-store-card">
          <span>Total do mês</span>
          <strong>{loading ? "…" : summary?.totalCurrentMonth ?? 0}</strong>
          <small>{change === 0 ? "Igual ao mês anterior" : `${change > 0 ? "+" : ""}${change}% vs mês anterior (${summary?.totalPreviousMonth ?? 0})`}</small>
        </article>
        <article className="sac-my-store-card">
          <span>Últimos 3 meses</span>
          <div className="sac-my-store-bars" role="img" aria-label="Contagem dos últimos 3 meses">
            {(summary?.last3Months || []).map((item) => (
              <div key={item.month} className="sac-my-store-bars__item">
                <div className="sac-my-store-bars__track"><span style={{ height: `${(item.total / maxBar) * 100}%` }} /></div>
                <strong>{item.total}</strong>
                <small>{item.label}</small>
              </div>
            ))}
            {!summary?.last3Months?.length && !loading && <p>Sem dados.</p>}
          </div>
        </article>
        <article className="sac-my-store-card">
          <span>Principais tipos de reclamação</span>
          <ul>{(summary?.byComplaintType || []).slice(0, 4).map((item) => <li key={item.id}><span>{item.label}</span><strong>{item.total}</strong></li>)}{!summary?.byComplaintType?.length && !loading && <li className="is-empty">Nenhum tipo neste mês</li>}</ul>
        </article>
        <article className="sac-my-store-card">
          <span>Principais tipos de problema</span>
          <ul>{(summary?.byProblemType || []).slice(0, 4).map((item) => <li key={item.id}><span>{item.label}</span><strong>{item.total}</strong></li>)}{!summary?.byProblemType?.length && !loading && <li className="is-empty">Nenhum problema neste mês</li>}</ul>
        </article>
      </div>

      <div className="sac-my-store__filters">
        <label>
          <span>Tipo de reclamação</span>
          <select value={complaintTypeId} onChange={(event) => setComplaintTypeId(event.target.value)}>
            <option value="">Todos ({summary?.totalCurrentMonth ?? 0})</option>
            {(summary?.byComplaintType || []).map((item) => <option key={item.id} value={item.id}>{item.label} ({item.total})</option>)}
          </select>
        </label>
        <span className="sac-list-meta">{loading ? "Consultando..." : `${payload?.items?.length || 0} ${(payload?.items?.length || 0) === 1 ? "reclamação" : "reclamações"}`}</span>
      </div>

      <div className="faq-table-wrap sac-table-wrap">
        <table className="faq-table forms-responsive-table sac-table sac-my-store-table">
          <thead>
            <tr>
              <th>Ocorrência</th>
              <th>Reclamação</th>
              <th>Problema</th>
              <th>Local</th>
              <th>Relato</th>
              <th className="faq-table-actions-heading">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td className="faq-table-empty" colSpan="6">Carregando reclamações...</td></tr>
            ) : !payload?.items?.length ? (
              <tr><td className="faq-table-empty" colSpan="6">Nenhuma reclamação auditada para sua loja neste mês</td></tr>
            ) : payload.items.map((item) => (
              <tr key={item.id} className="sac-my-store-table__row" onClick={() => openDetail(item.id)}>
                <td data-label="Ocorrência" className="forms-responsive-table__title">
                  <strong className="sac-my-store-table__nowrap">{formatSacDate(item.occurrenceDate)}</strong>
                </td>
                <td data-label="Reclamação"><strong className="sac-my-store-table__nowrap">{item.complaintType?.label}</strong></td>
                <td data-label="Problema"><span className="sac-my-store-table__nowrap">{item.problemType?.label}</span></td>
                <td data-label="Local"><span className="sac-my-store-table__nowrap">{item.location?.label}</span></td>
                <td data-label="Relato"><span className="sac-my-store-table__nowrap">{item.complaintText}</span></td>
                <td data-label="Ações" className="forms-responsive-table__actions" onClick={(event) => event.stopPropagation()}>
                  <div className="faq-table-actions">
                    <button type="button" aria-label="Ver detalhes" title="Ver detalhes" onClick={() => openDetail(item.id)}><Eye size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {id && <DetailDrawer item={detail} loading={detailLoading} error={detailError} onClose={closeDetail} />}
    </section>
  );
}
