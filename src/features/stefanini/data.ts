/**
 * Stefanini — mini CRM: tipos, dados de exemplo e estado.
 * Tudo em memória (some ao recarregar). Os dados de exemplo são fictícios.
 */
import { useState } from "react";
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

/* ======================= dados de exemplo (fictícios) ======================= */
const year = new Date().getFullYear();
const inMonth = (m: number, d = 15) => toIso(new Date(year, m, d));
const nowMonth = new Date().getMonth();

const SAMPLE_CLIENTS: Client[] = [
  {
    id: 1,
    name: "Correios",
    segment: "Logística · Setor público",
    city: "Brasília, DF",
    status: "ativo",
    since: `${year - 2}-03-10`,
    color: "#f5c400",
    about: {
      summary:
        "Sustentação e evolução do portal de rastreamento e dos sistemas de atendimento ao cliente. O foco atual é reduzir o tempo de resposta do rastreio e migrar serviços legados para a nuvem.",
      scope: ["Sustentação do portal de rastreio (24x7)", "Migração de APIs legadas para nuvem", "Squad de atendimento digital (chatbot)", "Relatórios mensais de SLA"],
      stack: "Java, Spring, Angular, Kubernetes, Azure",
      period: `Contrato de 36 meses, renovação em ${MONTHS[(nowMonth + 4) % 12]}/${nowMonth + 4 > 11 ? year + 1 : year}`,
      contractValue: 2_400_000,
      team: "12 pessoas (2 squads)",
    },
    tech: {
      overview:
        "O cliente consulta o rastreio pelo portal (Angular) ou pelo app. As chamadas passam pelo API Gateway, que autentica e distribui para os microsserviços em Spring Boot rodando no Kubernetes (AKS). O serviço de rastreio lê os eventos do objeto, que chegam das unidades por mensageria (Kafka), e grava um resumo em cache (Redis) para responder rápido. O legado em mainframe ainda é a fonte oficial: um job noturno reconcilia os dados.",
      flow: ["Portal / App", "API Gateway", "Serviço de rastreio", "Cache Redis", "Kafka (eventos)", "Mainframe (legado)"],
      components: [
        "Portal: Angular 17, hospedado em CDN",
        "API Gateway: autenticação OAuth2 e limite de requisições",
        "Serviço de rastreio: Spring Boot 3, 6 réplicas no AKS",
        "Serviço de CEP: já migrado para nuvem",
        "Job de reconciliação: roda às 2h, compara com o mainframe",
      ],
      integrations: ["Mainframe (CICS) via MQ", "SMS e push de notificações", "Chatbot de atendimento (piloto)"],
      environments: ["Produção: https://rastreio.exemplo.com", "Homologação: https://hml.rastreio.exemplo.com", "Monitoração: painel do Grafana (pedir acesso ao Carlos)"],
      repos: ["rastreio-portal", "rastreio-api", "cep-service", "infra-aks (Terraform)"],
      risks: ["Pico de acessos na Black Friday e no Natal (escalar antes)", "Mainframe fora do ar aos domingos de 0h às 4h", "Certificado do gateway vence em março"],
      updatedAt: daysAgo(3),
    },
  },
  {
    id: 2,
    name: "Banco Horizonte",
    segment: "Financeiro",
    city: "São Paulo, SP",
    status: "ativo",
    since: `${year - 1}-08-01`,
    color: "#3b6cf6",
    about: {
      summary: "Projeto de modernização do internet banking e testes automatizados do app.",
      scope: ["Testes automatizados mobile", "Squad de front-end web"],
      stack: "React, Node.js, Appium",
      period: "Contrato anual",
      contractValue: 950_000,
      team: "6 pessoas",
    },
    tech: {
      overview: "Internet banking em React consumindo APIs Node.js (BFF). Testes automatizados do app rodam no pipeline a cada pull request.",
      flow: ["App / Web", "BFF Node.js", "Core bancário"],
      components: ["BFF: Node.js 20", "Testes: Appium + Jest no pipeline"],
      integrations: ["Core bancário (SOAP)"],
      environments: ["Homologação: ambiente do cliente (VPN)"],
      repos: ["ib-web", "ib-bff", "app-tests"],
      risks: ["Janela de deploy só às quintas"],
      updatedAt: daysAgo(20),
    },
  },
  {
    id: 3,
    name: "Varejo Nova Era",
    segment: "Varejo",
    city: "Curitiba, PR",
    status: "prospect",
    since: daysAgo(40),
    color: "#7c4ddb",
    about: {
      summary: "Prospecção para outsourcing de dados e BI das lojas.",
      scope: ["Diagnóstico de dados", "Painéis de vendas"],
      stack: "Power BI, Databricks",
      period: "Em negociação",
      contractValue: 0,
      team: "—",
    },
    tech: { ...emptyTech(), overview: "Ainda em prospecção: entender as fontes de dados das lojas (ERP, PDV, e-commerce)." },
  },
];

