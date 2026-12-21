/**
 * Shark — dados e estado.
 * Clientes com banner e um "controle" próprio (contador, etapas com pilotos, etapas + extras),
 * artes (cada card do quadro é uma arte), pagamentos (viram receita no Cofrinho).
 * Tudo em memória.
 */
import { useMemo, useState } from "react";
import { usePersisted } from "@/lib/storage";
import type { StoredFile } from "@/features/stefanini2/crm/model";

/* ======================= quadro: fluxo de produção ======================= */
/**
 * 8 etapas. Registros antigos usavam "revisao" (= com o cliente): são lidos como "cliente",
 * sem regravar nada até a arte ser movida.
 */
export type Stage = "briefing" | "aguardando" | "criacao" | "revisao_interna" | "cliente" | "ajustes" | "aprovado" | "entregue";
export const STAGES: { id: Stage; label: string; short: string; hint: string; color: string }[] = [
  { id: "briefing", label: "Briefing recebido", short: "Briefing", hint: "Pedido chegou", color: "#8a8a85" },
  { id: "aguardando", label: "Aguardando início", short: "Aguardando", hint: "Na fila", color: "#887be1" },
  { id: "criacao", label: "Em criação", short: "Criação", hint: "Mão na massa", color: "#9b8cff" },
  { id: "revisao_interna", label: "Revisão interna", short: "Rev. interna", hint: "Conferindo antes de enviar", color: "#c6bdff" },
  { id: "cliente", label: "Aguardando aprovação do cliente", short: "Com o cliente", hint: "Enviada para aprovação", color: "#ffd84d" },
  { id: "ajustes", label: "Ajustes solicitados", short: "Ajustes", hint: "Voltou com pedidos", color: "#ff4fa3" },
  { id: "aprovado", label: "Aprovado", short: "Aprovado", hint: "Liberado para entrega", color: "#4be38d" },
  { id: "entregue", label: "Entregue", short: "Entregue", hint: "Entrega registrada", color: "#f4f4f0" },
];
const LEGACY_STAGE: Record<string, Stage> = { revisao: "cliente" };
export const normStage = (s: string): Stage => (STAGES.some((x) => x.id === s) ? (s as Stage) : LEGACY_STAGE[s] ?? "briefing");
export const stageInfo = (s: Stage) => STAGES.find((x) => x.id === s) ?? STAGES[0];
export const stageLabel = (s: Stage) => stageInfo(normStage(s)).label;
export const stageIndex = (s: Stage) => STAGES.findIndex((x) => x.id === s);
export const STAGE_CHIP: Record<Stage, string> = {
  briefing: "bg-[#f2f2ee] text-neutral-700",
  aguardando: "bg-[#efe9fb] text-[#5b34b8]",
  criacao: "bg-[#e3eeff] text-[#1d4fb8]",
  revisao_interna: "bg-[#ddf6f3] text-[#11695f]",
  cliente: "bg-amber-100 text-amber-800",
  ajustes: "bg-orange-100 text-orange-800",
  aprovado: "bg-emerald-100 text-emerald-800",
  entregue: "bg-ink text-white",
};

/** passagens naturais do fluxo (as outras pedem confirmação) */
export const NEXT_OK: Record<Stage, Stage[]> = {
  briefing: ["aguardando", "criacao"],
  aguardando: ["criacao", "briefing"],
  criacao: ["revisao_interna", "cliente", "aguardando"],
  revisao_interna: ["cliente", "ajustes", "criacao", "aprovado"],
  cliente: ["aprovado", "ajustes", "revisao_interna"],
  ajustes: ["criacao", "revisao_interna", "cliente"],
  aprovado: ["entregue", "ajustes", "cliente"],
  entregue: [],
};
export const isNaturalMove = (from: Stage, to: Stage) => from === to || NEXT_OK[from].includes(to);

export type Prio = "critica" | "alta" | "media" | "baixa";
export const PRIOS: { id: Prio; label: string; color: string }[] = [
  { id: "critica", label: "Crítica", color: "#ff4fa3" },
  { id: "alta", label: "Alta", color: "#4be38d" },
  { id: "media", label: "Média", color: "#a6f4c6" },
  { id: "baixa", label: "Baixa", color: "#8a8a85" },
];
export const prioInfo = (p?: Prio) => PRIOS.find((x) => x.id === (p ?? "media"))!;

