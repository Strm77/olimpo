/**
 * Cofrinho — tipos, catálogos (bancos, categorias, assinaturas) e dados de exemplo.
 * Tudo em memória: os dados somem ao recarregar a página.
 */

/* ======================= tipos ======================= */
export type BillType =
  | "moradia"
  | "energia"
  | "agua"
  | "internet"
  | "telefone"
  | "cartao"
  | "saude"
  | "educacao"
  | "seguro"
  | "impostos"
  | "transporte"
  | "divida"
  | "outros";

export interface Bill {
  id: number;
  name: string;
  type: BillType;
  due: string; // AAAA-MM-DD
  amount: number;
  paidAt?: string; // data em que foi marcada como paga
  invoiceId?: number; // conta espelhada de uma fatura de cartão
  debtId?: number; // parcela espelhada de uma dívida
  installment?: number; // nº da parcela (1..n)
  /* ---- campos novos (todos opcionais: contas antigas continuam válidas) ---- */
  method?: string; // forma de pagamento
  notes?: string;
  seriesId?: number; // ocorrência de uma conta recorrente/parcelada
  subId?: number; // cobrança de uma assinatura no débito
  occurrence?: number; // nº da ocorrência na série (1..n)
  cardId?: number; // fatura de um cartão cadastrado
  cardMonth?: string; // AAAA-MM da fatura do cartão
  canceledAt?: string; // cancelada: sai dos totais, mas fica no histórico
  history?: { at: string; what: string }[];
  /** ocorrência ainda não gravada (vem da regra de recorrência) */
  virtual?: boolean;
}

export interface Debt {
  id: number;
  name: string;
  creditor: string;
  total: number;
  installments: number;
  dueDay: number;
  start: string; // AAAA-MM da 1ª parcela
  /** parcelas pagas: nº da parcela → data do pagamento (AAAA-MM-DD) */
  paid: Record<number, string>;
  /* ---- campos novos (opcionais) ---- */
  original?: number; // valor original contratado (se diferente do total a pagar)
  parcel?: number; // valor da parcela informado (senão: total ÷ parcelas)
  rate?: number; // juros ao mês (%), só se informado
  notes?: string;
  prepayments?: Prepayment[];
  history?: { at: string; what: string }[];
}

/** antecipação: parcelas quitadas de uma vez, pelo valor efetivamente pago */
export interface Prepayment {
  id: number;
  date: string;
  parcels: number[];
  paid: number;
  discount?: number;
}

export interface Income {
  id: number;
  description: string;
  amount: number;
  date: string;
  /** "shark": pagamento registrado no Shark (só se edita lá) */
  source?: "shark";
  category?: string;
  method?: string;
  notes?: string;
  seriesId?: number;
  occurrence?: number;
}

/** despesa avulsa já paga (mercado, combustível…) — não passa pelo controle de contas */
export interface Expense {
  id: number;
  description: string;
  amount: number;
  category: string;
  date: string;
  method?: string;
  notes?: string;
}

/** regra de recorrência: gera as ocorrências sem gravar cópias (só a ocorrência paga/editada é gravada) */
export type Freq = "semanal" | "mensal" | "anual";
export interface Series {
  id: number;
  kind: "despesa" | "receita";
  name: string;
  type: BillType; // categoria da conta (despesa)
  category?: string; // categoria da receita
  amount: number;
  start: string; // data da 1ª ocorrência
  freq: Freq;
  count: number | null; // null = sem fim
  parcelada?: boolean; // nome ganha "(k/n)"
  method?: string;
  notes?: string;
  endedAt?: string; // encerrada: não gera ocorrências depois desta data
  createdAt: string;
}

/** cartão cadastrado (compras lançadas à mão; as faturas em PDF continuam como antes) */
export interface Card {
  id: number;
  name: string;
  bank: BankId;
  last4?: string;
  limit: number;
  closeDay: number;
  dueDay: number;
}
export interface Purchase {
  id: number;
  cardId: number;
  date: string;
  description: string;
  amount: number; // valor total da compra
  installments: number;
  category: string;
}
export interface CardPayment {
  id: number;
  cardId: number;
  month: string; // AAAA-MM do vencimento da fatura
  date: string;
  amount: number;
}

export interface CofrinhoConfig {
  /** saldo de referência: valor nas contas numa data (o saldo atual parte dele) */
  saldoRef?: { valor: number; data: string };
  /** antecedência dos alertas, em dias */
  alertas: { contas: number; faturas: number; assinaturas: number; dividas: number; metas: number };
}
export const DEFAULT_CONFIG: CofrinhoConfig = { alertas: { contas: 3, faturas: 5, assinaturas: 3, dividas: 3, metas: 30 } };