const SAMPLE_CONTACTS: Contact[] = [
  { id: 1, clientId: 1, name: "Mariana Exemplo", role: "Gerente de TI", does: "Aprova escopo, orçamento e aditivos. Procure para renovação e novos projetos.", phone: "(61) 95555-0101", email: "mariana@exemplo.com", tags: ["decisor"], primary: true },
  { id: 2, clientId: 1, name: "Rafael Exemplo", role: "Coordenador de Sistemas", does: "Dono do portal de rastreio. Prioriza o backlog e valida entregas.", phone: "(61) 95555-0102", email: "rafael@exemplo.com", tags: ["influenciador", "técnico"] },
  { id: 3, clientId: 1, name: "Juliana Exemplo", role: "Analista de Contratos", does: "Medições, notas fiscais e prazos contratuais.", phone: "(61) 95555-0103", email: "juliana@exemplo.com", tags: ["financeiro"] },
  { id: 4, clientId: 1, name: "Carlos Exemplo", role: "Arquiteto de Soluções", does: "Decide padrões técnicos da migração para nuvem.", phone: "(61) 95555-0104", email: "carlos@exemplo.com", tags: ["técnico"] },
  { id: 5, clientId: 2, name: "Patrícia Exemplo", role: "Head de Canais Digitais", does: "Patrocinadora do projeto e decisora de compra.", phone: "(11) 95555-0201", email: "patricia@exemplo.com", tags: ["decisor"], primary: true },
  { id: 6, clientId: 2, name: "Diego Exemplo", role: "Líder de QA", does: "Acompanha a qualidade e os testes do app.", phone: "(11) 95555-0202", email: "diego@exemplo.com", tags: ["técnico", "usuário"] },
  { id: 7, clientId: 3, name: "Fernanda Exemplo", role: "Diretora de Operações", does: "Primeiro contato; quer reduzir rupturas de estoque.", phone: "(41) 95555-0301", email: "fernanda@exemplo.com", tags: ["decisor"], primary: true },
];

const SAMPLE_EVENTS: TimelineEvent[] = [
  { id: 1, clientId: 1, date: daysAgo(2), type: "reunião", title: "Status semanal do portal", text: "SLA em 99,7%. Rafael pediu priorizar a nova tela de rastreio em lote.", contactId: 2 },
  { id: 2, clientId: 1, date: daysAgo(6), type: "proposta", title: "Proposta do chatbot enviada", text: "Enviada proposta de squad de atendimento digital (R$ 480 mil). Mariana vai levar ao comitê.", contactId: 1 },
  { id: 3, clientId: 1, date: daysAgo(13), type: "entrega", title: "Migração da API de CEP concluída", text: "Primeira API migrada para nuvem sem indisponibilidade. Tempo de resposta caiu 40%.", contactId: 4 },
  { id: 4, clientId: 1, date: daysAgo(21), type: "ligação", title: "Alinhamento de medição", text: "Juliana confirmou a medição do mês e o novo calendário de notas.", contactId: 3 },
  { id: 5, clientId: 1, date: daysAgo(45), type: "nota", title: "Renovação no radar", text: "Contrato vence em alguns meses. Começar a preparar o case de resultados.", contactId: 1 },
  { id: 6, clientId: 2, date: daysAgo(4), type: "reunião", title: "Planejamento do Q1", text: "Patrícia quer ampliar automação de testes para o app PJ.", contactId: 5 },
  { id: 7, clientId: 2, date: daysAgo(30), type: "entrega", title: "Release 3.2 do app", text: "Entrega sem bugs críticos.", contactId: 6 },
  { id: 8, clientId: 3, date: daysAgo(9), type: "e-mail", title: "Apresentação institucional", text: "Enviado material de cases de varejo.", contactId: 7 },
];

