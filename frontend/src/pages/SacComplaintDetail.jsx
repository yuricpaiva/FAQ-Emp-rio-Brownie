import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import SystemNotification, { useSystemNotification } from "../components/SystemNotification";
import { useAuth } from "../context/AuthContext";
import { formatSacDate, formatSacDateTime, sacHistoryLabels, sacResponsibleStoreLabel, sacStatusLabels } from "../utils/sac";

function DataItem({ label, children, wide = false }) { return <div className={`sac-detail__item ${wide ? "sac-detail__item--wide" : ""}`}><span>{label}</span><div>{children || "—"}</div></div>; }

export default function SacComplaintDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { confirm } = useSystemNotification();
  const [item, setItem] = useState(null);
  const [options, setOptions] = useState({});
  const [capabilities, setCapabilities] = useState({});
  const [auditNavigation, setAuditNavigation] = useState(null);
  const [offenderStoreId, setOffenderStoreId] = useState("");
  const [noResponsibleStore, setNoResponsibleStore] = useState(false);
  const [auditNote, setAuditNote] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(location.state?.message ? { variant: "success", text: location.state.message } : null);

  const load = useCallback(async () => {
    try {
      const [itemResponse, optionResponse, capabilityResponse] = await Promise.all([api.get(`/sac/complaints/${id}`), api.get("/sac/options"), api.get("/sac/capabilities")]);
      setItem(itemResponse.data); setOptions(optionResponse.data); setCapabilities(capabilityResponse.data);
      const none = Boolean(itemResponse.data.noResponsibleStore);
      setNoResponsibleStore(none);
      setOffenderStoreId(none ? "" : String(itemResponse.data.offenderStoreId || itemResponse.data.suggestedOriginStoreId || ""));
      if (capabilityResponse.data.canAudit && itemResponse.data.workflowStatus === "PENDENTE_AUDITORIA") {
        const queueResponse = await api.get(`/sac/complaints/${id}/audit-navigation`);
        setAuditNavigation(queueResponse.data);
      } else setAuditNavigation(null);
    } catch (error) { setNotice({ variant: "error", text: error.response?.data?.error || "Não foi possível carregar a reclamação." }); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (type) => {
    setSaving(true); setNotice(null);
    try {
      if (type === "audit") {
        if (!noResponsibleStore && !offenderStoreId) {
          setNotice({ variant: "error", text: "Selecione uma loja responsável ou marque “Nenhuma loja responsável”." });
          return;
        }
        if (noResponsibleStore && offenderStoreId) {
          setNotice({ variant: "error", text: "Escolha uma loja responsável ou marque “Nenhuma loja responsável”, não os dois." });
          return;
        }
        await api.post(`/sac/complaints/${id}/audit`, {
          offenderStoreId: noResponsibleStore ? null : Number(offenderStoreId),
          noResponsibleStore,
          reason: auditNote
        });
      } else await api.post(`/sac/complaints/${id}/return`, { reason: returnReason });
      const isCorrection = type === "audit" && item.workflowStatus === "AUDITADA";
      const successText = type === "audit"
        ? (isCorrection ? "Auditoria corrigida." : "Auditoria concluída.")
        : "Reclamação devolvida para correção.";
      setNotice({ variant: "success", text: successText });
      setAuditNote(""); setReturnReason("");
      if (!isCorrection && auditNavigation?.next?.id && Number(auditNavigation.next.id) !== Number(id)) {
        navigate(`/sac/reclamacoes/${auditNavigation.next.id}`, { replace: true });
      } else await load();
    } catch (error) { setNotice({ variant: "error", text: error.response?.data?.error || "Não foi possível concluir a ação." }); }
    finally { setSaving(false); }
  };

  const remove = async () => {
    const isPending = item.workflowStatus === "PENDENTE_AUDITORIA";
    const accepted = await confirm(`${isPending ? "A reclamação pendente" : "O rascunho"} de ${item.customerName} e todo o seu histórico serão excluídos definitivamente.`, { title: isPending ? "Excluir reclamação pendente?" : "Excluir rascunho?", confirmLabel: "Excluir definitivamente" });
    if (!accepted) return;
    setSaving(true); setNotice(null);
    try {
      await api.delete(`/sac/complaints/${id}`);
      navigate("/sac/reclamacoes", { replace: true, state: { message: isPending ? "Reclamação pendente excluída." : "Rascunho excluído." } });
    } catch (error) { setNotice({ variant: "error", text: error.response?.data?.error || "Não foi possível excluir a reclamação." }); }
    finally { setSaving(false); }
  };

  if (!item) return <section className="sac-page">{notice ? <SystemNotification variant={notice.variant}>{notice.text}</SystemNotification> : <div className="sac-loading">Carregando reclamação...</div>}</section>;
  const canEdit = capabilities.canManage || capabilities.canAudit || (item.createdBy.id === user?.id && ["RASCUNHO", "PENDENTE_AUDITORIA", "DEVOLVIDA"].includes(item.workflowStatus));
  const canDelete = ["RASCUNHO", "PENDENTE_AUDITORIA"].includes(item.workflowStatus) && (capabilities.canManage || item.createdBy.id === user?.id);
  const isPendingAudit = item.workflowStatus === "PENDENTE_AUDITORIA";
  const canCorrectAudit = capabilities.canAudit && item.workflowStatus === "AUDITADA";
  const showAuditBlock = capabilities.canAudit && (isPendingAudit || canCorrectAudit);
  return <section className="sac-page sac-detail">
    <header className="sac-page__header"><div><div className="sac-detail__title-line"><h1>{item.customerName}</h1><span className={`sac-status sac-status--${item.workflowStatus.toLowerCase()}`}>{sacStatusLabels[item.workflowStatus]}</span></div><p>Ocorrência de {formatSacDate(item.occurrenceDate)} · cadastrada por {item.createdBy.name}</p></div><div className="sac-page__header-actions">{canEdit && <Link className="button" to={`/sac/reclamacoes/${id}/editar`}><Pencil size={17} />Editar</Link>}{canDelete && <button type="button" className="button button--danger" onClick={remove} disabled={saving}><Trash2 size={17} />Excluir</button>}<Link className="button button--ghost" to="/sac/reclamacoes"><ArrowLeft size={17} />Voltar</Link></div></header>
    {notice && <SystemNotification variant={notice.variant} onDismiss={() => setNotice(null)}>{notice.text}</SystemNotification>}
    {capabilities.canAudit && auditNavigation?.total > 0 && <nav className="sac-audit-navigation" aria-label="Navegação entre reclamações pendentes"><Link className={!auditNavigation.previous ? "is-disabled" : ""} aria-disabled={!auditNavigation.previous} to={auditNavigation.previous ? `/sac/reclamacoes/${auditNavigation.previous.id}` : "#"}><ChevronLeft size={18} /><span><small>Anterior pendente</small><strong>{auditNavigation.previous?.customerName || "Nenhuma"}</strong></span></Link><div><strong>{auditNavigation.position}</strong><span>de {auditNavigation.total} pendentes</span></div><Link className={!auditNavigation.next ? "is-disabled" : ""} aria-disabled={!auditNavigation.next} to={auditNavigation.next ? `/sac/reclamacoes/${auditNavigation.next.id}` : "#"}><span><small>Próxima pendente</small><strong>{auditNavigation.next?.customerName || "Nenhuma"}</strong></span><ChevronRight size={18} /></Link></nav>}
    <section className="sac-detail__section"><h2>Dados da ocorrência</h2><div className="sac-detail__grid"><DataItem label="Nome do cliente">{item.customerName}</DataItem><DataItem label="Data">{formatSacDate(item.occurrenceDate)}</DataItem><DataItem label="Tipo de problema">{item.problemType.label}</DataItem><DataItem label="Local">{item.location.label}</DataItem><DataItem label="Loja da compra">{item.purchaseStore.label}</DataItem><DataItem label="Loja origem sugerida">{item.suggestedOriginStore.label}</DataItem><DataItem label="Loja responsável confirmada">{sacResponsibleStoreLabel(item)}</DataItem><DataItem label="Status da ocorrência">{item.occurrenceStatus.label}</DataItem><DataItem label="Tipo de reclamação">{item.complaintType.label}</DataItem><DataItem label="Responsável pela tratativa">{item.treatmentOwner}</DataItem><DataItem label="Reclamação" wide>{item.complaintText}</DataItem><DataItem label="Ação realizada" wide>{item.actionTaken}</DataItem><DataItem label="Observação" wide>{item.observation}</DataItem><DataItem label="Resolução" wide>{item.resolution}</DataItem></div></section>
    {showAuditBlock && <section className="sac-audit"><div className="sac-audit__heading"><div><h2>{canCorrectAudit ? "Corrigir auditoria" : "Auditar reclamação"}</h2><p>{canCorrectAudit ? "Atualize a loja responsável confirmada sem reabrir a reclamação." : "Confirme a loja responsável ou devolva o registro com uma orientação clara."}</p></div></div><div className={`sac-audit__columns${canCorrectAudit ? " sac-audit__columns--single" : ""}`}><form onSubmit={(event) => { event.preventDefault(); act("audit"); }}><h3>{canCorrectAudit ? "Corrigir loja responsável" : "Concluir auditoria"}</h3><label><span>Loja responsável</span><select value={offenderStoreId} onChange={(event) => { setOffenderStoreId(event.target.value); if (event.target.value) setNoResponsibleStore(false); }} disabled={noResponsibleStore}><option value="">Selecione</option>{(options.STORE || []).map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label><label className="sac-audit__checkbox"><input type="checkbox" checked={noResponsibleStore} onChange={(event) => { setNoResponsibleStore(event.target.checked); if (event.target.checked) setOffenderStoreId(""); }} /><span>Nenhuma loja responsável</span></label><label><span>Nota da auditoria</span><textarea rows="3" value={auditNote} onChange={(event) => setAuditNote(event.target.value)} placeholder="Opcional" /></label><button className="button" disabled={saving || (!noResponsibleStore && !offenderStoreId)}><CheckCircle2 size={17} />{canCorrectAudit ? "Salvar correção" : "Confirmar loja responsável"}</button></form>{isPendingAudit && <form onSubmit={(event) => { event.preventDefault(); act("return"); }}><h3>Devolver para correção</h3><label><span>Motivo da devolução *</span><textarea rows="5" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} placeholder="Explique o que precisa ser corrigido." required /></label><button className="button button--ghost sac-return-button" disabled={saving}><RotateCcw size={17} />Devolver reclamação</button></form>}</div></section>}
    <section className="sac-detail__section"><h2>Histórico</h2><ol className="sac-timeline">{item.history.map((entry) => <li key={entry.id}><span className="sac-timeline__marker" /><div><strong>{sacHistoryLabels[entry.action] || entry.action}</strong><p>{entry.actor.name} · {formatSacDateTime(entry.createdAt)}</p>{entry.reason && <blockquote>{entry.reason}</blockquote>}{Object.keys(entry.changes || {}).length > 0 && entry.action === "EDITADA" && <small>{Object.keys(entry.changes).length} campo{Object.keys(entry.changes).length === 1 ? "" : "s"} alterado{Object.keys(entry.changes).length === 1 ? "" : "s"}</small>}</div></li>)}</ol></section>
  </section>;
}
