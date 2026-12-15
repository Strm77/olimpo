/**
 * Stefanini 2 · CRM — estado, regras de negócio e integridade.
 * Tudo gravado com usePersisted (navegador ou nuvem, chaves "stefanini2:crm:*").
 */
import { useEffect, useMemo, useRef } from "react";
import { load, usePersisted } from "@/lib/storage";
import {
  DEFAULT_CONFIG, cnpjDigits, clientName, isOpportunity, nowIso, today, uid, yearOf,
  type Activity, type Analysis, type AnalysisResult, type Client, type CloseResult, type Contact, type CrmConfig,
  type Deal, type Doc, type Id, type LogEntry, type Opportunity, type SalesforceSync, type StageId,
} from "./model";
import { migrateV1 } from "./migrate";
import { emptyPlan3, unifyStefanini, type Plan3 } from "./unify";

export type Result = string | null; // mensagem de erro (null = deu certo)

/**
 * ns "stefanini2": menu Stefanini 2. ns "stefanini3": menu Stefanini 3 (unificado), que na
 * primeira abertura junta uma cópia dos dados do Stefanini 2 e do Stefanini (sem apagar nada lá).
 */
export type CrmNs = "stefanini2" | "stefanini3";
export function useCrmStore(userName: string, ns: CrmNs = "stefanini2") {
  const [clients, setClients] = usePersisted<Client[]>(`${ns}:crm:clientes`, []);
  const [contacts, setContacts] = usePersisted<Contact[]>(`${ns}:crm:contatos`, []);
  const [deals, setDeals] = usePersisted<Deal[]>(`${ns}:crm:negocios`, []);
  const [activities, setActivities] = usePersisted<Activity[]>(`${ns}:crm:atividades`, []);
  const [docs, setDocs] = usePersisted<Doc[]>(`${ns}:crm:documentos`, []);
  const [log, setLog] = usePersisted<LogEntry[]>(`${ns}:crm:historico`, []);
  const [config, setConfigRaw] = usePersisted<CrmConfig>(`${ns}:crm:config`, DEFAULT_CONFIG);
  const [migrated, setMigrated] = usePersisted<boolean>(`${ns}:crm:migrado-v1`, false);
  /** meta e ações do ano (usado pelo Stefanini 3) */
  const [plan, setPlan] = usePersisted<Plan3>(`${ns}:planejamento`, emptyPlan3);
  const me = userName || "Eu";
  /** no Stefanini 3 há atividades gerais (sem cliente), vindas do Stefanini */
  const semCliente = ns === "stefanini3";

  /* dados da V1 (fluxo de 9 blocos) entram uma vez no CRM; as chaves antigas ficam intactas */
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || migrated) return;
    ran.current = true;
    if (clients.length || deals.length) return setMigrated(true);
    if (ns === "stefanini3") {
      const u = unifyStefanini(me);
      setClients(u.clients);
      setContacts(u.contacts);
      setDeals(u.deals);
      setActivities(u.activities);
      setDocs(u.docs);
      setLog(u.log);
      setConfigRaw(u.config);
      setPlan(u.plan);
      return setMigrated(true);
    }
    const m = migrateV1(
      {
        clients: load("stefanini2:clientes", []),
        contacts: load("stefanini2:contatos", []),
        projects: load("stefanini2:projetos", []),
        opps: load("stefanini2:oportunidades", []),
      },
      me
    );
    if (m) {
      setClients(m.clients);
      setContacts(m.contacts);
      setDeals(m.deals);
      setLog(m.log);
    }
    setMigrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* responsáveis conhecidos (para sugestões) */
  const people = useMemo(() => {
    const s = new Set<string>([me, ...config.responsaveis]);
    for (const c of clients) c.responsavel && s.add(c.responsavel);
    for (const d of deals) {
      d.responsavel && s.add(d.responsavel);
      d.opp?.responsavel && s.add(d.opp.responsavel);
    }
    for (const a of activities) a.responsavel && s.add(a.responsavel);
    return [...s].filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [me, config.responsaveis, clients, deals, activities]);

  const addLog = (e: Omit<LogEntry, "id" | "at" | "autor">) => setLog((l) => [...l, { ...e, id: uid(), at: nowIso(), autor: me }]);
  const getDeal = (id: Id) => deals.find((d) => d.id === id);
  const patchDeal = (id: Id, f: (d: Deal) => Deal) => setDeals((l) => l.map((d) => (d.id === id ? f(d) : d)));

  /* ---------- clientes ---------- */
  /** cliente com o mesmo CNPJ (para evitar duplicados) */
  const duplicateOf = (c: Pick<Client, "id" | "cnpj">) => {
    const d = cnpjDigits(c.cnpj);
    return d ? (clients.find((x) => x.id !== c.id && cnpjDigits(x.cnpj) === d) ?? null) : null;
  };
  const saveClient = (c: Client): Result => {
    if (!c.nome.trim()) return "Informe o nome da instituição.";
    const dup = duplicateOf(c);
    if (dup) return `Já existe um cliente com este CNPJ: ${clientName(dup)}.`;
    const old = clients.find((x) => x.id === c.id);
    const next = { ...c, nome: c.nome.trim(), anoEntrada: old?.anoEntrada ?? yearOf(c.dataEntrada) ?? new Date().getFullYear() };
    if (old && old.dataEntrada !== c.dataEntrada) next.anoEntrada = yearOf(c.dataEntrada) ?? next.anoEntrada; // correção manual da data de entrada
    setClients((l) => (old ? l.map((x) => (x.id === c.id ? next : x)) : [...l, next]));
    if (!old) addLog({ tipo: "cliente", clientId: c.id, texto: `Cliente cadastrado${c.origem ? ` (origem: ${c.origem})` : ""}` });
    else if (old.status !== c.status) addLog({ tipo: "cliente", clientId: c.id, texto: `Status do relacionamento: ${old.status} → ${c.status}` });
    else if (old.responsavel !== c.responsavel) addLog({ tipo: "cliente", clientId: c.id, texto: `Responsável: ${old.responsavel || "—"} → ${c.responsavel || "—"}` });
    return null;
  };
  const patchClient = (id: Id, patch: Partial<Client>) => setClients((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  /** só apaga cliente sem histórico; com registros, use o status "Inativo" */
  const removeClient = (id: Id): Result => {
    const linked = deals.some((d) => d.clientId === id) || activities.some((a) => a.clientId === id) || docs.some((d) => d.clientId === id);
    if (linked) return "Este cliente tem projetos, atividades ou documentos. Para preservar o histórico, marque-o como Inativo.";
    setClients((l) => l.filter((c) => c.id !== id));
    setContacts((l) => l.filter((c) => c.clientId !== id));
    return null;
  };

  /* ---------- contatos ---------- */
  const saveContact = (c: Contact): Result => {
    if (!clients.some((x) => x.id === c.clientId)) return "O contato precisa estar vinculado a um cliente.";
    if (!c.nome.trim()) return "Informe o nome.";
    if (c.superiorId) {
      // impede ciclo no organograma (alguém ser chefe do próprio chefe)
      let s: Id | undefined = c.superiorId;
      for (let i = 0; s && i < 500; i++) {
        if (s === c.id) return "Essa ligação criaria um ciclo no organograma.";
        s = contacts.find((x) => x.id === s)?.superiorId;
      }
      const sup = contacts.find((x) => x.id === c.superiorId);
      if (sup && sup.clientId !== c.clientId) return "O superior precisa ser do mesmo cliente.";
    }
    const old = contacts.find((x) => x.id === c.id);
    setContacts((l) => (old ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]));
    if (!old) addLog({ tipo: "contato", clientId: c.clientId, contatoId: c.id, texto: `Contato cadastrado: ${c.nome}${c.cargo ? ` (${c.cargo})` : ""}` });
    else if (old.superiorId !== c.superiorId) {
      const sup = contacts.find((x) => x.id === c.superiorId);
      addLog({ tipo: "contato", clientId: c.clientId, contatoId: c.id, texto: `Organograma: ${c.nome} passa a responder a ${sup?.nome ?? "ninguém (topo)"}` });
    }
    return null;
  };
  const removeContact = (id: Id) => {
    const c = contacts.find((x) => x.id === id);
    if (!c) return;
    // subordinados passam a responder ao superior de quem saiu
    setContacts((l) => l.filter((x) => x.id !== id).map((x) => (x.superiorId === id ? { ...x, superiorId: c.superiorId } : x)));
    setDeals((l) =>
      l.map((d) => ({ ...d, contatoIds: d.contatoIds.filter((x) => x !== id), opp: d.opp && d.opp.contatoId === id ? { ...d.opp, contatoId: undefined } : d.opp }))
    );
    setActivities((l) => l.map((a) => (a.contatoId === id ? { ...a, contatoId: undefined } : a)));
    addLog({ tipo: "contato", clientId: c.clientId, texto: `Contato removido: ${c.nome}` });
  };

  /* ---------- projetos (negócios) ---------- */
  const saveDeal = (d: Deal): Result => {
    if (!clients.some((c) => c.id === d.clientId)) return "Todo projeto precisa de um cliente relacionado.";
    if (!d.nome.trim()) return "Informe o nome do projeto.";
    const old = getDeal(d.id);
    const next: Deal = { ...d, nome: d.nome.trim(), anoEntrada: old?.anoEntrada ?? d.anoEntrada ?? yearOf(d.dataEntrada) ?? new Date().getFullYear() };
    if (old && old.dataEntrada !== d.dataEntrada) next.anoEntrada = yearOf(d.dataEntrada) ?? next.anoEntrada;
    if (next.opp && next.opp.contatoId && !contacts.some((c) => c.id === next.opp!.contatoId && c.clientId === next.clientId)) next.opp = { ...next.opp, contatoId: undefined };
    setDeals((l) => (old ? l.map((x) => (x.id === d.id ? next : x)) : [...l, next]));
    if (!old) addLog({ tipo: "projeto", clientId: d.clientId, dealId: d.id, texto: `Projeto identificado: ${next.nome}` });
    else if (old.clientId !== d.clientId) addLog({ tipo: "projeto", clientId: d.clientId, dealId: d.id, texto: "Cliente do projeto alterado" });
    return null;
  };
  /** só apaga projeto sem decisão registrada (o histórico de GO/NO GO é preservado) */
  const removeDeal = (id: Id): Result => {
    const d = getDeal(id);
    if (!d) return null;
    if (d.decisoes.length) return "Este registro já tem decisão GO/NO GO e faz parte do histórico. Ele não pode ser apagado.";
    setDeals((l) => l.filter((x) => x.id !== id));
    setActivities((l) => l.map((a) => (a.dealId === id ? { ...a, dealId: undefined } : a)));
    setDocs((l) => l.map((x) => ({ ...x, dealIds: x.dealIds.filter((y) => y !== id) })));
    addLog({ tipo: "projeto", clientId: d.clientId, texto: `Projeto apagado (sem decisão): ${d.nome}` });
    return null;
  };

  /* ---------- análises ---------- */
  const saveAnalysis = (dealId: Id, a: Analysis): Result => {
    const d = getDeal(dealId);
    if (!d) return "Toda análise precisa de um projeto relacionado.";
    const isNew = !d.analises.some((x) => x.id === a.id);
    patchDeal(dealId, (x) => ({
      ...x,
      analises: isNew ? [...x.analises, a] : x.analises.map((y) => (y.id === a.id ? a : y)),
      status: x.status === "pendente" ? "em_analise" : x.status,
    }));
    if (isNew) addLog({ tipo: "analise", clientId: d.clientId, dealId, texto: `Análise ${a.tipo === "publico" ? "pública" : "privada"} registrada por ${a.responsavel || me}` });
    return null;
  };
  const removeAnalysis = (dealId: Id, analysisId: Id) => patchDeal(dealId, (x) => ({ ...x, analises: x.analises.filter((a) => a.id !== analysisId) }));

  /**
   * Decisão GO / NO GO (ou volta para análise).
   * GO converte o MESMO registro em oportunidade; NO GO nunca vira oportunidade.
   */
  const decide = (dealId: Id, r: { resultado: AnalysisResult; data: string; responsavel: string; justificativa: string; analysisId?: Id }): Result => {
    const d = getDeal(dealId);
    if (!d) return "Projeto não encontrado.";
    if (isOpportunity(d)) return "Este negócio já é uma oportunidade. Para desistir dele, encerre a oportunidade como NO GO.";
    if ((r.resultado === "go" || r.resultado === "nogo") && !r.justificativa.trim()) return "A justificativa é obrigatória.";
    const ano = yearOf(r.data) ?? new Date().getFullYear();
    const dec = { id: uid(), resultado: r.resultado, data: r.data, ano, responsavel: r.responsavel || me, justificativa: r.justificativa.trim(), analysisId: r.analysisId, at: nowIso() };
    let converted = false;
    patchDeal(dealId, (x) => {
      const n: Deal = { ...x, status: r.resultado, decisoes: [...x.decisoes, dec] };
      if (r.resultado === "go" || r.resultado === "nogo") {
        n.dataDecisao = r.data;
        n.anoDecisao = ano;
      }
      if (r.resultado === "go") {
        converted = !x.opp;
        n.dataConversao = x.dataConversao ?? r.data;
        n.anoConversao = x.anoConversao ?? ano;
        n.opp = x.opp ?? {
          nome: x.nome,
          valor: null,
          responsavel: x.responsavel || me,
          estagio: config.estagios[0]?.id ?? "ideia",
          dataCriacao: r.data,
          fechamentoPrevisto: "",
          obs: "",
          contatoId: x.contatoIds.find((c) => contacts.some((y) => y.id === c)),
          salesforce: { status: "aguardando", tentativas: 0 },
        };
      }
      return n;
    });
    const label = r.resultado === "go" ? "GO" : r.resultado === "nogo" ? "NO GO" : r.resultado === "em_analise" ? "reaberto para análise" : "pendente";
    addLog({ tipo: "decisao", clientId: d.clientId, dealId, texto: `Decisão: ${label}${dec.justificativa ? ` — ${dec.justificativa}` : ""}` });
    if (r.resultado === "go") addLog({ tipo: "conversao", clientId: d.clientId, dealId, texto: converted || !d.opp ? "Projeto convertido em oportunidade (mesmo registro)" : "Voltou para a fase comercial" });
    return null;
  };

  /** oportunidade que nasce direto do cliente: registra o projeto de origem já com GO (um registro só) */
  const createGoDeal = (d: Deal, justificativa: string): Result => {
    if (!clients.some((c) => c.id === d.clientId)) return "Escolha o cliente.";
    if (!d.nome.trim()) return "Informe o nome.";
    if (!justificativa.trim()) return "A justificativa do GO é obrigatória.";
    const data = today();
    const ano = yearOf(data)!;
    const n: Deal = {
      ...d,
      nome: d.nome.trim(),
      status: "go",
      decisoes: [{ id: uid(), resultado: "go", data, ano, responsavel: me, justificativa: justificativa.trim(), at: nowIso() }],
      dataDecisao: data,
      anoDecisao: ano,
      dataConversao: data,
      anoConversao: ano,
      opp: { nome: d.nome.trim(), valor: null, responsavel: d.responsavel || me, estagio: config.estagios[0]?.id ?? "ideia", dataCriacao: data, fechamentoPrevisto: "", obs: "", salesforce: { status: "aguardando", tentativas: 0 } },
    };
    setDeals((l) => [...l, n]);
    addLog({ tipo: "projeto", clientId: d.clientId, dealId: d.id, texto: `Projeto identificado: ${n.nome}` });
    addLog({ tipo: "conversao", clientId: d.clientId, dealId: d.id, texto: `GO direto — ${justificativa.trim()}. Projeto convertido em oportunidade (mesmo registro)` });
    return null;
  };

  /* ---------- oportunidades ---------- */
  const patchOpp = (dealId: Id, patch: Partial<Opportunity>) => patchDeal(dealId, (d) => (d.opp ? { ...d, opp: { ...d.opp, ...patch } } : d));
  const moveStage = (dealId: Id, estagio: StageId) => {
    const d = getDeal(dealId);
    if (!d?.opp || d.opp.estagio === estagio || d.opp.encerramento) return;
    const from = config.estagios.find((s) => s.id === d.opp!.estagio)?.label ?? d.opp.estagio;
    const to = config.estagios.find((s) => s.id === estagio)?.label ?? estagio;
    patchOpp(dealId, { estagio });
    addLog({ tipo: "estagio", clientId: d.clientId, dealId, texto: `Estágio: ${from} → ${to}` });
  };
  const closeOpp = (dealId: Id, resultado: CloseResult, motivo: string, data = today()): Result => {
    const d = getDeal(dealId);
    if (!d?.opp) return "Oportunidade não encontrada.";
    if (!motivo.trim()) return "Informe o motivo.";
    patchOpp(dealId, { encerramento: { resultado, motivo: motivo.trim(), data, ano: yearOf(data) ?? new Date().getFullYear(), at: nowIso() } });
    addLog({ tipo: "encerramento", clientId: d.clientId, dealId, texto: `Oportunidade encerrada: ${resultado === "ganha" ? "Ganha" : resultado === "perdida" ? "Perdida" : "NO GO"} — ${motivo.trim()}` });
    return null;
  };
  const reopenOpp = (dealId: Id) => {
    const d = getDeal(dealId);
    if (!d?.opp?.encerramento) return;
    patchOpp(dealId, { encerramento: undefined });
    addLog({ tipo: "encerramento", clientId: d.clientId, dealId, texto: "Oportunidade reaberta" });
  };
  const setSalesforce = (dealId: Id, sf: SalesforceSync, msg?: string) => {
    patchOpp(dealId, { salesforce: sf });
    const d = getDeal(dealId);
    if (msg && d) addLog({ tipo: "salesforce", clientId: d.clientId, dealId, texto: msg });
  };

  /* ---------- atividades (um registro só, visto em todos os contextos) ---------- */
  const saveActivity = (a: Activity): Result => {
    if (!a.titulo.trim()) return "Informe o título.";
    if (!(semCliente && !a.clientId && !a.dealId) && !clients.some((c) => c.id === a.clientId)) return "A atividade precisa de um cliente.";
    const d = a.dealId ? getDeal(a.dealId) : undefined;
    if (a.dealId && (!d || d.clientId !== a.clientId)) return "O projeto/oportunidade precisa ser do mesmo cliente.";
    const old = activities.find((x) => x.id === a.id);
    const next = { ...a, titulo: a.titulo.trim(), concluidaEm: a.status === "concluida" ? (old?.concluidaEm ?? a.concluidaEm ?? nowIso()) : undefined };
    setActivities((l) => (old ? l.map((x) => (x.id === a.id ? next : x)) : [...l, next]));
    if (old && old.status !== a.status && a.status === "concluida") addLog({ tipo: "atividade", clientId: a.clientId, dealId: a.dealId, contatoId: a.contatoId, texto: `${a.tipo} concluída: ${a.titulo}` });
    return null;
  };
  const setActStatus = (id: Id, status: Activity["status"]) => {
    const a = activities.find((x) => x.id === id);
    if (a) saveActivity({ ...a, status });
  };
  const removeActivity = (id: Id) => setActivities((l) => l.filter((a) => a.id !== id));

  /* ---------- documentos (um registro, associado a vários projetos/oportunidades) ---------- */
  const saveDoc = (d: Doc): Result => {
    if (!clients.some((c) => c.id === d.clientId)) return "O documento precisa de um cliente.";
    if (!d.nome.trim()) return "Informe o nome do documento.";
    if (!d.versoes.length) return "Envie um arquivo ou informe um link.";
    const old = docs.find((x) => x.id === d.id);
    setDocs((l) => (old ? l.map((x) => (x.id === d.id ? d : x)) : [...l, d]));
    if (!old) addLog({ tipo: "documento", clientId: d.clientId, docId: d.id, dealId: d.dealIds[0], texto: `Documento adicionado: ${d.tipo} · ${d.nome}` });
    else if (old.versoes.length !== d.versoes.length) addLog({ tipo: "documento", clientId: d.clientId, docId: d.id, texto: `Nova versão (v${d.versoes.length}) de ${d.nome}` });
    return null;
  };
  const removeDoc = (id: Id) => {
    const d = docs.find((x) => x.id === id);
    setDocs((l) => l.filter((x) => x.id !== id));
    if (d) addLog({ tipo: "documento", clientId: d.clientId, texto: `Documento removido: ${d.nome}` });
  };

  /* ---------- anotações ---------- */
  const addNote = (clientId: Id, texto: string) =>
    texto.trim() && setClients((l) => l.map((c) => (c.id === clientId ? { ...c, notas: [{ id: uid(), at: nowIso(), autor: me, texto: texto.trim() }, ...c.notas] } : c)));
  const removeNote = (clientId: Id, noteId: Id) => setClients((l) => l.map((c) => (c.id === clientId ? { ...c, notas: c.notas.filter((n) => n.id !== noteId) } : c)));

  const setConfig = (c: CrmConfig) => setConfigRaw({ ...c, estagios: c.estagios.length ? c.estagios : DEFAULT_CONFIG.estagios });

  return {
    ns, semCliente, plan, setPlan, me, people, clients, contacts, deals, activities, docs, log, config, setConfig,
    duplicateOf, saveClient, patchClient, removeClient,
    saveContact, removeContact,
    saveDeal, removeDeal, createGoDeal, saveAnalysis, removeAnalysis, decide,
    patchOpp, moveStage, closeOpp, reopenOpp, setSalesforce,
    saveActivity, setActStatus, removeActivity,
    saveDoc, removeDoc, addNote, removeNote,
  };
}
export type CrmStore = ReturnType<typeof useCrmStore>;
