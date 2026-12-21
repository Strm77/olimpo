/**
 * Stefanini 2 · CRM — modelo de dados.
 *
 * Entidades: clientes, contatos (organograma = superiorId), documentos (com versões),
 * negócios (projeto → oportunidade no MESMO registro), análises, decisões GO/NO GO,
 * atividades (registro único, visto em vários contextos), histórico e configurações.
 *
 * Regra central: um "Negócio" nasce como projeto. Com GO ele passa a ser oportunidade
 * (fase comercial) sem gerar outro registro; com NO GO fica no histórico como reprovado.
 */

export type Sector = "publico" | "privado";
export type Id = string;

export const uid = (): Id =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/* ---------- datas e anos ---------- */
const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toIso(new Date());
export const nowIso = () => new Date().toISOString();
/** ano de uma data AAAA-MM-DD (ou ISO completo) */
export const yearOf = (iso?: string | null) => (iso && /^\d{4}/.test(iso) ? Number(iso.slice(0, 4)) : null);
export const fmtDay = (iso?: string | null) =>
  iso ? new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, "") : "";
export const fmtDayShort = (iso?: string | null) =>
  iso ? new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(/\./g, "") : "";
export function daysFromToday(iso?: string | null) {
  if (!iso) return null;
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return Math.round((+new Date(iso.slice(0, 10) + "T00:00:00") - +t) / 86_400_000);
}

