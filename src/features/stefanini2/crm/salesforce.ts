/**
 * Envio de oportunidades ao Salesforce (desacoplado).
 * Regras: só depois do GO, só oportunidade aberta ou ganha, nunca duas vezes (guarda o id externo
 * e o servidor confere se já existe antes de criar). Se o Salesforce estiver fora, fica "erro" e o CRM segue.
 */
import { supabase } from "@/lib/supabase";
import { isCloud } from "@/lib/storage";
import { clientName, type Deal } from "./model";
import type { CrmStore } from "./store";

export function salesforceBlock(d: Deal): string | null {
  if (d.status !== "go" || !d.opp) return "Só oportunidades com GO vão para o Salesforce.";
  if (d.opp.encerramento && d.opp.encerramento.resultado !== "ganha") return "Oportunidade encerrada como perdida/NO GO não é enviada.";
  if (d.opp.salesforce?.externalId) return "Já está no Salesforce.";
  if (!isCloud()) return "Disponível só para contas na nuvem do Olimpo.";
  return null;
}

export async function sendToSalesforce(store: CrmStore, d: Deal) {
  const block = salesforceBlock(d);
  if (block || !d.opp) return block;
  const prev = d.opp.salesforce ?? { status: "aguardando" as const, tentativas: 0 };
  const tentativas = prev.tentativas + 1;
  store.setSalesforce(d.id, { ...prev, status: "enviando", tentativas });
  try {
    const { data } = await supabase.auth.getSession();
    const r = await fetch("/api/crm/salesforce", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      body: JSON.stringify({
        olimpoId: d.id,
        nome: d.opp.nome || d.nome,
        estagio: d.opp.estagio,
        fechamento: d.opp.fechamentoPrevisto,
        valor: d.opp.valor,
        cliente: clientName(store.clients.find((c) => c.id === d.clientId)),
        descricao: [d.edital && `Edital: ${d.edital}`, d.orgao && `Órgão: ${d.orgao}`, d.descricao].filter(Boolean).join("\n"),
      }),
    });
    const j = (await r.json().catch(() => ({}))) as { status?: "criada" | "ja_existia"; id?: string; url?: string; erro?: string; code?: string };
    if (r.ok && j.id) {
      store.setSalesforce(d.id, { status: j.status ?? "criada", externalId: j.id, url: j.url, tentativas, at: new Date().toISOString() }, j.status === "ja_existia" ? `Salesforce: já existia (${j.id}), vinculada` : `Salesforce: oportunidade criada (${j.id})`);
      return null;
    }
    const status = j.code === "not_configured" ? "nao_configurado" : "erro";
    store.setSalesforce(d.id, { ...prev, status, tentativas, ultimoErro: j.erro ?? `HTTP ${r.status}`, at: new Date().toISOString() });
    return j.erro ?? "Falhou.";
  } catch {
    store.setSalesforce(d.id, { ...prev, status: "erro", tentativas, ultimoErro: "Sem conexão com o servidor.", at: new Date().toISOString() });
    return "Sem conexão com o servidor.";
  }
}

export const SF_LABEL: Record<string, string> = {
  aguardando: "Aguardando envio",
  enviando: "Enviando…",
  criada: "Criada no Salesforce",
  ja_existia: "Vinculada (já existia)",
  erro: "Erro no envio",
  nao_configurado: "Integração não configurada",
};
