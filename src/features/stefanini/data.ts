/**
 * Stefanini — mini CRM: tipos, dados de exemplo e estado.
 * Tudo em memória (some ao recarregar). Os dados de exemplo são fictícios.
 */
import { useState } from "react";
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
}

export interface TimelineEvent {
  id: number;
  clientId: number;
  date: string;
  type: EventType;
  title: string;
  text: string;
  contactId?: number;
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
}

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

export type StefTab = "inicio" | "clientes" | "projetos" | "contatos" | "oportunidades" | "planejamento" | "fechamento";
export function useStefaniniStore() {
  // gravado no navegador; começa vazio
  const [clients, setClients] = usePersisted<Client[]>("stefanini:clientes", []);
  const [contacts, setContacts] = usePersisted<Contact[]>("stefanini:contatos", []);
  const [events, setEvents] = usePersisted<TimelineEvent[]>("stefanini:historico", []);
  const [opps, setOpps] = usePersisted<Opportunity[]>("stefanini:oportunidades", []);
  const [plan, setPlan] = usePersisted<Plan>("stefanini:planejamento", emptyPlan);
  /* fechamento do ano: estrutura vazia, preenchida à mão */
  const fechamento = useFechamentoStore();
  /* navegação da Stefanini (o painel lateral também usa) */
  const [tab, setTab] = useState<StefTab>("inicio");
  const [openClient, setOpenClient] = useState<number | null>(null);
  const [aboutView, setAboutView] = useState<"negocio" | "tecnico">("negocio");
  const goClient = (id: number, view: "negocio" | "tecnico" = "negocio") => {
    setTab("clientes");
    setOpenClient(id);
    setAboutView(view);
  };

  const removeClient = (id: number) => {
    setClients((l) => l.filter((c) => c.id !== id));
    setContacts((l) => l.filter((c) => c.clientId !== id));
    setEvents((l) => l.filter((e) => e.clientId !== id));
    setOpps((l) => l.filter((o) => o.clientId !== id));
    setPlan((p) => ({ ...p, actions: p.actions.map((a) => (a.clientId === id ? { ...a, clientId: undefined } : a)) }));
  };

  /** apaga clientes, contatos, histórico, oportunidades e planejamento */
  const clearAll = () => {
    setClients([]);
    setContacts([]);
    setEvents([]);
    setOpps([]);
    setPlan(emptyPlan());
  };

  /* vendido no ano = oportunidades ganhas com fechamento no ano do plano */
  const wonInYear = opps.filter((o) => o.stage === "ganha" && fromIso(o.closeDate).getFullYear() === plan.year);
  const sold = wonInYear.reduce((a, o) => a + o.value, 0);

  return { tab, setTab, openClient, setOpenClient, aboutView, setAboutView, goClient, clients, setClients, contacts, setContacts, events, setEvents, opps, setOpps, plan, setPlan, removeClient, clearAll, sold, wonInYear, fechamento };
}

export type StefaniniStore = ReturnType<typeof useStefaniniStore>;
