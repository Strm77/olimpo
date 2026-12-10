/**
 * Stefanini — mini CRM: tipos, dados de exemplo e estado.
 * Tudo em memória (some ao recarregar). Os dados de exemplo são fictícios.
 */
import { useEffect, useState } from "react";
import { usePersisted } from "@/lib/storage";
import { useFechamentoStore } from "./fechamentoStore";

/* ======================= tipos ======================= */
export type ClientStatus = "ativo" | "prospect" | "pausado";
export type ContactTag = "decisor" | "influenciador" | "técnico" | "financeiro" | "usuário";
export type EventType = "reunião" | "ligação" | "e-mail" | "proposta" | "entrega" | "nota";
export type OppStage = "ideia" | "qualificação" | "proposta" | "negociação" | "ganha" | "perdida";

export interface Client {
  id: number;
  name: string;
  segment: string;
  city: string;
  status: ClientStatus;
  since: string; // AAAA-MM-DD
  color: string;
  /** logo enviado pelo usuário (imagem pequena em data URL) */
  logo?: string;
  /** cores da marca tiradas do logo (ou escolhidas à mão) */
  brand?: { primary: string; accent: string };
  about: {
    summary: string;
    scope: string[];
    stack: string;
    period: string;
    contractValue: number;
    team: string;
  };
  /** visão técnica: como o projeto funciona por dentro */
  tech: TechInfo;
}

export interface TechInfo {
  overview: string; // como funciona, em texto livre
  flow: string[]; // caminho principal, na ordem (vira o diagrama)
  components: string[]; // "Nome: o que faz"
  integrations: string[];
  environments: string[]; // "Produção: https://..."
  repos: string[];
  risks: string[]; // pontos de atenção
  updatedAt: string;
}

export const emptyTech = (): TechInfo => ({ overview: "", flow: [], components: [], integrations: [], environments: [], repos: [], risks: [], updatedAt: todayIso() });

export interface Contact {
  id: number;
  clientId: number;
  name: string;
  role: string;
  does: string; // o que a pessoa faz / quando procurar
  phone: string;
  email: string;
  tags: ContactTag[];
  primary?: boolean;
  /** temperatura do relacionamento 0–100 (manual); sem valor = automática */
  temp?: number;
  /** nível de relacionamento 1–5 (Conhecido → Parceiro) */
  level?: number;
}

/* ---------- projetos: um cliente pode ter vários ---------- */
export type ProjectStatus = "proposta" | "implantacao" | "andamento" | "pausado" | "encerrado";
export type ProjectHealth = "verde" | "amarelo" | "vermelho";
/** de onde o projeto nasceu: um edital (licitação) ou uma demanda de cliente já ativo */
export type ProjectKind = "edital" | "demanda";
export const PROJECT_KIND: Record<ProjectKind, { label: string; hint: string }> = {
  edital: { label: "Licitação / edital", hint: "nasceu de um edital lido pelo robô" },
  demanda: { label: "Demanda do cliente", hint: "cliente ativo, projeto sobre um assunto" },
};
export interface Project {
  id: number;
  clientId: number;
  name: string;
  kind?: ProjectKind;
  /** análises do Leitor de Edital ligadas a este projeto (ids de leitor_edital) */
  editalIds?: string[];
  status: ProjectStatus;
  health: ProjectHealth;
  summary: string; // do que se trata
  scope: string[];
  stack: string;
  period: string; // ex.: "jan/2025 a dez/2026"
  contractValue: number;
  team: string;
  /** pessoas do cliente envolvidas neste projeto */
  contactIds: number[];
  /** visão técnica: como o projeto funciona por dentro */
  tech: TechInfo;
  createdAt: string;
}
export const PROJECT_STATUS: Record<ProjectStatus, { label: string; cls: string }> = {
  proposta: { label: "Proposta", cls: "bg-[#dfe7ff] text-[#2147c9]" },
  implantacao: { label: "Implantação", cls: "bg-amber-100 text-amber-800" },
  andamento: { label: "Em andamento", cls: "bg-emerald-100 text-emerald-800" },
  pausado: { label: "Pausado", cls: "bg-[#f2f2ee] text-neutral-600" },
  encerrado: { label: "Encerrado", cls: "bg-neutral-200 text-neutral-600" },
};
export const PROJECT_HEALTH: Record<ProjectHealth, { label: string; color: string }> = {
  verde: { label: "Saudável", color: "#22c55e" },
  amarelo: { label: "Atenção", color: "#f59e0b" },
  vermelho: { label: "Crítico", color: "#ef4444" },
};
export const isLiveProject = (p: Project) => p.status !== "encerrado";
export const emptyProject = (clientId: number, name = ""): Project => ({
  id: Date.now(),
  clientId,
  name,
  status: "andamento",
  health: "verde",
  summary: "",
  scope: [],
  stack: "",
  period: "",
  contractValue: 0,
  team: "",
  contactIds: [],
  tech: emptyTech(),
  createdAt: todayIso(),
  kind: "demanda",
  editalIds: [],
});

