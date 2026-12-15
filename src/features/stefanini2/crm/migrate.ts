/**
 * Traz os dados da V1 do Stefanini 2 (fluxo de 9 blocos) para o CRM.
 * Projetos e oportunidades da V1 viram UM negócio só: a oportunidade nascida de um projeto
 * se junta ao projeto de origem (sem duplicar). As chaves antigas não são apagadas.
 */
import { DEFAULT_STAGES, emptyClient, emptyContact, emptyDeal, nowIso, parseMoney, today, uid, yearOf, type Client, type Contact, type Deal, type LogEntry } from "./model";

type V = Record<string, string>;
interface V1Client { id: number; name: string; sector: "publico" | "privado"; info: V; contracts?: { objeto: string; fornecedor: string; valor: string; ano: string; fonte: string }[]; createdAt: string }
interface V1Contact { id: number; clientId: number; name: string; cargo: string; area: string; role: string; reportsTo?: number; email: string; phone: string; notes: string }
interface V1Project { id: number; clientId: number; name: string; info: V; qualified?: { vira: boolean; motivo: string; at: string }; contactIds: number[]; createdAt: string }
interface V1Opp { id: number; clientId: number; projectId?: number; title: string; info: V; stage: number; final?: { kind: string; motivo: string; detalhe: string; at: string }; createdAt: string }

const ROLE: Record<string, string> = { Compras: "Comprador", Usuário: "Operacional", Bloqueador: "Influenciador" };
const STAGE_OF = (n: number) => (n >= 8 ? "negociacao" : n === 7 ? "proposta" : "qualificacao");

