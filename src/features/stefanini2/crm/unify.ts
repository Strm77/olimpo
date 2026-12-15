/**
 * Stefanini 3 = Stefanini + Stefanini 2 num CRM só.
 * Na primeira abertura copia os dados do Stefanini 2 (CRM) e traz os do Stefanini
 * (clientes com logo e cores, contatos com temperatura e nível, histórico, atividades,
 * projetos, oportunidades e planejamento). Nada é apagado nos menus de origem.
 * Clientes com o mesmo nome (ou CNPJ) nos dois viram um só.
 */
import { load } from "@/lib/storage";
import {
  DEFAULT_CONFIG,
  emptyClient,
  emptyContact,
  emptyDeal,
  norm,
  nowIso,
  today,
  uid,
  yearOf,
  type Activity,
  type Client,
  type ClientStatus,
  type Contact,
  type CrmConfig,
  type Deal,
  type Doc,
  type Id,
  type LogEntry,
  type Sector,
} from "./model";

/* ---------- formato do Stefanini (menu antigo) ---------- */
interface OClient {
  id: number;
  name: string;
  segment?: string;
  city?: string;
  status?: string;
  since?: string;
  color?: string;
  logo?: string;
  brand?: { primary: string; accent: string };
  about?: { summary?: string; scope?: string[]; stack?: string; period?: string; contractValue?: number; team?: string };
}
interface OContact {
  id: number;
  clientId: number;
  name: string;
  role?: string;
  does?: string;
  phone?: string;
  email?: string;
  tags?: string[];
  primary?: boolean;
  temp?: number;
  level?: number;
}
interface OEvent {
  id: number;
  clientId: number;
  date: string;
  type: string;
  title: string;
  text?: string;
  contactId?: number;
  projectId?: number;
}
interface OOpp {
  id: number;
  clientId: number;
  title: string;
  value?: number;
  stage: string;
  closeDate?: string;
  notes?: string;
  contactId?: number;
  projectId?: number;
}
interface OActivity {
  id: number;
  title: string;
  notes?: string;
  status: string;
  priority?: string;
  due?: string;
  clientId?: number;
  contactId?: number;
  oppId?: number;
  projectId?: number;
  createdAt?: string;
  doneAt?: string;
  eventId?: number;
}
interface OProject {
  id: number;
  clientId: number;
  name: string;
  editalIds?: string[];
  status?: string;
  summary?: string;
  scope?: string[];
  stack?: string;
  period?: string;
  contractValue?: number;
  team?: string;
  contactIds?: number[];
  createdAt?: string;
}
interface OPlan {
  year: number;
  goal: number;
  monthly: number[];
  actions: { id: number; month: number; text: string; done: boolean; clientId?: number }[];
}

/* ---------- planejamento do Stefanini 3 ---------- */
export interface PlanAction3 {
  id: Id;
  month: number; // 0..11
  text: string;
  done: boolean;
  clientId?: Id;
}
export interface Plan3 {
  year: number;
  goal: number;
  monthly: number[];
  actions: PlanAction3[];
}
export const emptyPlan3 = (): Plan3 => ({ year: new Date().getFullYear(), goal: 0, monthly: Array(12).fill(0), actions: [] });

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v ?? null)) ?? v;
const arr = <T>(key: string): T[] => {
  const v = load<unknown>(key, []);
  return Array.isArray(v) ? (clone(v) as T[]) : [];
};
const PUBLIC_RE = /(governo|prefeitura|secretaria|minist|tribunal|camara|assembleia|autarquia|agencia|departamento|detran|der\b|policia|seguranca publica|federal|estadual|municipal|administracao publica|fazenda|saneamento|universidade federal|instituto federal)/;
const guessSector = (c: OClient): Sector => (PUBLIC_RE.test(norm(`${c.segment ?? ""} ${c.name}`)) ? "publico" : "privado");
const STATUS: Record<string, ClientStatus> = { ativo: "ativo", prospect: "prospect", pausado: "inativo" };
const TAG: Record<string, string> = { decisor: "Decisor", influenciador: "Influenciador", técnico: "Técnico", financeiro: "Comprador", usuário: "Operacional" };
const EVENT: Record<string, string> = { reunião: "Reunião", ligação: "Ligação", "e-mail": "E-mail", proposta: "Tarefa", entrega: "Acompanhamento", nota: "Anotação" };
const ACT_STATUS: Record<string, Activity["status"]> = { a_fazer: "pendente", fazendo: "andamento", aguardando: "andamento", feita: "concluida" };
const STAGE: Record<string, string> = { ideia: "ideia", qualificação: "qualificacao", proposta: "proposta", negociação: "negociacao" };
const iso = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : "");