export interface Goal {
  id: number;
  name: string;
  target: number;
  saved: number;
  deadline?: string;
  description?: string;
  category?: string;
  priority?: "alta" | "media" | "baixa";
  createdAt?: string;
}

/** depósito (valor positivo) ou retirada (valor negativo) de uma meta */
export interface Deposit {
  id: number;
  goalId: number;
  amount: number;
  date: string;
  description?: string;
}

export interface InvoiceItem {
  id: number;
  date: string;
  description: string;
  amount: number;
  category: string;
  installment?: { n: number; of: number };
}

export interface Invoice {
  id: number;
  bank: BankId;
  last4: string;
  due: string;
  total: number;
  items: InvoiceItem[];
  fileName: string;
  paidAt?: string;
}

export interface Subscription {
  id: number;
  name: string;
  amount: number;
  cycle: "mensal" | "anual";
  card: string; // chave do cartão (banco:final) ou "debito"
  /* ---- campos novos (opcionais) ---- */
  status?: "ativa" | "pausada" | "cancelada";
  statusAt?: string; // quando pausou/cancelou
  chargeDay?: number; // dia da cobrança
  start?: string; // 1ª cobrança (AAAA-MM-DD)
  category?: string;
  /** marcada como "dá pra cancelar" no medidor de assinaturas */
  podeCancelar?: boolean;
}