export function migrateV1(v1: { clients: V1Client[]; contacts: V1Contact[]; projects: V1Project[]; opps: V1Opp[] }, me: string) {
  if (!Array.isArray(v1.clients) || !v1.clients.length) return null;
  const cid = new Map<number, string>();
  const clients: Client[] = v1.clients.map((c) => {
    const n = { ...emptyClient(me), sector: c.sector === "privado" ? "privado" : "publico" } as Client;
    cid.set(c.id, n.id);
    const i = c.info ?? {};
    const dt = (c.createdAt || today()).slice(0, 10);
    return {
      ...n,
      nome: c.name || "Sem nome",
      cnpj: i.cnpj ?? "",
      site: i.site ?? "",
      esfera: i.esfera ?? "",
      tipoInstituicao: i.natureza ?? "",
      dataEntrada: dt,
      anoEntrada: yearOf(dt) ?? new Date().getFullYear(),
      obs: [i.faz, i.segmento && `Segmento: ${i.segmento}`].filter(Boolean).join("\n"),
      estrategia: [i.relevante, i.historico, i.sinais && `Sinais: ${i.sinais}`, i.pdtiIniciativas && `PDTI: ${i.pdtiIniciativas}`].filter(Boolean).join("\n\n"),
      contratacoes: (c.contracts ?? []).map((x) => ({ id: uid(), objeto: x.objeto, fornecedor: x.fornecedor, valor: parseMoney(x.valor ?? ""), ano: x.ano, fonte: x.fonte })),
    };
  });
  const pid = new Map<number, string>();
  const contacts: Contact[] = (v1.contacts ?? [])
    .filter((c) => cid.has(c.clientId))
    .map((c) => {
      const n = emptyContact(cid.get(c.clientId)!);
      pid.set(c.id, n.id);
      return { ...n, nome: c.name || "Sem nome", cargo: c.cargo, departamento: c.area, email: c.email, telefone: c.phone, obs: c.notes, classificacoes: c.role ? [ROLE[c.role] ?? c.role] : [] };
    });
  for (const c of contacts) {
    const old = (v1.contacts ?? []).find((x) => pid.get(x.id) === c.id);
    if (old?.reportsTo && pid.has(old.reportsTo)) c.superiorId = pid.get(old.reportsTo);
  }

  const did = new Map<number, Deal>();
  const deals: Deal[] = [];
  for (const p of v1.projects ?? []) {
    if (!cid.has(p.clientId)) continue;
    const c = clients.find((x) => x.id === cid.get(p.clientId))!;
    const i = p.info ?? {};
    const dt = (p.createdAt || today()).slice(0, 10);
    const d: Deal = {
      ...emptyDeal(c.id, me, c.sector),
      nome: p.name || "Sem nome",
      descricao: [i.oQue, i.escopo && `Escopo: ${i.escopo}`].filter(Boolean).join("\n\n"),
      tema: i.stack ?? "",
      prazo: i.prazo ?? "",
      origem: i.origem ?? "",
      obs: i.q_obs ?? "",
      dataEntrada: dt,
      anoEntrada: yearOf(dt) ?? new Date().getFullYear(),
      contatoIds: (p.contactIds ?? []).map((x) => pid.get(x)!).filter(Boolean),
    };
    if (p.qualified) {
      const at = p.qualified.at.slice(0, 10);
      const r = p.qualified.vira ? "go" : "nogo";
      d.status = r;
      d.dataDecisao = at;
      d.anoDecisao = yearOf(at) ?? d.anoEntrada;
      d.decisoes = [{ id: uid(), resultado: r, data: at, ano: d.anoDecisao, responsavel: me, justificativa: p.qualified.motivo || "Qualificação da V1", at: nowIso() }];
      if (r === "go") {
        d.dataConversao = at;
        d.anoConversao = d.anoDecisao;
        d.opp = { nome: d.nome, valor: parseMoney(i.orcamento ?? ""), responsavel: me, estagio: DEFAULT_STAGES[0].id, dataCriacao: at, fechamentoPrevisto: "", obs: "", salesforce: { status: "aguardando", tentativas: 0 } };
      }
    }
    did.set(p.id, d);
    deals.push(d);
  }
  for (const o of v1.opps ?? []) {
    if (!cid.has(o.clientId)) continue;
    const i = o.info ?? {};
    let d = o.projectId != null ? did.get(o.projectId) : undefined;
    const created = (o.createdAt || today()).slice(0, 10);
    if (!d) {
      // oportunidade direta do cliente na V1: o projeto de origem é registrado junto, já com GO
      const c = clients.find((x) => x.id === cid.get(o.clientId))!;
      d = { ...emptyDeal(c.id, me, c.sector), nome: o.title || "Sem título", dataEntrada: created, anoEntrada: yearOf(created) ?? new Date().getFullYear() };
      d.decisoes = [{ id: uid(), resultado: "go", data: created, ano: d.anoEntrada, responsavel: me, justificativa: "Oportunidade direta do cliente (V1)", at: nowIso() }];
      deals.push(d);
    }
    d.status = "go";
    d.dataDecisao ??= created;
    d.anoDecisao ??= yearOf(created) ?? d.anoEntrada;
    d.dataConversao ??= created;
    d.anoConversao ??= d.anoDecisao;
    d.edital = i.edital ?? d.edital;
    d.opp = {
      nome: o.title || d.nome,
      valor: parseMoney(i.preco || i.valor || ""),
      responsavel: i.responsavel || me,
      estagio: STAGE_OF(o.stage),
      dataCriacao: d.dataConversao,
      fechamentoPrevisto: i.fechamentoPrevisto ?? "",
      obs: [i.proximoPasso && `Próximo passo: ${i.proximoPasso}`, i.estrategia].filter(Boolean).join("\n"),
      salesforce: { status: "aguardando", tentativas: 0 },
    };
    if (o.final) {
      const at = o.final.at.slice(0, 10);
      const res = o.final.kind === "ganha" ? "ganha" : o.final.kind === "perdida" ? "perdida" : "nogo";
      d.opp.encerramento = { resultado: res, data: at, ano: yearOf(at) ?? d.anoEntrada, motivo: [o.final.kind === "adiada" ? "Adiada/sem verba" : o.final.kind === "cancelada" ? "Cancelada" : "", o.final.motivo, o.final.detalhe].filter(Boolean).join(" · "), at: nowIso() };
    }
  }
  const log: LogEntry[] = clients.map((c) => ({ id: uid(), at: nowIso(), autor: me, tipo: "cliente", clientId: c.id, texto: "Trazido da V1 do Stefanini 2" }));
  return { clients, contacts, deals, log };
}
