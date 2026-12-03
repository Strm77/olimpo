/**
 * Shark — dados e estado.
 * Clientes com banner e um "controle" próprio (contador, etapas com pilotos, etapas + extras),
 * artes (cada card do quadro é uma arte), pagamentos (viram receita no Cofrinho).
 * Tudo em memória.
 */
import { useMemo, useState } from "react";
import { usePersisted } from "@/lib/storage";

/* ======================= quadro ======================= */
export type Stage = "briefing" | "criacao" | "revisao" | "entregue";
export const STAGES: { id: Stage; label: string; hint: string }[] = [
  { id: "briefing", label: "Briefing", hint: "Entendendo o pedido" },
  { id: "criacao", label: "Em criação", hint: "Mão na massa" },
  { id: "revisao", label: "Em revisão", hint: "Com o cliente" },
  { id: "entregue", label: "Entregue", hint: "Arte feita" },
];
export const stageLabel = (s: Stage) => STAGES.find((x) => x.id === s)!.label;
export const STAGE_CHIP: Record<Stage, string> = {
  briefing: "bg-[#f2f2ee] text-neutral-700",
  criacao: "bg-[#ece4ff] text-[#5b34b8]",
  revisao: "bg-amber-100 text-amber-800",
  entregue: "bg-ink text-white",
};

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
  deadline?: string;
  createdAt: string;
  doneAt?: string;
}

export interface SharkPayment {
  id: number;
  clientId: number;
  date: string;
  amount: number;
  note: string;
}

export const CLIENT_COLORS = ["#7c4ddb", "#f97316", "#0d0d0d", "#3b6cf6", "#ec4899", "#14b8a6", "#eab308"];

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
export type SharkTab = "quadro" | "clientes" | "controle" | "tarefas";

export function useSharkStore() {
  const [clients, setClients] = usePersisted<SharkClient[]>("shark:clientes", START_CLIENTS);
  const [arts, setArts] = usePersisted<Art[]>("shark:artes", []);
  const [payments, setPayments] = usePersisted<SharkPayment[]>("shark:pagamentos", []);
  const [tab, setTab] = useState<SharkTab>("quadro");
  const [openClient, setOpenClient] = useState<number | null>(null);

  const nextNo = (clientId: number) => arts.filter((a) => a.clientId === clientId).reduce((m, a) => Math.max(m, a.no), 0) + 1;

  const addArt = (a: Omit<Art, "id" | "no" | "createdAt"> & { no?: number }) => {
    const art: Art = { ...a, id: Date.now() + Math.random(), no: a.no ?? nextNo(a.clientId), createdAt: todayIso(), doneAt: a.status === "entregue" ? todayIso() : undefined };
    setArts((l) => [...l, art]);
    return art;
  };
  const setStatus = (id: number, status: Stage) =>
    setArts((l) => l.map((a) => (a.id === id ? { ...a, status, doneAt: status === "entregue" ? a.doneAt ?? todayIso() : undefined } : a)));
  const removeArt = (id: number) => setArts((l) => l.filter((a) => a.id !== id));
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

  return { clients, setClients, arts, setArts, payments, setPayments, tab, setTab, openClient, setOpenClient, goClient, nextNo, addArt, setStatus, removeArt, incomes };
}
export type SharkStore = ReturnType<typeof useSharkStore>;