export const DEFAULT_TYPES = [
  "Post para Instagram",
  "Story",
  "Carrossel",
  "Banner",
  "Capa",
  "Thumbnail",
  "Identidade visual",
  "Logotipo",
  "Material impresso",
  "Apresentação",
  "Peça publicitária",
  "Edição de imagem",
  "Outros",
];

/** arquivo guardado (nuvem/aparelho) ou só um link externo; thumb = miniatura pequena (data URL) */
export interface SharkFile {
  id: string;
  name: string;
  at: string;
  file?: StoredFile;
  url?: string;
  thumb?: string;
  kind?: string;
}
export interface Briefing {
  objetivo: string;
  publico: string;
  texto: string;
  referencias: string;
  dimensoes: string;
  formato: string;
  cores: string;
  identidade: string;
  obsCliente: string;
  files: SharkFile[];
}
export const emptyBriefing = (): Briefing => ({ objetivo: "", publico: "", texto: "", referencias: "", dimensoes: "", formato: "", cores: "", identidade: "", obsCliente: "", files: [] });
export type VersionKind = "versao" | "revisao" | "final";
export interface ArtVersion {
  id: string;
  n: number;
  at: string;
  by: string;
  changes: string;
  notes: string;
  kind: VersionKind;
  file?: StoredFile;
  url?: string;
  thumb?: string;
}
export interface Adjustment {
  id: string;
  text: string;
  at: string;
  origin: "cliente" | "interno";
  owner: string;
  prio: Prio;
  due?: string;
  done: boolean;
  doneAt?: string;
  versionN?: number;
}
export type ApprovalResult = "aguardando" | "aprovado" | "reprovado" | "ajustes";
export interface Approval {
  id: string;
  at: string;
  by: string;
  versionN?: number;
  result: ApprovalResult;
  notes: string;
}
export interface Delivery {
  at: string;
  by: string;
  versionN?: number;
  files: SharkFile[];
  formats: string;
  link: string;
  notes: string;
}
export interface ArtLog {
  at: string; // ISO com horário
  text: string;
  from?: Stage;
  to?: Stage;
  by?: string;
}
export interface ArtComment {
  id: string;
  at: string;
  by: string;
  text: string;
}

/* ======================= clientes e controles ======================= */
export type Control =
  | { kind: "contador"; target: number }
  | { kind: "pilotos"; stages: number; pilots: { name: string; perStage: number }[] }
  | { kind: "etapas_extras"; stages: number; min: number; max: number }
  | { kind: "livre" };

export const CONTROL_LABEL: Record<Control["kind"], string> = {
  contador: "Contador de artes (ex.: 0 a 100)",
  pilotos: "Por etapa, com pilotos",
  etapas_extras: "Por etapa + artes extras",
  livre: "Sem contador (só histórico)",
};

export interface SharkClient {
  id: number;
  name: string;
  banner?: string; // imagem (data URL)
  color: string; // cor usada quando não há banner
  contact: string;
  email: string;
  phone: string;
  location: string; // aparece só na página do cliente
  notes: string;
  featured: boolean;
  price: number | null; // valor por arte
  control: Control;
  currentStage: number; // etapa atual (controles por etapa)
  /* identidade e cadastro (opcionais: clientes antigos não têm) */
  ident?: string; // CNPJ, @ ou como o cliente é identificado
  socials?: string;
  info?: string;
  brandColors?: string[];
  fonts?: string;
  files?: SharkFile[]; // logotipos (kind "logo") e referências
}

export type ProjectStatus = "ativo" | "pausado" | "concluido" | "cancelado";
export const PROJECT_STATUS: { id: ProjectStatus; label: string }[] = [
  { id: "ativo", label: "Ativo" },
  { id: "pausado", label: "Pausado" },
  { id: "concluido", label: "Concluído" },
  { id: "cancelado", label: "Cancelado" },
];
export interface SharkProject {
  id: number;
  clientId: number;
  name: string;
  description: string;
  objective: string;
  identity: string;
  references: string;
  start: string;
  deadline: string;
  owner: string;
  status: ProjectStatus;
  createdAt: string;
  history: ArtLog[];
}

