/**
 * Metas 2027: método 3x3 (meta grande → 3 hábitos → ações imediatas), tudo editável.
 * Só o que é das metas fica aqui; vendas, dívidas, contas, assinaturas, treinos e tarefas
 * são lidos dos menus de origem (CRM Stefanini, Cofrinho, Jornada, Tarefas), sem cópia.
 */
import { usePersisted } from "@/lib/storage";

export type AreaId = "stefanini" | "dinheiro" | "corpo" | "voce";
export const ANO = 2027;

export interface Habito {
  id: string;
  texto: string;
  /** dias feitos (AAAA-MM-DD) */
  feitos: string[];
  /** dias da semana previstos (0 = segunda … 6 = domingo); sem isso, todo dia */
  dias?: number[];
}
export interface Acao {
  id: string;
  texto: string;
  due?: string;
  done: boolean;
  /** virou tarefa: a tarefa passa a ser a fonte (texto, prazo e conclusão) */
  taskId?: number;
}
export interface Numero {
  id: string;
  label: string;
  atual: number;
  alvo: number;
  unidade?: string;
}
export interface Area {
  id: AreaId;
  nome: string;
  cor: string;
  meta: string;
  detalhe: string;
  habitos: Habito[];
  acoes: Acao[];
  /** números acompanhados à mão (o que não existe em outro menu) */
  numeros: Numero[];
  /** metas a mais dentro da área (ex.: pets, idiomas), no mesmo formato 3x3 */
  extras?: Submeta[];
}
export interface Racao {
  pet: string;
  /** estoque em gramas na data `em` */
  estoqueG: number;
  consumoDiaG: number;
  em: string; // AAAA-MM-DD
  /** avisar quando faltarem estes dias */
  avisoDias: number;
}
export interface NotaMes {
  mes: string; // AAAA-MM
  nota: number; // 0–10
}
export interface Idioma {
  id: string;
  nome: string;
  baseline: number;
  alvo: number;
  notas: NotaMes[];
}
export interface Submeta {
  id: string;
  nome: string;
  meta: string;
  habitos: Habito[];
  acoes: Acao[];
  racao?: Racao[];
  idiomas?: Idioma[];
}
export interface Prova {
  id: string;
  tipo: "jiujitsu" | "corrida" | "kart";
  nome: string;
  data?: string;
  inscrito: boolean;
  feita: boolean;
  resultado?: string;
}
export interface Experiencia {
  /** AAAA-MM */
  mes: string;
  texto: string;
  feita: boolean;
}
export interface PlanoMes {
  foco: string;
  itens: { id: string; texto: string; done: boolean }[];
  notas: string;
}
export interface Checkin {
  id: string;
  date: string;
  humor: number; // 1..5
  peso?: number;
  familia?: "menos" | "igual" | "mais";
  cartas?: number; // R$ gastos com cartinha no período
  nota: string;
}
export interface Porque {
  id: string;
  q: string;
  a: string;
}
export interface MetasConfig {
  stefaniniPessoal: number;
  /** meta oficial de vendas (descoberta no kickoff); null = ainda não definida */
  stefaniniOficial: number | null;
  consignadoMeta: number; // parcelas pagas até a virada 2027→2028
  consignadoTotal: number;
  consignadoParcela: number;
  pesoInicial: number;
  pesoMeta: number;
  provasJiu: number;
  provasCorrida: number;
  cartasTeto: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const h = (texto: string): Habito => ({ id: uid(), texto, feitos: [] });
const a = (texto: string, due?: string): Acao => ({ id: uid(), texto, due, done: false });
const n = (label: string, atual: number, alvo: number, unidade?: string): Numero => ({ id: uid(), label, atual, alvo, unidade });

export const AREA_COR: Record<AreaId, string> = { stefanini: "#9b8cff", dinheiro: "#ff9ccf", corpo: "#4be38d", voce: "#ff4fa3" };

export const SEED_AREAS: Area[] = [
  {
    id: "stefanini",
    nome: "Stefanini",
    cor: AREA_COR.stefanini,
    meta: "Vender R$ 50 milhões no governo e virar referência Databricks.",
    detalhe: "Meta pessoal. A oficial de 2026 foi R$ 8 mi; a de 2027 sai no kickoff.",
    habitos: [
      h("Presença presencial: visitar contas toda semana"),
      h("Pipeline e CRM vivos toda semana: Diário Matinal vira ação, editais analisados"),
      h("Estudo: Databricks (estudar, entender, falar) e negociação (margem, valor, estratégia, TCV, ACV)"),
    ],
    acoes: [a("Descobrir a meta oficial de vendas no kickoff e registrar aqui"), a("Montar a agenda de visitas do mês"), a("Escolher a trilha de estudo Databricks"), a("Na próxima negociação, dar opinião sobre margem e valor (não só concordar)")],
    numeros: [n("Visitas a contas", 0, 48, "visitas"), n("Estudos Databricks concluídos", 0, 12, "módulos")],
  },
  {
    id: "dinheiro",
    nome: "Dinheiro",
    cor: AREA_COR.dinheiro,
    meta: "Comprar o carro, virar 2027→2028 sem dever nada além do consignado (com metade dele paga), praia em dezembro e dinheiro guardado.",
    detalhe: "Consignado: 78 parcelas de R$ 2.931,08 desde 27/03/2027. Metade = 39 parcelas, usando as comissões.",
    habitos: [h("Débito como padrão; cartão de crédito só com regra"), h("Revisão semanal do Cofrinho com a Lola"), h("Comissão ou extra com destino definido antes de cair: consignado, carro, reserva")],
    acoes: [a("Cadastrar o consignado no Cofrinho > Dívidas (78 × R$ 2.931,08, 1ª em 27/03/2027)"), a("Criar no Cofrinho as metas Carro, Praia dez/2027 e Reserva"), a("Escrever a regra do cartão de crédito"), a("Definir o destino da próxima comissão")],
    numeros: [],
  },
  {
    id: "corpo",
    nome: "Corpo",
    cor: AREA_COR.corpo,
    meta: "Chegar a 80 kg e ter um ano competitivo: 5 competições de jiu-jitsu, 5 corridas de rua (e o kart BKS, se tiver).",
    detalhe: "Hoje 90 kg, 1,75 m. Estética não é o principal; constância é.",
    habitos: [
      h("Rotina fixa: acordar 6h20, dormir cedo; jiu seg/qua/sex 7h, academia ter/qui/sáb 7h, corrida ter/qui"),
      h("Comida e água contadas com a Lola todo dia (~2.000–2.200 kcal, ~5 garrafas Yeti)"),
      h("Calendário de provas sempre com a próxima inscrição feita"),
    ],
    acoes: [a("Levantar o calendário de competições de jiu-jitsu de 2027"), a("Escolher e se inscrever na primeira corrida de rua"), a("Ver se vai ter campeonato de kart BKS")],
    numeros: [],
  },
  {
    id: "voce",
    nome: "Você",
    cor: AREA_COR.voce,
    meta: "Uma experiência nova por mês (12 no ano) e transformar a casa em lar.",
    detalhe: "Experiência planejada no início do mês com a Lola. Casa: pintar do seu jeito, arrumar o quintal.",
    habitos: [
      h("Planejar a experiência do mês no início do mês"),
      h("Família: decidir antes de dizer sim (check-in: fui menos abusado?)"),
      h("Cartinha com coleira: 1–2x por semana, teto de R$ 400/mês em avulsas"),
    ],
    acoes: [a("Planejar a experiência de janeiro (ex.: cinema sozinho)"), a("Escolher as cores para pintar a casa"), a("Listar o que fazer no quintal")],
    numeros: [n("Cômodos pintados", 0, 4, "cômodos")],
  },
];

const hd = (texto: string, dias: number[]): Habito => ({ id: uid(), texto, feitos: [], dias });
export const SEED_EXTRAS: Submeta[] = [
  {
    id: "pets",
    nome: "Pets",
    meta: "Ser mais presente e um bom pai para o Luffy (cachorro), o Lupin (gato) e a Lully (cachorra que mora com a Carol).",
    habitos: [h("Passear com o Luffy"), h("Lupin sempre com ração (conferir o estoque)"), hd("Visitar a Lully, passear e fazer algo diferente com ela", [5, 6])],
    acoes: [a("Construir um cantinho/parquinho para o Lupin brincar sem o Luffy encher o saco"), a("Combinar com a Carol os dias de visita à Lully"), a("Comprar ração do Lupin antes de acabar")],
    racao: [{ pet: "Lupin", estoqueG: 0, consumoDiaG: 60, em: "2026-12-31", avisoDias: 5 }],
  },
  {
    id: "idiomas",
    nome: "Idiomas",
    meta: "Inglês de 6 para 8/10 (reunião sem traduzir na cabeça) e espanhol de 2,5 para 5/10 (viagem a Chile/Argentina e kickoff da Stefanini).",
    habitos: [
      hd("Inglês (dias úteis, 25 min): 15 min de leitura em voz alta de manhã + 10 min falando com a Lola à noite", [0, 1, 2, 3, 4]),
      hd("Espanhol (ter/qui/sáb): ter frases prontas 15 min · qui conversa com a Lola 15 min · sáb cenário + falsos amigos 20 min", [1, 3, 5]),
      hd("Sábado: leitura longa em inglês (30 min)", [5]),
    ],
    acoes: [
      a("Escolher o material de leitura em inglês da semana (Databricks, mangá, Harry Potter, kart)"),
      a("Montar a lista de falsos amigos do espanhol (apellido, oficina, embarazada…)"),
      a("Reavaliação de fim de mês: nota de 0 a 10 nos dois idiomas", "2027-01-31"),
    ],
    idiomas: [
      { id: "ingles", nome: "Inglês", baseline: 6, alvo: 8, notas: [] },
      { id: "espanhol", nome: "Espanhol", baseline: 2.5, alvo: 5, notas: [] },
    ],
  },
];

export const SEED_PROVAS: Prova[] = [
  ...Array.from({ length: 5 }, (_, i): Prova => ({ id: uid(), tipo: "jiujitsu", nome: `Competição de jiu-jitsu ${i + 1}`, inscrito: false, feita: false })),
  ...Array.from({ length: 5 }, (_, i): Prova => ({ id: uid(), tipo: "corrida", nome: `Corrida de rua ${i + 1}`, inscrito: false, feita: false })),
  { id: uid(), tipo: "kart", nome: "Campeonato de kart BKS (só se tiver)", inscrito: false, feita: false },
];
export const MESES = Array.from({ length: 12 }, (_, i) => `${ANO}-${String(i + 1).padStart(2, "0")}`);
export const SEED_EXPERIENCIAS: Experiencia[] = MESES.map((mes, i) => ({ mes, texto: i === 0 ? "Cinema sozinho (nunca fez)" : "", feita: false }));

export const SEED_PORQUE: Porque[] = [
  { id: uid(), q: "O que tolerei e não quero mais?", a: "Abuso familiar." },
  { id: uid(), q: "Quando fui feliz?", a: "Começando One Piece e conhecendo gente nova." },
  { id: uid(), q: "No que agradar os outros me transformou?", a: "Uma pessoa fraca, sem direcionamento, sem personalidade, que só faz o que mandam." },
  { id: uid(), q: "Onde perdi tempo e dinheiro?", a: "Cartinha: hiperfoco, o hobby em que mais gastei." },
  { id: uid(), q: "Quem merece mais o meu tempo?", a: "Eu mesmo. O Ikke consome muito, mas agrega: controlar, não cortar." },
  { id: uid(), q: "O que mudaria no estilo de vida?", a: "Constância: trabalho a sério, responsabilidade, formar dinheiro, ser atlético." },
  { id: uid(), q: "Que conquista não tem crédito?", a: "Conhecimento e estudo. Material, só as cartinhas; casa e móveis não são meus." },
  { id: uid(), q: "De quem espero um pedido de desculpas?", a: "De ninguém." },
  { id: uid(), q: "Minha rotina atual por mais 5 anos me leva aonde?", a: "Deprimido, desempregado, sem conquistar nada." },
  { id: uid(), q: "O que faz dezembro de 2027 valer?", a: "Praia, carro e meta batida, no palco da Stefanini." },
];

export const DEFAULT_CONFIG: MetasConfig = {
  stefaniniPessoal: 50_000_000,
  stefaniniOficial: null,
  consignadoMeta: 39,
  consignadoTotal: 78,
  consignadoParcela: 2931.08,
  pesoInicial: 90,
  pesoMeta: 80,
  provasJiu: 5,
  provasCorrida: 5,
  cartasTeto: 400,
};

export function useMetasStore() {
  const [areasRaw, setAreas] = usePersisted<Area[]>("metas2027:areas", SEED_AREAS);
  const [provas, setProvas] = usePersisted<Prova[]>("metas2027:provas", SEED_PROVAS);
  const [experiencias, setExperiencias] = usePersisted<Experiencia[]>("metas2027:experiencias", SEED_EXPERIENCIAS);
  const [planos, setPlanos] = usePersisted<Record<string, PlanoMes>>("metas2027:planos", {});
  const [checkins, setCheckins] = usePersisted<Checkin[]>("metas2027:checkins", []);
  const [porque, setPorque] = usePersisted<Porque[]>("metas2027:porque", SEED_PORQUE);
  const [cfgRaw, setConfig] = usePersisted<MetasConfig>("metas2027:config", DEFAULT_CONFIG);
  const config = { ...DEFAULT_CONFIG, ...cfgRaw };
  /* metas extras da área Você (pets, idiomas): entram para quem já tinha as metas salvas; se forem apagadas, não voltam */
  const norm = (x: Area): Area => (x.id === "voce" && x.extras === undefined ? { ...x, extras: SEED_EXTRAS } : x);
  const areas = areasRaw.map(norm);
  const patchArea = (id: AreaId, fn: (a: Area) => Area) => setAreas((l) => l.map((x) => (x.id === id ? fn(norm(x)) : x)));
  const patchExtra = (id: AreaId, subId: string, fn: (s: Submeta) => Submeta | null) =>
    patchArea(id, (a) => ({ ...a, extras: (a.extras ?? []).map((x) => (x.id === subId ? fn(x) : x)).filter(Boolean) as Submeta[] }));
  return { areas, setAreas, patchExtra, patchArea, provas, setProvas, experiencias, setExperiencias, planos, setPlanos, checkins, setCheckins, porque, setPorque, config, setConfig };
}
export type MetasStore = ReturnType<typeof useMetasStore>;

/* ---------- datas ---------- */
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** segunda a domingo da semana de `d` */
export function semana(d = new Date()) {
  const base = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (base.getDay() + 6) % 7;
  base.setDate(base.getDate() - dow);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(base);
    x.setDate(base.getDate() + i);
    return x;
  });
}