export interface TimelineEvent {
  id: number;
  clientId: number;
  date: string;
  type: EventType;
  title: string;
  text: string;
  contactId?: number;
  projectId?: number;
}

export interface Opportunity {
  id: number;
  clientId: number;
  title: string;
  value: number;
  stage: OppStage;
  probability: number;
  closeDate: string;
  notes: string;
  contactId?: number;
  projectId?: number;
}

/* ---------- atividades (o que precisa ser feito) ---------- */
export type ActivityStatus = "a_fazer" | "fazendo" | "aguardando" | "feita";
export type ActivityPriority = "baixa" | "media" | "alta";
export interface Activity {
  id: number;
  title: string;
  notes: string;
  status: ActivityStatus;
  priority: ActivityPriority;
  due: string; // AAAA-MM-DD ou "" (sem prazo)
  clientId?: number;
  contactId?: number; // com quem (contato do cliente)
  oppId?: number; // oportunidade ligada
  projectId?: number; // projeto do cliente
  createdAt: string;
  doneAt?: string;
  /** registro criado no Histórico do cliente quando a atividade foi concluída */
  eventId?: number;
}
export const ACTIVITY_STATUS: Record<ActivityStatus, { label: string; cls: string }> = {
  a_fazer: { label: "A fazer", cls: "bg-[#f2f2ee] text-neutral-700" },
  fazendo: { label: "Fazendo", cls: "bg-[#dfe7ff] text-[#2147c9]" },
  aguardando: { label: "Aguardando", cls: "bg-amber-100 text-amber-800" },
  feita: { label: "Feita", cls: "bg-acid text-ink" },
};
export const ACTIVITY_PRIORITY: Record<ActivityPriority, { label: string; dot: string }> = {
  alta: { label: "Alta", dot: "bg-red-500" },
  media: { label: "Média", dot: "bg-amber-400" },
  baixa: { label: "Baixa", dot: "bg-neutral-300" },
};
/** dias até o prazo (negativo = atrasada; null = sem prazo) */
export const activityDays = (a: Activity) => {
  if (!a.due) return null;
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((fromIso(a.due).getTime() - t.getTime()) / 86_400_000);
};
export const isActivityLate = (a: Activity) => a.status !== "feita" && (activityDays(a) ?? 0) < 0;
/** ordem: atrasadas e mais urgentes primeiro, sem prazo no fim, feitas por último */
export const activityOrder = (a: Activity, b: Activity) => {
  if ((a.status === "feita") !== (b.status === "feita")) return a.status === "feita" ? 1 : -1;
  if (a.status === "feita") return (b.doneAt ?? "").localeCompare(a.doneAt ?? "");
  if (!a.due !== !b.due) return a.due ? -1 : 1;
  if (a.due !== b.due) return a.due < b.due ? -1 : 1;
  const w = { alta: 0, media: 1, baixa: 2 };
  return w[a.priority] - w[b.priority];
};

export interface PlanAction {
  id: number;
  month: number; // 0..11
  text: string;
  done: boolean;
  clientId?: number;
}

export interface Plan {
  year: number;
  goal: number;
  monthly: number[]; // meta de cada mês
  actions: PlanAction[];
}