const SAMPLE_OPPS: Opportunity[] = [
  { id: 1, clientId: 1, title: "Squad de atendimento digital (chatbot)", value: 480_000, stage: "negociação", probability: 75, closeDate: inMonth(Math.min(nowMonth + 1, 11), 20), notes: "Depende do comitê de investimentos.", contactId: 1 },
  { id: 2, clientId: 1, title: "Renovação do contrato de sustentação", value: 820_000, stage: "proposta", probability: 60, closeDate: inMonth(Math.min(nowMonth + 3, 11), 10), notes: "Preparar case de SLA e economia gerada.", contactId: 1 },
  { id: 3, clientId: 1, title: "Aditivo: migração de APIs fase 2", value: 260_000, stage: "ganha", probability: 100, closeDate: inMonth(Math.max(nowMonth - 2, 0), 12), notes: "Assinado.", contactId: 4 },
  { id: 4, clientId: 2, title: "Automação de testes do app PJ", value: 310_000, stage: "qualificação", probability: 30, closeDate: inMonth(Math.min(nowMonth + 2, 11), 5), notes: "", contactId: 5 },
  { id: 5, clientId: 2, title: "Squad front-end (renovação)", value: 540_000, stage: "ganha", probability: 100, closeDate: inMonth(Math.max(nowMonth - 5, 0), 3), notes: "", contactId: 5 },
  { id: 6, clientId: 3, title: "Diagnóstico de dados das lojas", value: 120_000, stage: "ideia", probability: 10, closeDate: inMonth(Math.min(nowMonth + 4, 11), 1), notes: "Fernanda pediu uma prova de conceito.", contactId: 7 },
  { id: 7, clientId: 2, title: "Consultoria de segurança", value: 150_000, stage: "perdida", probability: 0, closeDate: inMonth(Math.max(nowMonth - 3, 0), 20), notes: "Perdemos para concorrente por preço." },
];

function samplePlan(): Plan {
  const goal = 3_000_000;
  const monthly = Array.from({ length: 12 }, () => goal / 12);
  return {
    year,
    goal,
    monthly,
    actions: [
      { id: 1, month: nowMonth, text: "Fechar o squad de chatbot com os Correios", done: false, clientId: 1 },
      { id: 2, month: nowMonth, text: "Visitar o Varejo Nova Era com a prova de conceito", done: false, clientId: 3 },
      { id: 3, month: Math.max(nowMonth - 1, 0), text: "Apresentar resultados do semestre ao Banco Horizonte", done: true, clientId: 2 },
      { id: 4, month: Math.min(nowMonth + 1, 11), text: "Montar o case de renovação dos Correios", done: false, clientId: 1 },
      { id: 5, month: Math.min(nowMonth + 2, 11), text: "Prospectar 3 novos clientes de varejo", done: false },
    ],
  };
}

/* ======================= estado (fica no Dashboard) ======================= */
export type StefTab = "inicio" | "clientes" | "projetos" | "contatos" | "oportunidades" | "planejamento" | "fechamento";
export function useStefaniniStore() {
  const [clients, setClients] = useState<Client[]>(SAMPLE_CLIENTS);
  const [contacts, setContacts] = useState<Contact[]>(SAMPLE_CONTACTS);
  const [events, setEvents] = useState<TimelineEvent[]>(SAMPLE_EVENTS);
  const [opps, setOpps] = useState<Opportunity[]>(SAMPLE_OPPS);
  const [plan, setPlan] = useState<Plan>(samplePlan);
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

  const reset = (sample: boolean) => {
    setClients(sample ? SAMPLE_CLIENTS : []);
    setContacts(sample ? SAMPLE_CONTACTS : []);
    setEvents(sample ? SAMPLE_EVENTS : []);
    setOpps(sample ? SAMPLE_OPPS : []);
    setPlan(sample ? samplePlan() : { year, goal: 0, monthly: Array(12).fill(0), actions: [] });
  };

  /* vendido no ano = oportunidades ganhas com fechamento no ano do plano */
  const wonInYear = opps.filter((o) => o.stage === "ganha" && fromIso(o.closeDate).getFullYear() === plan.year);
  const sold = wonInYear.reduce((a, o) => a + o.value, 0);

  return { tab, setTab, openClient, setOpenClient, aboutView, setAboutView, goClient, clients, setClients, contacts, setContacts, events, setEvents, opps, setOpps, plan, setPlan, removeClient, reset, sold, wonInYear, fechamento };
}

export type StefaniniStore = ReturnType<typeof useStefaniniStore>;