export function unifyStefanini(me: string) {
  /* 1) cópia do Stefanini 2 */
  const clients = arr<Client>("stefanini2:crm:clientes");
  const contacts = arr<Contact>("stefanini2:crm:contatos");
  const deals = arr<Deal>("stefanini2:crm:negocios");
  const activities = arr<Activity>("stefanini2:crm:atividades");
  const docs = arr<Doc>("stefanini2:crm:documentos");
  const log = arr<LogEntry>("stefanini2:crm:historico");
  const cfg = load<CrmConfig | null>("stefanini2:crm:config", null);
  const config: CrmConfig = cfg ? { ...DEFAULT_CONFIG, ...clone(cfg) } : clone(DEFAULT_CONFIG);

  /* 2) Stefanini */
  const oClients = arr<OClient>("stefanini:clientes");
  const oContacts = arr<OContact>("stefanini:contatos");
  const oEvents = arr<OEvent>("stefanini:historico");
  const oOpps = arr<OOpp>("stefanini:oportunidades");
  const oActs = arr<OActivity>("stefanini:atividades");
  const oProjects = arr<OProject>("stefanini:projetos");
  const oPlan = load<OPlan | null>("stefanini:planejamento", null);

  const cid = new Map<number, Id>();
  let novos = 0;
  let juntados = 0;
  for (const o of oClients) {
    if (!o?.name) continue;
    const key = norm(o.name);
    const hit = clients.find((c) => norm(c.nome) === key || (c.fantasia && norm(c.fantasia) === key));
    const visual = { logo: o.logo, brand: o.brand, cor: o.color, segmento: o.segment || undefined, cidade: o.city || undefined };
    if (hit) {
      Object.assign(hit, { logo: hit.logo ?? visual.logo, brand: hit.brand ?? visual.brand, cor: hit.cor ?? visual.cor, segmento: hit.segmento ?? visual.segmento, cidade: hit.cidade ?? visual.cidade });
      cid.set(o.id, hit.id);
      juntados++;
      continue;
    }
    const dt = iso(o.since) || today();
    const n: Client = {
      ...emptyClient(me),
      ...visual,
      nome: o.name.trim(),
      sector: guessSector(o),
      status: STATUS[o.status ?? ""] ?? "prospect",
      dataEntrada: dt,
      anoEntrada: yearOf(dt) ?? new Date().getFullYear(),
      obs: o.about?.summary ?? "",
      estrategia: [o.about?.scope?.length && `Escopo: ${o.about.scope.join("; ")}`, o.about?.stack && `Stack: ${o.about.stack}`, o.about?.team && `Time: ${o.about.team}`].filter(Boolean).join("\n"),
    };
    clients.push(n);
    cid.set(o.id, n.id);
    novos++;
  }

  const pid = new Map<number, Id>();
  for (const o of oContacts) {
    const clientId = cid.get(o.clientId);
    if (!clientId || !o.name) continue;
    const n: Contact = {
      ...emptyContact(clientId),
      nome: o.name,
      cargo: o.role ?? "",
      email: o.email ?? "",
      telefone: o.phone ?? "",
      obs: o.does ?? "",
      classificacoes: [...new Set((o.tags ?? []).map((t) => TAG[t]).filter(Boolean))],
      importancia: o.primary ? "alta" : "media",
      influencia: o.level ? Math.min(5, Math.max(0, o.level)) : 0,
      temp: typeof o.temp === "number" ? o.temp : undefined,
      nivel: o.level,
      principal: o.primary || undefined,
    };
    contacts.push(n);
    pid.set(o.id, n.id);
  }

  /* projetos do Stefanini: em proposta = projeto em análise; em execução = contrato ganho */
  const prj = new Map<number, Id>();
  for (const o of oProjects) {
    const clientId = cid.get(o.clientId);
    if (!clientId) continue;
    const c = clients.find((x) => x.id === clientId)!;
    const dt = iso(o.createdAt) || today();
    const d: Deal = {
      ...emptyDeal(clientId, me, c.sector),
      nome: o.name || "Projeto",
      orgao: c.fantasia || c.nome,
      descricao: [o.summary, o.scope?.length && `Escopo: ${o.scope.join("; ")}`, o.stack && `Stack: ${o.stack}`, o.period && `Período: ${o.period}`, o.team && `Time: ${o.team}`].filter(Boolean).join("\n"),
      origem: "Stefanini",
      dataEntrada: dt,
      anoEntrada: yearOf(dt) ?? new Date().getFullYear(),
      contatoIds: (o.contactIds ?? []).map((x) => pid.get(x)).filter(Boolean) as Id[],
      editalIds: o.editalIds ?? [],
    };
    if (o.status && o.status !== "proposta") {
      const ano = yearOf(dt)!;
      const motivo = o.status === "encerrado" ? "Projeto encerrado (vindo do Stefanini)" : "Projeto em execução (vindo do Stefanini)";
      Object.assign(d, {
        status: "go",
        dataDecisao: dt,
        anoDecisao: ano,
        dataConversao: dt,
        anoConversao: ano,
        decisoes: [{ id: uid(), resultado: "go", data: dt, ano, responsavel: me, justificativa: "Contrato em andamento no Stefanini", at: nowIso() }],
        opp: {
          nome: d.nome,
          valor: o.contractValue ? o.contractValue : null,
          responsavel: me,
          estagio: "negociacao",
          dataCriacao: dt,
          fechamentoPrevisto: "",
          obs: "",
          encerramento: { resultado: "ganha", data: dt, ano, motivo, at: nowIso() },
          salesforce: { status: "aguardando", tentativas: 0 },
        },
      } satisfies Partial<Deal>);
    }
    deals.push(d);
    prj.set(o.id, d.id);
  }

  const opp = new Map<number, Id>();
  for (const o of oOpps) {
    const clientId = cid.get(o.clientId);
    if (!clientId || !o.title) continue;
    const c = clients.find((x) => x.id === clientId)!;
    const dt = today();
    const ano = yearOf(dt)!;
    const closed = o.stage === "ganha" || o.stage === "perdida";
    const closeDt = iso(o.closeDate) || dt;
    const d: Deal = {
      ...emptyDeal(clientId, me, c.sector),
      nome: o.title,
      orgao: c.fantasia || c.nome,
      descricao: o.notes ?? "",
      origem: "Stefanini",
      status: "go",
      dataDecisao: dt,
      anoDecisao: ano,
      dataConversao: dt,
      anoConversao: ano,
      contatoIds: o.contactId && pid.get(o.contactId) ? [pid.get(o.contactId)!] : [],
      decisoes: [{ id: uid(), resultado: "go", data: dt, ano, responsavel: me, justificativa: "Oportunidade vinda do Stefanini", at: nowIso() }],
      opp: {
        nome: o.title,
        contatoId: o.contactId ? pid.get(o.contactId) : undefined,
        valor: typeof o.value === "number" ? o.value : null,
        responsavel: me,
        estagio: STAGE[o.stage] ?? "ideia",
        dataCriacao: dt,
        fechamentoPrevisto: closed ? "" : iso(o.closeDate),
        obs: o.notes ?? "",
        encerramento: closed ? { resultado: o.stage as "ganha" | "perdida", data: closeDt, ano: yearOf(closeDt)!, motivo: "Encerrada no Stefanini", at: nowIso() } : undefined,
        salesforce: { status: "aguardando", tentativas: 0 },
      },
    };
    deals.push(d);
    opp.set(o.id, d.id);
  }

  const dealOf = (o: { oppId?: number; projectId?: number }) => (o.oppId && opp.get(o.oppId)) || (o.projectId && prj.get(o.projectId)) || undefined;
  /* atividades (as sem cliente ficam como gerais) */
  const fromActs = new Set<number>();
  for (const o of oActs) {
    if (!o?.title) continue;
    if (o.eventId) fromActs.add(o.eventId);
    const clientId = o.clientId ? cid.get(o.clientId) : undefined;
    const dealId = clientId ? dealOf(o) : undefined;
    activities.push({
      id: uid(),
      titulo: o.title,
      descricao: o.notes ?? "",
      tipo: "Tarefa",
      responsavel: me,
      criadoEm: o.createdAt || nowIso(),
      vencimento: iso(o.due),
      hora: "",
      status: ACT_STATUS[o.status] ?? "pendente",
      prioridade: o.priority === "alta" || o.priority === "baixa" ? o.priority : "media",
      clientId: clientId ?? "",
      dealId,
      contatoId: clientId && o.contactId ? pid.get(o.contactId) : undefined,
      origem: dealId ? (deals.find((d) => d.id === dealId)?.opp ? "oportunidade" : "projeto") : "cliente",
      concluidaEm: o.status === "feita" ? o.doneAt || nowIso() : undefined,
    });
  }
  /* histórico do cliente → atividades concluídas (as que já vieram de uma atividade não repetem) */
  for (const e of oEvents) {
    const clientId = cid.get(e.clientId);
    if (!clientId || fromActs.has(e.id)) continue;
    const dealId = dealOf(e);
    activities.push({
      id: uid(),
      titulo: e.title || EVENT[e.type] || "Registro",
      descricao: e.text ?? "",
      tipo: EVENT[e.type] ?? "Anotação",
      responsavel: me,
      criadoEm: e.date ? `${iso(e.date)}T12:00:00.000Z` : nowIso(),
      vencimento: iso(e.date),
      hora: "",
      status: "concluida",
      prioridade: "media",
      clientId,
      dealId,
      contatoId: e.contactId ? pid.get(e.contactId) : undefined,
      origem: dealId ? "projeto" : "cliente",
      concluidaEm: e.date ? `${iso(e.date)}T12:00:00.000Z` : nowIso(),
    });
  }

  const plan: Plan3 =
    oPlan && Array.isArray(oPlan.monthly)
      ? {
          year: oPlan.year || new Date().getFullYear(),
          goal: oPlan.goal || 0,
          monthly: oPlan.monthly.length === 12 ? oPlan.monthly : emptyPlan3().monthly,
          actions: (oPlan.actions ?? []).map((a) => ({ id: uid(), month: a.month, text: a.text, done: a.done, clientId: a.clientId ? cid.get(a.clientId) : undefined })),
        }
      : emptyPlan3();

  if (novos || juntados || clients.length)
    log.push({
      id: uid(),
      at: nowIso(),
      autor: me,
      tipo: "cliente",
      texto: `Stefanini 3 criado: ${clients.length - novos} cliente(s) do Stefanini 2 e ${novos} do Stefanini${juntados ? ` (${juntados} já existiam e foram juntados)` : ""}`,
    });
  return { clients, contacts, deals, activities, docs, log, config, plan };
}