/** cada card do quadro é uma arte */
export interface Art {
  id: number;
  clientId: number;
  no: number; // Arte 59
  title: string; // descrição opcional
  status: Stage;
  etapa?: number;
  pilot?: string;
  extra?: boolean;
  deadline?: string; // prazo de criação
  createdAt: string; // data de entrada
  doneAt?: string; // arte ENTREGUE (só com registro de entrega; registros antigos já vinham assim)
  /* produção (opcionais: artes antigas não têm) */
  projectId?: number;
  type?: string;
  description?: string;
  owner?: string; // responsável pela criação
  reviewer?: string; // responsável pela revisão
  prio?: Prio;
  deadlineApproval?: string; // prazo de aprovação
  deliveryDue?: string; // data de entrega combinada
  briefing?: Briefing;
  versions?: ArtVersion[];
  adjustments?: Adjustment[];
  approvals?: Approval[];
  delivery?: Delivery;
  history?: ArtLog[];
  comments?: ArtComment[];
  statusAt?: string; // última mudança de etapa (ISO)
  /* marcos separados: criada ≠ aprovada ≠ entregue */
  producedAt?: string; // arte CRIADA: 1ª versão registrada ou saiu da criação
  approvedAt?: string; // arte APROVADA
  reviewAt?: string; // entrou em revisão interna
  sentAt?: string; // enviada ao cliente
}

export interface SharkPayment {
  id: number;
  clientId: number;
  date: string;
  amount: number;
  note: string;
}

export const CLIENT_COLORS = ["#7c4ddb", "#f97316", "#0d0d0d", "#9B8CFF", "#ec4899", "#14b8a6", "#eab308"];

/* os 3 clientes de hoje — sem histórico inventado: os contadores começam em zero */
const START_CLIENTS: SharkClient[] = [
  {
    id: 1,
    name: "KMKZY",
    color: "#7c4ddb",
    contact: "",
    email: "",
    phone: "",
    location: "",
    notes: "",
    featured: true,
    price: null,
    control: { kind: "contador", target: 100 },
    currentStage: 1,
  },
  {
    id: 2,
    name: "Senta o Pé",
    color: "#f97316",
    contact: "",
    email: "",
    phone: "",
    location: "",
    notes: "Stock Car",
    featured: true,
    price: null,
    control: {
      kind: "pilotos",
      stages: 12,
      pilots: [
        { name: "Alfredinho", perStage: 1 },
        { name: "Lucas", perStage: 4 },
      ],
    },
    currentStage: 1,
  },
  {
    id: 3,
    name: "NKR",
    color: "#0d0d0d",
    contact: "",
    email: "",
    phone: "",
    location: "",
    notes: "",
    featured: true,
    price: null,
    control: { kind: "etapas_extras", stages: 12, min: 5, max: 6 },
    currentStage: 1,
  },
];