/* ======================= utilitários ======================= */
export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brlShort = (n: number) =>
  n >= 1_000_000 ? `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : n >= 1000 ? `R$ ${Math.round(n / 1000)} mil` : brl.format(n);
const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIso(new Date());
export const fromIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d || 1);
};
export const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toIso(d);
};
export const fmtDate = (iso: string) => fromIso(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "");
export const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
export const digits = (s: string) => s.replace(/\D/g, "");
export function parseBRL(raw: string): number | null {
  let s = raw.replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // "250.000" = duzentos e cinquenta mil
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/* ======================= configurações visuais ======================= */
export const STATUS: Record<ClientStatus, { label: string; cls: string }> = {
  ativo: { label: "Ativo", cls: "bg-acid text-ink" },
  prospect: { label: "Prospect", cls: "bg-[#dfe7ff] text-[#2147c9]" },
  pausado: { label: "Pausado", cls: "bg-[#f2f2ee] text-neutral-600" },
};

export const EVENT_TYPES: Record<EventType, { label: string; dot: string }> = {
  reunião: { label: "Reunião", dot: "bg-[#3b6cf6]" },
  ligação: { label: "Ligação", dot: "bg-acid" },
  "e-mail": { label: "E-mail", dot: "bg-neutral-400" },
  proposta: { label: "Proposta", dot: "bg-[#7c4ddb]" },
  entrega: { label: "Entrega", dot: "bg-ink" },
  nota: { label: "Nota", dot: "bg-amber-400" },
};

export const STAGES: { id: OppStage; label: string; cls: string; prob: number }[] = [
  { id: "ideia", label: "Ideia", cls: "bg-[#f2f2ee] text-neutral-700", prob: 10 },
  { id: "qualificação", label: "Qualificação", cls: "bg-[#dfe7ff] text-[#2147c9]", prob: 25 },
  { id: "proposta", label: "Proposta", cls: "bg-[#3b6cf6] text-white", prob: 50 },
  { id: "negociação", label: "Negociação", cls: "bg-ink text-acid", prob: 75 },
  { id: "ganha", label: "Ganha", cls: "bg-acid text-ink", prob: 100 },
  { id: "perdida", label: "Perdida", cls: "bg-red-100 text-red-700", prob: 0 },
];
export const stageOf = (id: OppStage) => STAGES.find((s) => s.id === id)!;
export const isOpen = (o: Opportunity) => o.stage !== "ganha" && o.stage !== "perdida";

export const TAGS: ContactTag[] = ["decisor", "influenciador", "técnico", "financeiro", "usuário"];

/* ======================= estado (fica no Dashboard) ======================= */
const emptyPlan = (): Plan => ({ year: new Date().getFullYear(), goal: 0, monthly: Array(12).fill(0), actions: [] });

export type StefTab = "inicio" | "clientes" | "atividades" | "projetos" | "contatos" | "oportunidades" | "planejamento" | "fechamento";
export function useStefaniniStore() {
  // gravado no navegador; começa vazio
  const [clients, setClients] = usePersisted<Client[]>("stefanini:clientes", []);
  const [contacts, setContacts] = usePersisted<Contact[]>("stefanini:contatos", []);
  const [events, setEvents] = usePersisted<TimelineEvent[]>("stefanini:historico", []);
  const [opps, setOpps] = usePersisted<Opportunity[]>("stefanini:oportunidades", []);
  const [plan, setPlan] = usePersisted<Plan>("stefanini:planejamento", emptyPlan);
  const [activities, setActivities] = usePersisted<Activity[]>("stefanini:atividades", []);
  const [projects, setProjects] = usePersisted<Project[]>("stefanini:projetos", []);
  /* antes cada cliente tinha um único "Sobre o projeto": se havia algo preenchido, vira o 1º projeto */
  useEffect(() => {
    if (projects.length) return;
    const filled = clients.filter((c) => c.about && (c.about.scope?.length || c.about.stack || c.about.period || c.about.team || c.about.contractValue || c.tech?.overview || c.tech?.flow?.length || c.tech?.components?.length));
    if (!filled.length) return;
    setProjects(
      filled.map((c, i) => ({
        ...emptyProject(c.id, "Projeto principal"),
        id: Date.now() + i,
        summary: c.about.summary,
        scope: c.about.scope ?? [],
        stack: c.about.stack ?? "",
        period: c.about.period ?? "",
        contractValue: c.about.contractValue ?? 0,
        team: c.about.team ?? "",
        tech: c.tech ?? emptyTech(),
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clients.length]);
  const goProject = (id: number) => {
    const p = projects.find((x) => x.id === id);
    if (!p) return;
    setTab("clientes");
    setOpenClientRaw(p.clientId);
    setOpenProject(id);
    window.scrollTo({ top: 0 });
  };
  /** liga uma análise do Leitor de Edital a um projeto (cada edital fica em um projeto só) */
  const linkEdital = (projectId: number, editalId: string) =>
    setProjects((l) =>
      l.map((p) => {
        const ids = (p.editalIds ?? []).filter((x) => x !== editalId);
        return p.id === projectId ? { ...p, editalIds: [...ids, editalId], kind: p.kind ?? "edital" } : { ...p, editalIds: ids };
      })
    );
  const unlinkEdital = (projectId: number, editalId: string) =>
    setProjects((l) => l.map((p) => (p.id === projectId ? { ...p, editalIds: (p.editalIds ?? []).filter((x) => x !== editalId) } : p)));
  const saveProject = (p: Project) => setProjects((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [...l, p]));
  const removeProject = (id: number) => {
    setProjects((l) => l.filter((x) => x.id !== id));
    const strip = <T extends { projectId?: number }>(l: T[]) => l.map((x) => (x.projectId === id ? { ...x, projectId: undefined } : x));
    setOpps(strip);
    setActivities(strip);
    setEvents(strip);
  };
  /* fechamento do ano: estrutura vazia, preenchida à mão */
  const fechamento = useFechamentoStore();
  /* navegação da Stefanini (o painel lateral também usa) */
  const [tab, setTab] = useState<StefTab>("inicio");
  const [openClient, setOpenClientRaw] = useState<number | null>(null);
  /* tela de um projeto (fica dentro da aba Clientes, abaixo do cliente) */
  const [openProject, setOpenProject] = useState<number | null>(null);
  const setOpenClient = (id: number | null) => {
    setOpenClientRaw(id);
    setOpenProject(null);
  };
  const [aboutView, setAboutView] = useState<"negocio" | "tecnico">("negocio");
  const goClient = (id: number, view: "negocio" | "tecnico" = "negocio") => {
    setTab("clientes");
    setOpenClient(id);
    setAboutView(view);
  };
  /* aba Atividades, opcionalmente já filtrada por um cliente */
  const [activityClient, setActivityClient] = useState<number | null>(null);
  const goActivities = (clientId: number | null = null) => {
    setTab("atividades");
    setOpenClient(null);
    setActivityClient(clientId);
  };

  /** cria ou atualiza uma atividade (se mudou de status, aplica as ligações com o Histórico) */
  const saveActivity = (a: Activity) => {
    const old = activities.find((x) => x.id === a.id);
    if (old ? old.status !== a.status : a.status === "feita") return setActivityStatus(a.id, a.status, a);
    setActivities((l) => (l.some((x) => x.id === a.id) ? l.map((x) => (x.id === a.id ? a : x)) : [...l, a]));
  };
  /**
   * Muda o status. Ao concluir, registra no Histórico do cliente ("Atividade concluída: ...");
   * ao reabrir, tira esse registro — assim o Histórico e as Atividades ficam sempre iguais.
   */
  const setActivityStatus = (id: number, status: ActivityStatus, edited?: Activity) => {
    const stored = activities.find((x) => x.id === id);
    const cur = edited ?? stored;
    if (!cur) return;
    const was = stored?.status ?? "a_fazer"; // atividade nova ainda não estava feita
    let next: Activity = { ...cur, status };
    if (status === "feita" && was !== "feita") {
      const today = toIso(new Date());
      next = { ...next, doneAt: today };
      if (cur.clientId) {
        const eventId = Date.now();
        next.eventId = eventId;
        setEvents((l) => [
          ...l,
          { id: eventId, clientId: cur.clientId!, date: today, type: "entrega", title: `Atividade concluída: ${cur.title}`, text: cur.notes, contactId: cur.contactId, projectId: cur.projectId },
        ]);
      }
    } else if (status !== "feita" && was === "feita") {
      const eventId = stored?.eventId;
      if (eventId) setEvents((l) => l.filter((e) => e.id !== eventId));
      next = { ...next, doneAt: undefined, eventId: undefined };
    }
    setActivities((l) => (l.some((x) => x.id === id) ? l.map((x) => (x.id === id ? next : x)) : [...l, next]));
  };
  const removeActivity = (id: number) => setActivities((l) => l.filter((x) => x.id !== id));

  const removeClient = (id: number) => {
    setClients((l) => l.filter((c) => c.id !== id));
    setContacts((l) => l.filter((c) => c.clientId !== id));
    setEvents((l) => l.filter((e) => e.clientId !== id));
    setOpps((l) => l.filter((o) => o.clientId !== id));
    setActivities((l) => l.filter((a) => a.clientId !== id));
    setProjects((l) => l.filter((p) => p.clientId !== id));
    setPlan((p) => ({ ...p, actions: p.actions.map((a) => (a.clientId === id ? { ...a, clientId: undefined } : a)) }));
  };

  /** apaga clientes, contatos, histórico, oportunidades, atividades e planejamento */
  const clearAll = () => {
    setClients([]);
    setContacts([]);
    setEvents([]);
    setOpps([]);
    setActivities([]);
    setProjects([]);
    setPlan(emptyPlan());
  };

  /* vendido no ano = oportunidades ganhas com fechamento no ano do plano */
  const wonInYear = opps.filter((o) => o.stage === "ganha" && fromIso(o.closeDate).getFullYear() === plan.year);
  const sold = wonInYear.reduce((a, o) => a + o.value, 0);

  return { tab, setTab, openClient, setOpenClient, aboutView, setAboutView, goClient, clients, setClients, contacts, setContacts, events, setEvents, opps, setOpps, plan, setPlan, removeClient, clearAll, sold, wonInYear, fechamento,
    projects, setProjects, saveProject, removeProject, openProject, setOpenProject, goProject, linkEdital, unlinkEdital,
    activities, saveActivity, setActivityStatus, removeActivity, activityClient, setActivityClient, goActivities };
}

export type StefaniniStore = ReturnType<typeof useStefaniniStore>;