/* ======================= datas e dinheiro ======================= */
export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pad = (n: number) => String(n).padStart(2, "0");
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => toIso(new Date());
export const monthKey = (iso: string) => iso.slice(0, 7);
export const fromIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d || 1);
};
export const addMonths = (key: string, n: number) => {
  const d = fromIso(`${key}-01`);
  d.setMonth(d.getMonth() + n);
  return monthKey(toIso(d));
};
export const monthName = (key: string, style: "long" | "short" = "long") => {
  const s = fromIso(`${key}-01`).toLocaleDateString("pt-BR", { month: style }).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const shortDate = (iso: string) =>
  fromIso(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
export const daysUntil = (iso: string) => {
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((+fromIso(iso) - +today) / 86_400_000);
};
/** dia dentro do mês, sem passar do último dia */
export const dayInMonth = (key: string, day: number) => {
  const d = fromIso(`${key}-01`);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return `${key}-${pad(Math.min(Math.max(day, 1), last))}`;
};

/** Aceita "1.234,56", "1234,56", "1234.56" ou "R$ 50" */
export function parseBRL(raw: string): number | null {
  let s = raw.replace(/R\$|\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); // "250.000" = duzentos e cinquenta mil
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}
export const money = (n: number) => String(n.toFixed(2)).replace(".", ",");

/* ======================= status das contas ======================= */
export type BillStatus = "paga" | "atrasada" | "vencendo" | "aberta";
export const SOON_DAYS = 3;

export function billStatus(b: Pick<Bill, "due" | "paidAt">): BillStatus {
  if (b.paidAt) return "paga";
  const d = daysUntil(b.due);
  if (d < 0) return "atrasada";
  if (d <= SOON_DAYS) return "vencendo";
  return "aberta";
}

export const STATUS_STYLE: Record<BillStatus, { label: string; badge: string; row: string }> = {
  paga: { label: "Paga", badge: "bg-acid text-ink", row: "" },
  aberta: { label: "A vencer", badge: "bg-[#f2f2ee] text-neutral-700", row: "" },
  vencendo: { label: "Vence logo", badge: "bg-amber-300 text-amber-950", row: "bg-amber-50 ring-1 ring-amber-300" },
  atrasada: { label: "Atrasada", badge: "bg-red-600 text-white", row: "bg-red-50 ring-1 ring-red-300" },
};

/* ======================= tipos de conta ======================= */
export const BILL_TYPES: Record<BillType, string> = {
  moradia: "Moradia",
  energia: "Energia",
  agua: "Água",
  internet: "Internet",
  telefone: "Telefone",
  cartao: "Cartão de crédito",
  saude: "Saúde",
  educacao: "Educação",
  seguro: "Seguro",
  impostos: "Impostos",
  transporte: "Transporte",
  divida: "Dívida (parcela)",
  outros: "Outros",
};

/* ======================= bancos (cores reais aproximadas) ======================= */
export type BankId =
  | "nubank"
  | "itau"
  | "bradesco"
  | "santander"
  | "inter"
  | "c6"
  | "bb"
  | "caixa"
  | "xp"
  | "mercadopago"
  | "picpay"
  | "neon"
  | "btg"
  | "outro";

export const BANKS: Record<BankId, { name: string; bg: string; fg: string; keys: string[] }> = {
  nubank: { name: "Nubank", bg: "linear-gradient(135deg,#9a2ef0,#5c0fa6)", fg: "#fff", keys: ["nubank", "nu pagamentos"] },
  itau: { name: "Itaú", bg: "linear-gradient(135deg,#ff8a00,#ec7000)", fg: "#003399", keys: ["itau", "itaú", "itaucard"] },
  bradesco: { name: "Bradesco", bg: "linear-gradient(135deg,#e1173f,#a50d2a)", fg: "#fff", keys: ["bradesco", "bradescard"] },
  santander: { name: "Santander", bg: "linear-gradient(135deg,#ff2a2a,#cc0000)", fg: "#fff", keys: ["santander"] },
  inter: { name: "Inter", bg: "linear-gradient(135deg,#ff9a3c,#ff7a00)", fg: "#fff", keys: ["banco inter", "inter&co", "bancointer"] },
  c6: { name: "C6 Bank", bg: "linear-gradient(135deg,#3a3a3a,#0d0d0d)", fg: "#fff", keys: ["c6 bank", "c6bank", "banco c6"] },
  bb: { name: "Banco do Brasil", bg: "linear-gradient(135deg,#fff36b,#f8d117)", fg: "#2a3a8c", keys: ["banco do brasil", "ourocard"] },
  caixa: { name: "Caixa", bg: "linear-gradient(135deg,#1a75d1,#005ca9)", fg: "#fff", keys: ["caixa economica", "caixa econômica"] },
  xp: { name: "XP", bg: "linear-gradient(135deg,#2b2b2b,#000)", fg: "#f5d36b", keys: ["xp investimentos", "cartao xp", "cartão xp"] },
  mercadopago: { name: "Mercado Pago", bg: "linear-gradient(135deg,#34c3f2,#009ee3)", fg: "#fff", keys: ["mercado pago", "mercadopago"] },
  picpay: { name: "PicPay", bg: "linear-gradient(135deg,#2ee080,#11c76f)", fg: "#fff", keys: ["picpay"] },
  neon: { name: "Neon", bg: "linear-gradient(135deg,#25d6ff,#00a5d9)", fg: "#06213b", keys: ["banco neon", "neon pagamentos"] },
  btg: { name: "BTG Pactual", bg: "linear-gradient(135deg,#1b3a6b,#0b1f40)", fg: "#fff", keys: ["btg pactual", "btg"] },
  outro: { name: "Cartão", bg: "linear-gradient(135deg,#5a5a5a,#2b2b2b)", fg: "#fff", keys: [] },
};

export const cardKey = (i: Pick<Invoice, "bank" | "last4">) => `${i.bank}:${i.last4}`;
export const cardLabel = (key: string) => {
  if (key === "debito") return "Débito / outro";
  const [bank, last4] = key.split(":") as [BankId, string];
  return `${BANKS[bank]?.name ?? "Cartão"} •${last4}`;
};

/* ======================= categorias de gasto ======================= */
export const SPEND_CATEGORIES: Record<string, { color: string; keys: string[] }> = {
  Alimentação: { color: "#d6f35b", keys: ["ifood", "restaurante", "lanchonete", "padaria", "burger", "pizza", "mcdonald", "bk ", "outback", "sushi", "cafe", "café", "rappi", "ze delivery", "zé delivery"] },
  Compras: { color: "#ff7a00", keys: ["amazon", "loja", "notebook", "mercado livre", "mercadolivre", "magalu", "magazine", "shopee", "shein", "aliexpress", "americanas", "casas bahia", "renner", "riachuelo", "zara", "c&a", "kabum", "fast shop", "leroy", "decathlon", "netshoes", "centauro", "apple store", "samsung"] },
  Transporte: { color: "#3b6cf6", keys: ["uber", " 99 ", "99app", "posto", "combust", "shell", "ipiranga", "petrobras", "estacion", "sem parar", "veloe", "metro", "metrô", "cabify"] },
  Assinaturas: { color: "#7c4ddb", keys: [] },
  Mercado: { color: "#0d0d0d", keys: ["mercado", "supermerc", "carrefour", "pao de acucar", "pão de açúcar", "assai", "atacad", "hortifruti", "extra "] },
  Saúde: { color: "#14b8a6", keys: ["farmacia", "farmácia", "drogaria", "droga", "raia", "pacheco", "pague menos", "hospital", "clinica", "clínica", "laborat", "smart fit", "smartfit", "academia", "wellhub", "gympass"] },
  Lazer: { color: "#ec4899", keys: ["cinema", "ingresso", "sympla", "steam", "playstation", "xbox", "nintendo", "bar ", "show", "teatro"] },
  Viagem: { color: "#f5b301", keys: ["latam", "gol linhas", "azul linhas", "airbnb", "booking", "hotel", "decolar", "123milhas", "hurb"] },
  Educação: { color: "#0ea5e9", keys: ["udemy", "alura", "curso", "escola", "faculdade", "livraria", "coursera", "domestika"] },
  Outros: { color: "#a3a3a3", keys: [] },
};

/* ======================= assinaturas conhecidas ======================= */
export const SUB_CATALOG: { name: string; keys: string[]; color: string }[] = [
  { name: "Netflix", keys: ["netflix"], color: "#e50914" },
  { name: "Spotify", keys: ["spotify"], color: "#1db954" },
  { name: "Amazon Prime", keys: ["amazon prime", "prime video", "amazonprime"], color: "#00a8e1" },
  { name: "Disney+", keys: ["disney"], color: "#113ccf" },
  { name: "Max", keys: ["hbo", "max.com", "hbomax"], color: "#002be7" },
  { name: "Globoplay", keys: ["globoplay"], color: "#fb0234" },
  { name: "YouTube Premium", keys: ["youtube", "google youtube"], color: "#ff0000" },
  { name: "Apple", keys: ["apple.com", "apple com bill", "icloud", "apple music"], color: "#111111" },
  { name: "Google One", keys: ["google one", "google storage"], color: "#4285f4" },
  { name: "Deezer", keys: ["deezer"], color: "#a238ff" },
  { name: "Paramount+", keys: ["paramount"], color: "#0064ff" },
  { name: "Crunchyroll", keys: ["crunchyroll"], color: "#f47521" },
  { name: "ChatGPT", keys: ["openai", "chatgpt"], color: "#10a37f" },
  { name: "Claude", keys: ["anthropic", "claude.ai"], color: "#d97757" },
  { name: "Adobe", keys: ["adobe"], color: "#fa0f00" },
  { name: "Canva", keys: ["canva"], color: "#00c4cc" },
  { name: "Microsoft 365", keys: ["microsoft", "office 365", "msft"], color: "#0078d4" },
  { name: "Xbox Game Pass", keys: ["xbox game pass", "game pass"], color: "#107c10" },
  { name: "PlayStation Plus", keys: ["playstation plus", "ps plus"], color: "#0070d1" },
  { name: "Uber One", keys: ["uber one"], color: "#000000" },
  { name: "iFood Clube", keys: ["ifood clube", "clube ifood"], color: "#ea1d2c" },
  { name: "Meli+", keys: ["meli+", "mercado livre assinatura", "meli plus"], color: "#ffe600" },
  { name: "Smart Fit", keys: ["smart fit", "smartfit"], color: "#ffc20e" },
  { name: "Wellhub", keys: ["wellhub", "gympass"], color: "#d8385e" },
];

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function detectSubscription(description: string) {
  const d = norm(description);
  return SUB_CATALOG.find((s) => s.keys.some((k) => d.includes(norm(k))));
}

export function categorize(description: string): string {
  if (detectSubscription(description)) return "Assinaturas";
  const d = ` ${norm(description)} `;
  for (const [cat, info] of Object.entries(SPEND_CATEGORIES)) {
    if (info.keys.some((k) => d.includes(norm(k)))) return cat;
  }
  return "Outros";
}

export const subColor = (name: string) => SUB_CATALOG.find((s) => s.name === name)?.color ?? "#0d0d0d";

/* conta espelhada de uma fatura */
export const invoiceBill = (inv: Invoice): Bill => ({
  id: -inv.id,
  name: `Fatura ${BANKS[inv.bank].name} •${inv.last4}`,
  type: "cartao",
  due: inv.due,
  amount: inv.total,
  paidAt: inv.paidAt,
  invoiceId: inv.id,
});

/* ======================= dívidas → parcelas recorrentes ======================= */
export const debtParcel = (d: Debt) => d.parcel ?? Math.round((d.total / d.installments) * 100) / 100;
export const debtPaidCount = (d: Debt) => Object.keys(d.paid).length;
export const debtPaidAmount = (d: Debt) => Math.min(d.total, debtPaidCount(d) * debtParcel(d));
export const debtDue = (d: Debt, k: number) => dayInMonth(addMonths(d.start, k - 1), d.dueDay);

/** cada parcela da dívida vira uma conta no Controle de pagamento */
export const debtBills = (d: Debt): Bill[] => {
  const ant = antecipadas(d);
  return Array.from({ length: d.installments }, (_, i) => {
    const k = i + 1;
    return {
      id: -(d.id * 1000 + k) - 1e12,
      name: `${d.name} (${k}/${d.installments})`,
      type: "divida" as BillType,
      due: debtDue(d, k),
      amount: debtParcel(d),
      paidAt: d.paid[k],
      debtId: d.id,
      installment: k,
    };
  }).filter((b) => !ant.has(b.installment!));
};
/** parcelas quitadas por antecipação (não viram conta: o valor pago está na antecipação) */
export const antecipadas = (d: Debt) => new Set((d.prepayments ?? []).flatMap((p) => p.parcels));