/* ======================= datas e dinheiro ======================= */
export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIso(new Date());
export const monthOf = (iso: string) => iso.slice(0, 7);
export const daysUntil = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const today = new Date();
  const a = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.round((new Date(y, m - 1, d).getTime() - a) / 86_400_000);
};
export const shortDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
};
export const fullDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};
export function parseBRL(raw: string): number | null {
  let s = raw.replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

/* ======================= cálculos ======================= */
export const artName = (a: Art) => `Arte ${a.no}`;
export const isDone = (a: Art) => a.status === "entregue";

export function clientNumbers(c: SharkClient, arts: Art[], payments: SharkPayment[]) {
  const mine = arts.filter((a) => a.clientId === c.id);
  const done = mine.filter(isDone);
  const month = monthOf(todayIso());
  const received = payments.filter((p) => p.clientId === c.id).reduce((s, p) => s + p.amount, 0);
  const produced = c.price ? done.length * c.price : 0;
  return {
    total: mine.length,
    done: done.length,
    doneMonth: done.filter((a) => a.doneAt && monthOf(a.doneAt) === month).length,
    open: mine.length - done.length,
    received,
    receivedMonth: payments.filter((p) => p.clientId === c.id && monthOf(p.date) === month).reduce((s, p) => s + p.amount, 0),
    produced,
    toReceive: c.price ? Math.max(0, produced - received) : null,
  };
}

/** artes feitas numa etapa (opcionalmente de um piloto / só extras / só normais) */
export const doneIn = (arts: Art[], clientId: number, etapa: number, filter?: { pilot?: string; extra?: boolean }) =>
  arts.filter(
    (a) =>
      a.clientId === clientId &&
      isDone(a) &&
      a.etapa === etapa &&
      (filter?.pilot === undefined || a.pilot === filter.pilot) &&
      (filter?.extra === undefined || Boolean(a.extra) === filter.extra)
  ).length;

/** resumo curto do controle, para os cards */
export function controlSummary(c: SharkClient, arts: Art[]) {
  const ctl = c.control;
  const done = arts.filter((a) => a.clientId === c.id && isDone(a)).length;
  if (ctl.kind === "contador") return { text: `${done}/${ctl.target} artes`, pct: Math.min(1, done / ctl.target) };
  if (ctl.kind === "pilotos") {
    const need = ctl.pilots.reduce((s, p) => s + p.perStage, 0);
    const got = ctl.pilots.reduce((s, p) => s + Math.min(p.perStage, doneIn(arts, c.id, c.currentStage, { pilot: p.name })), 0);
    return { text: `Etapa ${c.currentStage}: ${ctl.pilots.map((p) => `${p.name} ${doneIn(arts, c.id, c.currentStage, { pilot: p.name })}/${p.perStage}`).join(" · ")}`, pct: need ? got / need : 0 };
  }
  if (ctl.kind === "etapas_extras") {
    const n = doneIn(arts, c.id, c.currentStage, { extra: false });
    const x = doneIn(arts, c.id, c.currentStage, { extra: true });
    return { text: `Etapa ${c.currentStage}: ${n}/${ctl.min === ctl.max ? ctl.min : `${ctl.min}-${ctl.max}`} artes${x ? ` + ${x} extra(s)` : ""}`, pct: Math.min(1, n / ctl.min) };
  }
  return { text: `${done} arte(s) feita(s)`, pct: null as number | null };
}

/* ======================= estado ======================= */
export type SharkTab = "painel" | "quadro" | "projetos" | "clientes" | "entregas" | "calendario" | "tarefas" | "produtividade" | "controle";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const nowIso = () => new Date().toISOString();
const normArt = (a: Art): Art => (STAGES.some((x) => x.id === a.status) ? a : { ...a, status: normStage(a.status) });

/** o que acompanha uma mudança de etapa */
export interface MoveExtra {
  approval?: Omit<Approval, "id" | "at"> & { at?: string };
  adjustments?: Omit<Adjustment, "id" | "at" | "done">[];
  delivery?: Delivery;
  note?: string;
}

export function useSharkStore(me = "") {
  const [clients, setClients] = usePersisted<SharkClient[]>("shark:clientes", START_CLIENTS);
  const [rawArts, setArts] = usePersisted<Art[]>("shark:artes", []);
  const [payments, setPayments] = usePersisted<SharkPayment[]>("shark:pagamentos", []);
  const [projects, setProjects] = usePersisted<SharkProject[]>("shark:projetos", []);
  const [types, setTypes] = usePersisted<string[]>("shark:tipos", DEFAULT_TYPES);
  const [seenAlerts, setSeenAlerts] = usePersisted<string[]>("shark:alertas-vistos", []);
  const [tab, setTab] = useState<SharkTab>("painel");
  const [openClient, setOpenClient] = useState<number | null>(null);
  const [openArt, setOpenArt] = useState<number | null>(null);
  const [openProject, setOpenProject] = useState<number | null>(null);
  const arts = useMemo(() => rawArts.map(normArt), [rawArts]);
  const by = me || "Eu";

  const nextNo = (clientId: number) => arts.filter((a) => a.clientId === clientId).reduce((m, a) => Math.max(m, a.no), 0) + 1;
  const log = (text: string, extra?: Partial<ArtLog>): ArtLog => ({ at: nowIso(), text, by, ...extra });
  const patchArt = (id: number, fn: (a: Art) => Art) => setArts((l) => l.map((a) => (a.id === id ? fn(normArt(a)) : a)));

  /** automação 1: toda arte cadastrada entra no fluxo com registro no histórico */
  const addArt = (a: Omit<Art, "id" | "no" | "createdAt"> & { no?: number; createdAt?: string }) => {
    const status = normStage(a.status);
    const at = nowIso();
    const art: Art = {
      ...a,
      status,
      id: Date.now() + Math.random(),
      no: a.no ?? nextNo(a.clientId),
      createdAt: a.createdAt ?? todayIso(),
      statusAt: at,
      doneAt: status === "entregue" ? todayIso() : undefined,
      history: [log(`Arte cadastrada em "${stageLabel(status)}"`, { to: status })],
    };
    setArts((l) => [...l, art]);
    return art;
  };

  const updateArt = (id: number, patch: Partial<Art>, logText?: string) =>
    patchArt(id, (a) => ({ ...a, ...patch, history: logText ? [...(a.history ?? []), log(logText)] : a.history }));

  /** muda a etapa registrando data/hora, histórico e os marcos (criada / aprovada / entregue) */
  const moveArt = (id: number, to: Stage, extra: MoveExtra = {}) =>
    patchArt(id, (a) => {
      const from = a.status;
      const at = nowIso();
      const day = at.slice(0, 10);
      const h = [...(a.history ?? [])];
      const out: Art = { ...a, status: to, statusAt: at };
      if (from !== to) h.push(log(`${stageLabel(from)} → ${stageLabel(to)}${extra.note ? ` · ${extra.note}` : ""}`, { from, to }));
      const after = (s: Stage) => stageIndex(to) >= stageIndex(s) && to !== "ajustes";
      // arte criada: saiu da criação para frente
      if (!out.producedAt && ["revisao_interna", "cliente", "aprovado", "entregue"].includes(to)) out.producedAt = day;
      if (to === "revisao_interna") out.reviewAt = day; // automação 2
      if (to === "cliente") out.sentAt = day;
      if (extra.adjustments?.length) {
        // automação 3: cada ajuste vira uma pendência da arte
        const lastN = (a.versions ?? []).reduce((m, v) => Math.max(m, v.n), 0) || undefined;
        out.adjustments = [...(a.adjustments ?? []), ...extra.adjustments.map((x) => ({ ...x, id: uid(), at: day, done: false, versionN: x.versionN ?? lastN }))];
        h.push(log(`${extra.adjustments.length} ajuste(s) solicitado(s)`));
      }
      if (extra.approval) {
        const ap: Approval = { ...extra.approval, id: uid(), at: extra.approval.at ?? day };
        out.approvals = [...(a.approvals ?? []), ap];
        h.push(log(`Aprovação: ${ap.result}${ap.versionN ? ` · versão ${String(ap.versionN).padStart(2, "0")}` : ""}${ap.by ? ` · por ${ap.by}` : ""}`));
      }
      if (to === "aprovado") out.approvedAt = extra.approval?.at ?? day; // automação 4: libera a entrega
      if (to === "entregue") {
        // automação 5: só conta como entregue com registro de entrega
        if (extra.delivery) {
          out.delivery = extra.delivery;
          out.doneAt = extra.delivery.at;
          if (!out.approvedAt) out.approvedAt = extra.delivery.at;
          h.push(log(`Entrega registrada em ${fullDate(extra.delivery.at)}${extra.delivery.versionN ? ` · versão ${String(extra.delivery.versionN).padStart(2, "0")}` : ""}`));
        } else out.doneAt = out.doneAt ?? day;
      }
      if (from === "entregue" && to !== "entregue") {
        h.push(log(`Entrega desfeita${a.delivery ? ` (registro de ${fullDate(a.delivery.at)} ficou guardado aqui)` : ""}`));
        out.doneAt = undefined;
        out.delivery = undefined;
      }
      if (from === "aprovado" && !after("aprovado")) out.approvedAt = undefined;
      out.history = h;
      return out;
    });
  /** compatibilidade com telas antigas */
  const setStatus = (id: number, status: Stage) => moveArt(id, status);

  const addVersion = (id: number, v: Omit<ArtVersion, "id" | "n" | "at" | "by"> & { by?: string }) =>
    patchArt(id, (a) => {
      const n = (a.versions ?? []).reduce((m, x) => Math.max(m, x.n), 0) + 1;
      const ver: ArtVersion = { ...v, by: v.by || by, id: uid(), n, at: todayIso() };
      return { ...a, versions: [...(a.versions ?? []), ver], producedAt: a.producedAt ?? todayIso(), history: [...(a.history ?? []), log(`Versão ${String(n).padStart(2, "0")} registrada${v.changes ? ` · ${v.changes}` : ""}`)] };
    });
  const addAdjustments = (id: number, list: Omit<Adjustment, "id" | "at" | "done">[]) =>
    patchArt(id, (a) => {
      const lastN = (a.versions ?? []).reduce((m, v) => Math.max(m, v.n), 0) || undefined;
      return { ...a, adjustments: [...(a.adjustments ?? []), ...list.map((x) => ({ ...x, id: uid(), at: todayIso(), done: false, versionN: x.versionN ?? lastN }))], history: [...(a.history ?? []), log(`${list.length} ajuste(s) solicitado(s)`)] };
    });
  const toggleAdjustment = (id: number, adjId: string) =>
    patchArt(id, (a) => {
      const adj = (a.adjustments ?? []).find((x) => x.id === adjId);
      if (!adj) return a;
      return {
        ...a,
        adjustments: (a.adjustments ?? []).map((x) => (x.id === adjId ? { ...x, done: !x.done, doneAt: x.done ? undefined : todayIso() } : x)),
        history: [...(a.history ?? []), log(`Ajuste ${adj.done ? "reaberto" : "concluído"}: ${adj.text}`)],
      };
    });
  const addApproval = (id: number, ap: Omit<Approval, "id" | "at"> & { at?: string }) =>
    patchArt(id, (a) => ({ ...a, approvals: [...(a.approvals ?? []), { ...ap, id: uid(), at: ap.at ?? todayIso() }], history: [...(a.history ?? []), log(`Aprovação: ${ap.result}`)] }));
  const addComment = (id: number, text: string) =>
    patchArt(id, (a) => ({ ...a, comments: [...(a.comments ?? []), { id: uid(), at: nowIso(), by, text }] }));
  const removeArt = (id: number) => setArts((l) => l.filter((a) => a.id !== id));

  /* projetos */
  const saveProject = (p: Omit<SharkProject, "id" | "createdAt" | "history"> & { id?: number }) => {
    if (p.id) {
      setProjects((l) => l.map((x) => (x.id === p.id ? { ...x, ...p, history: [...x.history, log(x.status !== p.status ? `Status: ${p.status}` : "Projeto editado")] } : x)));
      return p.id;
    }
    const id = Date.now();
    setProjects((l) => [...l, { ...p, id, createdAt: todayIso(), history: [log("Projeto criado")] }]);
    return id;
  };
  const removeProject = (id: number) => {
    setProjects((l) => l.filter((x) => x.id !== id));
    setArts((l) => l.map((a) => (a.projectId === id ? { ...a, projectId: undefined } : a)));
  };

  const goClient = (id: number) => {
    setTab("clientes");
    setOpenClient(id);
  };

  /** pagamentos do Shark espelhados como receitas no Cofrinho */
  const incomes = useMemo(
    () =>
      payments.map((p) => {
        const c = clients.find((x) => x.id === p.clientId);
        return { id: -p.id, description: `Shark · ${c?.name ?? "cliente"}${p.note ? ` · ${p.note}` : ""}`, amount: p.amount, date: p.date, source: "shark" as const };
      }),
    [payments, clients]
  );

  return {
    me: by,
    clients,
    setClients,
    arts,
    setArts,
    payments,
    setPayments,
    projects,
    setProjects,
    types,
    setTypes,
    seenAlerts,
    setSeenAlerts,
    tab,
    setTab,
    openClient,
    setOpenClient,
    openArt,
    setOpenArt,
    openProject,
    setOpenProject,
    goClient,
    nextNo,
    addArt,
    updateArt,
    moveArt,
    setStatus,
    addVersion,
    addAdjustments,
    toggleAdjustment,
    addApproval,
    addComment,
    removeArt,
    saveProject,
    removeProject,
    incomes,
  };
}
export type SharkStore = ReturnType<typeof useSharkStore>;
