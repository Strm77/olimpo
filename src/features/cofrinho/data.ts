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
}

export interface Income {
  id: number;
  description: string;
  amount: number;
  date: string;
  /** "shark": pagamento registrado no Shark (só se edita lá) */
  source?: "shark";
}

export interface Goal {
  id: number;
  name: string;
  target: number;
  saved: number;
}

export interface Deposit {
  id: number;
  goalId: number;
  amount: number;
  date: string;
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

/* ======================= dados de exemplo ======================= */
const current = () => monthKey(todayIso());

export function sampleBills(): Bill[] {
  const cur = current();
  const today = new Date().getDate();
  const fixed: { name: string; type: BillType; day: number; amount: number }[] = [
    { name: "Aluguel", type: "moradia", day: 5, amount: 1450 },
    { name: "Conta de luz", type: "energia", day: 12, amount: 189.9 },
    { name: "Conta de água", type: "agua", day: 15, amount: 84.3 },
    { name: "Internet fibra", type: "internet", day: 10, amount: 99.9 },
    { name: "Plano de celular", type: "telefone", day: 20, amount: 59.9 },
    { name: "Plano de saúde", type: "saude", day: 8, amount: 389 },
    { name: "Seguro do carro", type: "seguro", day: 25, amount: 210 },
  ];
  let id = 1;
  const bills: Bill[] = [];
  // mês anterior: tudo pago (um com atraso)
  const prev = addMonths(cur, -1);
  fixed.forEach((f, i) => {
    const due = dayInMonth(prev, f.day);
    const paid = i === 2 ? dayInMonth(prev, f.day + 3) : dayInMonth(prev, f.day - 1);
    bills.push({ id: id++, name: f.name, type: f.type, due, amount: f.amount, paidAt: paid });
  });
  // mês atual: prazos relativos a hoje para mostrar todas as cores
  const offsets = [-6, -3, -1, 1, 3, 9, 16];
  const paidIdx = new Set([0, 1]);
  fixed.forEach((f, i) => {
    const due = dayInMonth(cur, today + offsets[i]);
    bills.push({
      id: id++,
      name: f.name,
      type: f.type,
      due,
      amount: f.amount,
      paidAt: paidIdx.has(i) ? dayInMonth(cur, today + offsets[i] - 1) : undefined,
    });
  });
  // próximo mês: tudo em aberto
  const next = addMonths(cur, 1);
  fixed.forEach((f) => bills.push({ id: id++, name: f.name, type: f.type, due: dayInMonth(next, f.day), amount: f.amount }));
  bills.push({ id: id++, name: "IPTU (parcela)", type: "impostos", due: dayInMonth(next, 7), amount: 142.5 });
  return bills;
}

export function sampleDebts(): Debt[] {
  const cur = current();
  /* parcelas já pagas antes do mês atual ficam marcadas como pagas no vencimento */
  const make = (id: number, name: string, creditor: string, total: number, installments: number, dueDay: number, paidCount: number): Debt => {
    const start = addMonths(cur, -paidCount);
    const paid: Record<number, string> = {};
    for (let k = 1; k <= paidCount; k++) paid[k] = dayInMonth(addMonths(start, k - 1), dueDay);
    return { id, name, creditor, total, installments, dueDay, start, paid };
  };
  return [
    make(1, "Financiamento do carro", "Banco Exemplo", 38400, 48, 15, 28),
    make(2, "Empréstimo pessoal", "Financeira Exemplo", 6000, 12, Math.min(28, today() + 2), 9),
    make(3, "Acordo do cartão antigo", "Loja Exemplo", 1800, 6, Math.max(1, today() - 2), 2),
  ];
}
function today() {
  return new Date().getDate();
}

export function sampleIncomes(): Income[] {
  const cur = current();
  const prev = addMonths(cur, -1);
  return [
    { id: 1, description: "Salário", amount: 6800, date: dayInMonth(prev, 5) },
    { id: 2, description: "Salário", amount: 6800, date: dayInMonth(cur, 1) },
    { id: 3, description: "Freelance de design", amount: 1200, date: dayInMonth(cur, 1) },
  ];
}

export const SAMPLE_GOALS: Goal[] = [
  { id: 1, name: "Reserva de emergência", target: 15000, saved: 6000 },
  { id: 2, name: "Viagem de férias", target: 5000, saved: 1200 },
];

export function sampleInvoices(): Invoice[] {
  const cur = current();
  const prev = addMonths(cur, -1);
  const d = (day: number) => dayInMonth(prev, day);
  let id = 1;
  const item = (date: string, description: string, amount: number, inst?: [number, number]): InvoiceItem => ({
    id: id++,
    date,
    description,
    amount,
    category: categorize(description),
    installment: inst ? { n: inst[0], of: inst[1] } : undefined,
  });
  const nubank: InvoiceItem[] = [
    item(d(2), "Netflix.com", 44.9),
    item(d(3), "Spotify", 21.9),
    item(d(4), "iFood *Restaurante Sabor", 68.4),
    item(d(6), "Uber *Trip", 23.75),
    item(d(7), "Carrefour Hiper", 412.3),
    item(d(9), "Notebook Loja Tech", 389.9, [3, 10]),
    item(d(11), "Drogaria Raia", 87.6),
    item(d(13), "Posto Ipiranga", 220),
    item(d(15), "Amazon Prime Channels", 19.9),
    item(d(17), "Cinema Ingresso.com", 64),
    item(d(19), "Uber *Trip", 31.2),
    item(d(21), "Geladeira Magazine", 312.5, [5, 12]),
    item(d(23), "iFood *Pizzaria", 79.9),
  ];
  const itau: InvoiceItem[] = [
    item(d(1), "Smart Fit", 129.9),
    item(d(3), "Pão de Açúcar", 286.45),
    item(d(5), "Latam Airlines", 254.6, [2, 6]),
    item(d(8), "Shell Box", 180),
    item(d(10), "Mercado Livre", 149.9, [1, 3]),
    item(d(12), "Disney Plus", 43.9),
    item(d(14), "Restaurante Outback", 198.7),
    item(d(18), "Adobe Creative Cloud", 124),
    item(d(20), "Renner", 239.8, [2, 4]),
    item(d(24), "Udemy Curso", 27.9),
  ];
  const sum = (l: InvoiceItem[]) => Math.round(l.reduce((a, i) => a + i.amount, 0) * 100) / 100;
  return [
    { id: 1001, bank: "nubank", last4: "4821", due: dayInMonth(cur, 10), total: sum(nubank), items: nubank, fileName: "exemplo-nubank.pdf" },
    { id: 1002, bank: "itau", last4: "9034", due: dayInMonth(cur, 17), total: sum(itau), items: itau, fileName: "exemplo-itau.pdf" },
  ];
}

export const SAMPLE_SUBSCRIPTIONS: Subscription[] = [
  { id: 1, name: "Canva", amount: 289.9, cycle: "anual", card: "itau:9034" },
  { id: 2, name: "YouTube Premium", amount: 26.9, cycle: "mensal", card: "debito" },
];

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
export const debtParcel = (d: Debt) => Math.round((d.total / d.installments) * 100) / 100;
export const debtPaidCount = (d: Debt) => Object.keys(d.paid).length;
export const debtPaidAmount = (d: Debt) => Math.min(d.total, debtPaidCount(d) * debtParcel(d));
export const debtDue = (d: Debt, k: number) => dayInMonth(addMonths(d.start, k - 1), d.dueDay);

/** cada parcela da dívida vira uma conta no Controle de pagamento */
export const debtBills = (d: Debt): Bill[] =>
  Array.from({ length: d.installments }, (_, i) => {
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
  });
