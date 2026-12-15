export const sacStatusLabels = {
  RASCUNHO: "Rascunho",
  PENDENTE_AUDITORIA: "Pendente de auditoria",
  DEVOLVIDA: "Devolvida",
  AUDITADA: "Auditada"
};

export const sacHistoryLabels = {
  CRIADA: "Reclamação criada",
  EDITADA: "Dados atualizados",
  ENVIADA: "Enviada para auditoria",
  DEVOLVIDA: "Devolvida para correção",
  REENVIADA: "Reenviada para auditoria",
  AUDITADA: "Auditoria concluída",
  REAUDITADA: "Auditoria corrigida"
};

export const sacOptionCategories = [
  ["PROBLEM_TYPE", "Tipos de problema"],
  ["LOCATION", "Locais"],
  ["OCCURRENCE_STATUS", "Status da ocorrência"],
  ["COMPLAINT_TYPE", "Tipos de reclamação"]
];

export const SAC_NO_RESPONSIBLE_STORE = "none";

export function sacResponsibleStoreLabel(item) {
  if (!item) return "—";
  if (item.noResponsibleStore) return "Nenhuma loja responsável";
  return item.offenderStore?.label || item.suggestedOriginStore?.label || "—";
}

export function formatSacDate(value) {
  if (!value) return "—";
  const [year, month, day] = String(value).slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

export function formatSacDateTime(value) {
  return value ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "—";
}