/* ---------- dinheiro: null = não informado, 0 = R$ 0,00 ---------- */
export const money = (n: number | null | undefined, short = false) =>
  n == null
    ? "Não informado"
    : short && Math.abs(n) >= 1_000_000
      ? `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
      : short && Math.abs(n) >= 10_000
        ? `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`
        : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "R$ 1.234,50" → 1234.5 · "" → null (não informado) · "0" → 0 */
export function parseMoney(raw: string): number | null {
  const s = raw.replace(/[^\d,.-]/g, "");
  if (!s.trim()) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/\.(?=\d{3}(\D|$))/g, ""));
  return Number.isFinite(n) ? n : null;
}
export const cnpjDigits = (s?: string) => (s ?? "").replace(/\D/g, "");
export function fmtCnpj(s: string) {
  const d = cnpjDigits(s).slice(0, 14);
  if (d.length !== 14) return s;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}
/** confere os dígitos verificadores do CNPJ */
export function cnpjValid(s: string) {
  const d = cnpjDigits(s);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const sum = w.reduce((a, x, i) => a + x * Number(d[i]), 0);
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}
export const norm = (s?: string) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/* ======================= Clientes ======================= */
export const CLIENT_STATUS = {
  prospect: { label: "Prospect", cls: "bg-[#C6BDFF] text-black" },
  ativo: { label: "Ativo", cls: "bg-emerald-100 text-emerald-800" },
  em_risco: { label: "Em risco", cls: "bg-amber-100 text-amber-800" },
  inativo: { label: "Inativo", cls: "bg-neutral-200 text-neutral-600" },
} as const;
export type ClientStatus = keyof typeof CLIENT_STATUS;

export const INSTITUTION_TYPES: Record<Sector, string[]> = {
  publico: ["Órgão da administração direta", "Autarquia", "Fundação pública", "Empresa pública", "Sociedade de economia mista", "Agência reguladora", "Tribunal / Poder Judiciário", "Poder Legislativo"],
  privado: ["Empresa privada", "Cooperativa", "Instituição financeira", "Terceiro setor / ONG", "Grupo econômico"],
};
export const ESFERAS = ["Federal", "Estadual", "Distrital", "Municipal", "Não se aplica"];

export interface PastContract {
  id: Id;
  objeto: string;
  fornecedor: string;
  valor: number | null;
  ano: string;
  fonte: string;
}
export interface Note {
  id: Id;
  at: string;
  autor: string;
  texto: string;
}
export interface Client {
  id: Id;
  nome: string; // nome da instituição
  fantasia: string;
  razao: string;
  cnpj: string;
  sector: Sector;
  tipoInstituicao: string;
  esfera: string;
  endereco: string;
  site: string;
  telefone: string;
  email: string;
  responsavel: string;
  origem: string;
  dataEntrada: string;
  anoEntrada: number;
  obs: string;
  status: ClientStatus;
  estrategia: string; // informações estratégicas
  contratacoes: PastContract[];
  notas: Note[];
  criadoEm: string;
  /* ---- identidade visual (Stefanini 3): logo enviado e cores da marca ---- */
  logo?: string;
  brand?: { primary: string; accent: string };
  cor?: string;
  segmento?: string;
  cidade?: string;
}
export const emptyClient = (responsavel = ""): Client => ({
  id: uid(),
  nome: "",
  fantasia: "",
  razao: "",
  cnpj: "",
  sector: "publico",
  tipoInstituicao: "",
  esfera: "",
  endereco: "",
  site: "",
  telefone: "",
  email: "",
  responsavel,
  origem: "",
  dataEntrada: today(),
  anoEntrada: new Date().getFullYear(),
  obs: "",
  status: "prospect",
  estrategia: "",
  contratacoes: [],
  notas: [],
  criadoEm: nowIso(),
});
export const clientName = (c?: Client | null) => (c ? c.fantasia || c.nome : "Cliente removido");

/* ======================= Contatos / organograma ======================= */
export const IMPORTANCIA = {
  baixa: { label: "Baixa", cls: "bg-neutral-200 text-neutral-600" },
  media: { label: "Média", cls: "bg-[#C6BDFF] text-black" },
  alta: { label: "Alta", cls: "bg-amber-100 text-amber-800" },
  critica: { label: "Crítica", cls: "bg-rose-100 text-rose-800" },
} as const;
export type Importancia = keyof typeof IMPORTANCIA;

export interface Contact {
  id: Id;
  clientId: Id; // obrigatório
  nome: string;
  cargo: string;
  departamento: string; // departamento / secretaria
  area: string; // área de atuação
  email: string;
  telefone: string;
  superiorId?: Id; // organograma
  influencia: number; // 0 (não avaliado) a 5
  importancia: Importancia;
  classificacoes: string[]; // configuráveis, não obrigatórias
  obs: string;
  criadoEm: string;
  /* ---- relacionamento (Stefanini 3) ---- */
  temp?: number; // temperatura 0–100
  nivel?: number; // 1 Conhecido … 5 Parceiro
  principal?: boolean;
}
export const emptyContact = (clientId: Id): Contact => ({
  id: uid(),
  clientId,
  nome: "",
  cargo: "",
  departamento: "",
  area: "",
  email: "",
  telefone: "",
  influencia: 0,
  importancia: "media",
  classificacoes: [],
  obs: "",
  criadoEm: nowIso(),
});
export const isStrategic = (c: Contact) => c.importancia === "alta" || c.importancia === "critica" || c.influencia >= 4 || c.classificacoes.includes("Decisor");

/* ======================= Documentos ======================= */
export const DOC_TYPES = ["PDTI", "PCA", "Edital", "Termo de referência / ETP", "Proposta", "Contrato", "Ata", "Organograma", "Relatório", "Apresentação", "Planilha", "Outro"];

export interface StoredFile {
  name: string;
  size: number;
  mime: string;
  /** "nuvem": bucket crm-documentos (path) · "aparelho": IndexedDB deste navegador (key) */
  where: "nuvem" | "aparelho";
  path: string;
}
export interface DocVersion {
  n: number;
  at: string;
  autor: string;
  file?: StoredFile;
  link?: string;
  obs?: string;
}
export interface Doc {
  id: Id;
  clientId: Id;
  dealIds: Id[]; // associação com projetos/oportunidades (sem duplicar o documento)
  nome: string;
  tipo: string;
  dataDocumento: string;
  validadeInicio: string;
  validadeFim: string;
  obs: string;
  versoes: DocVersion[]; // a última é a atual; o original é sempre preservado
  /** preparado para a leitura inteligente (necessidades, projetos previstos, investimentos, prioridades) */
  leitura?: { status: "nao_lido" | "lendo" | "lido" | "erro"; resumo?: string; necessidades?: string[]; projetos?: string[]; investimentos?: string[]; prioridades?: string[]; at?: string };
  criadoEm: string;
  origem: "cliente" | "projeto" | "oportunidade";
}
export const currentVersion = (d: Doc) => d.versoes[d.versoes.length - 1];

/* ======================= Negócios: projeto → oportunidade ======================= */
export type AnalysisResult = "pendente" | "em_analise" | "go" | "nogo";
export const RESULT: Record<AnalysisResult, { label: string; cls: string }> = {
  pendente: { label: "Pendente", cls: "bg-neutral-200 text-neutral-700" },
  em_analise: { label: "Em análise", cls: "bg-[#C6BDFF] text-black" },
  go: { label: "GO", cls: "bg-emerald-500 text-white" },
  nogo: { label: "NO GO", cls: "bg-rose-600 text-white" },
};

export const PROJECT_KINDS = ["Edital público", "Oportunidade privada", "Demanda institucional", "Projeto comercial em avaliação"];

/** campos da análise pública e da privada */
export const ANALYSIS_FIELDS: Record<Sector, { key: string; label: string; area?: boolean }[]> = {
  publico: [
    { key: "edital", label: "Identificação do edital" },
    { key: "orgao", label: "Órgão responsável" },
    { key: "objeto", label: "Objeto", area: true },
    { key: "requisitos", label: "Requisitos (habilitação, atestados, técnicos)", area: true },
    { key: "prazos", label: "Prazos (sessão, impugnação, execução)", area: true },
    { key: "viabTecnica", label: "Viabilidade técnica", area: true },
    { key: "viabComercial", label: "Viabilidade comercial", area: true },
    { key: "documentacao", label: "Documentação", area: true },
  ],
  privado: [
    { key: "empresa", label: "Empresa contratante" },
    { key: "escopo", label: "Escopo", area: true },
    { key: "necessidade", label: "Necessidade identificada", area: true },
    { key: "requisitos", label: "Requisitos técnicos", area: true },
    { key: "viabComercial", label: "Viabilidade comercial", area: true },
    { key: "riscos", label: "Riscos", area: true },
  ],
};

export interface Analysis {
  id: Id;
  tipo: Sector;
  campos: Record<string, string>;
  parecer: string;
  resultado: AnalysisResult; // recomendação desta análise
  responsavel: string;
  data: string;
  editalId?: string; // leitura do robô de editais vinculada
  criadoEm: string;
}
export interface Decision {
  id: Id;
  resultado: AnalysisResult;
  data: string;
  ano: number;
  responsavel: string;
  justificativa: string;
  analysisId?: Id;
  at: string;
}

export type StageId = string; // estágios configuráveis (inicialmente 4 fixos)
export const DEFAULT_STAGES: { id: StageId; label: string; prob: number }[] = [
  { id: "ideia", label: "Ideia", prob: 10 },
  { id: "qualificacao", label: "Qualificação", prob: 30 },
  { id: "proposta", label: "Proposta", prob: 55 },
  { id: "negociacao", label: "Negociação", prob: 80 },
];
export type CloseResult = "ganha" | "perdida" | "nogo";
export const CLOSE: Record<CloseResult, { label: string; cls: string }> = {
  ganha: { label: "Ganha", cls: "bg-emerald-500 text-white" },
  perdida: { label: "Perdida", cls: "bg-neutral-800 text-white" },
  nogo: { label: "Encerrada como NO GO", cls: "bg-rose-600 text-white" },
};

export interface SalesforceSync {
  status: "aguardando" | "enviando" | "criada" | "ja_existia" | "erro" | "nao_configurado";
  externalId?: string;
  url?: string;
  /** link da oportunidade no Salesforce informado à mão: preenchido = Salesforce já informado */
  link?: string;
  linkAt?: string;
  tentativas: number;
  ultimoErro?: string;
  at?: string;
}

export interface Opportunity {
  nome: string;
  contatoId?: Id; // opcional, do mesmo cliente
  valor: number | null; // null = não informado · valor geral do contrato
  /** valor SDA: a minha parte dentro do valor geral (null/ausente = não informado) */
  valorSda?: number | null;
  responsavel: string;
  estagio: StageId;
  dataCriacao: string; // = data da conversão
  fechamentoPrevisto: string;
  obs: string;
  encerramento?: { resultado: CloseResult; data: string; ano: number; motivo: string; at: string };
  salesforce?: SalesforceSync;
}

export interface Deal {
  id: Id;
  clientId: Id; // obrigatório
  // ---- dados do projeto ----
  nome: string;
  orgao: string;
  edital: string;
  tema: string;
  descricao: string;
  tipo: Sector;
  categoria: string; // edital público, oportunidade privada…
  origem: string;
  responsavel: string;
  dataEntrada: string;
  anoEntrada: number; // gravado na criação e nunca recalculado
  prazo: string;
  obs: string;
  contatoIds: Id[];
  editalIds: string[]; // leituras do robô de editais
  // ---- análise e decisão ----
  status: AnalysisResult; // pendente | em_analise | go | nogo
  analises: Analysis[];
  decisoes: Decision[];
  dataDecisao?: string;
  anoDecisao?: number;
  // ---- fase comercial (só depois do GO) ----
  dataConversao?: string;
  anoConversao?: number;
  opp?: Opportunity;
  criadoEm: string;
}
export const isOpportunity = (d: Deal) => d.status === "go" && !!d.opp;
export const isOpenOpp = (d: Deal) => isOpportunity(d) && !d.opp!.encerramento;
export const isProject = (d: Deal) => !isOpportunity(d);
export const isInAnalysis = (d: Deal) => d.status === "pendente" || d.status === "em_analise";
/** ano de referência da oportunidade: ano da conversão (GO) */
export const oppYear = (d: Deal) => d.anoConversao ?? d.anoDecisao ?? d.anoEntrada;
export const dealName = (d?: Deal | null) => (d ? d.opp?.nome || d.nome : "Removido");
export const emptyDeal = (clientId: Id, responsavel = "", tipo: Sector = "publico"): Deal => ({
  id: uid(),
  clientId,
  nome: "",
  orgao: "",
  edital: "",
  tema: "",
  descricao: "",
  tipo,
  categoria: tipo === "publico" ? PROJECT_KINDS[0] : PROJECT_KINDS[1],
  origem: "",
  responsavel,
  dataEntrada: today(),
  anoEntrada: new Date().getFullYear(),
  prazo: "",
  obs: "",
  contatoIds: [],
  editalIds: [],
  status: "pendente",
  analises: [],
  decisoes: [],
  criadoEm: nowIso(),
});

/* ======================= Atividades (registro único) ======================= */
export const ACT_TYPES = ["Tarefa", "Reunião", "Ligação", "E-mail", "Visita", "Anotação", "Acompanhamento", "Compromisso"];
export const ACT_STATUS = {
  pendente: { label: "Pendente", cls: "bg-amber-100 text-amber-800" },
  andamento: { label: "Em andamento", cls: "bg-[#C6BDFF] text-black" },
  concluida: { label: "Concluída", cls: "bg-emerald-100 text-emerald-800" },
  cancelada: { label: "Cancelada", cls: "bg-neutral-200 text-neutral-500 line-through" },
} as const;
export type ActStatus = keyof typeof ACT_STATUS;
export const PRIORITY = {
  baixa: { label: "Baixa", dot: "bg-neutral-400" },
  media: { label: "Média", dot: "bg-amber-400" },
  alta: { label: "Alta", dot: "bg-rose-500" },
} as const;
export type Priority = keyof typeof PRIORITY;

/** sugestões de título por contexto */
export const ACT_SUGGESTIONS = {
  cliente: ["Reunião institucional", "Ligação de relacionamento", "Visita ao cliente", "E-mail de acompanhamento"],
  projeto: ["Análise do edital", "Solicitação de documentação", "Reunião técnica", "Verificação de requisitos", "Prazo de entrega"],
  oportunidade: ["Preparação de proposta", "Apresentação comercial", "Reunião de negociação", "Follow-up", "Retorno do cliente"],
};

export interface Activity {
  id: Id;
  titulo: string;
  descricao: string;
  tipo: string;
  responsavel: string;
  criadoEm: string;
  vencimento: string; // AAAA-MM-DD (opcional)
  hora: string;
  status: ActStatus;
  prioridade: Priority;
  clientId: Id;
  dealId?: Id; // projeto/oportunidade (mesmo registro)
  contatoId?: Id;
  /** onde foi criada (cliente, projeto ou oportunidade) — só para identificar a origem */
  origem: "cliente" | "projeto" | "oportunidade";
  concluidaEm?: string;
}
export const isActOpen = (a: Activity) => a.status === "pendente" || a.status === "andamento";
export const isActLate = (a: Activity) => isActOpen(a) && !!a.vencimento && (daysFromToday(a.vencimento) ?? 0) < 0;
export const actOrder = (a: Activity, b: Activity) =>
  Number(!isActOpen(a)) - Number(!isActOpen(b)) || (a.vencimento || "9999").localeCompare(b.vencimento || "9999") || b.criadoEm.localeCompare(a.criadoEm);

/* ======================= Histórico (alterações importantes) ======================= */
export interface LogEntry {
  id: Id;
  at: string;
  autor: string;
  clientId?: Id;
  dealId?: Id;
  contatoId?: Id;
  docId?: Id;
  tipo: "cliente" | "contato" | "projeto" | "analise" | "decisao" | "conversao" | "estagio" | "encerramento" | "documento" | "atividade" | "salesforce";
  texto: string;
}

/* ======================= Configurações ======================= */
export interface CrmConfig {
  origens: string[];
  classificacoes: string[];
  responsaveis: string[];
  estagios: typeof DEFAULT_STAGES;
  temas: string[];
}
export const DEFAULT_CONFIG: CrmConfig = {
  origens: ["Account", "Hunter", "Brunno"],
  classificacoes: ["Decisor", "Influenciador", "Técnico", "Comprador", "Patrocinador", "Operacional"],
  responsaveis: [],
  estagios: DEFAULT_STAGES,
  temas: ["Fábrica de software", "Sustentação", "Infraestrutura", "Cloud", "Dados e BI", "Inteligência artificial", "Segurança da informação", "Service desk", "Outsourcing de TI"],
};

/** anos presentes nos registros + o ano atual (a navegação anual nasce sozinha) */
export function yearsOf(values: (number | null | undefined)[]) {
  const s = new Set<number>([new Date().getFullYear()]);
  for (const v of values) if (v) s.add(v);
  return [...s].sort((a, b) => b - a);
}
