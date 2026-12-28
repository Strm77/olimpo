/** Jornada: água e treinos que viram experiência (XP), níveis e equipamentos do herói. */

export type TreinoTipo = "jiujitsu" | "academia" | "outro";
export interface Gole {
  id: number;
  at: string; // ISO
  ml: number;
}
export interface Treino {
  id: number;
  date: string; // AAAA-MM-DD
  at: string; // ISO de quando foi registrado
  tipo: TreinoTipo;
  min?: number;
  nota?: string;
}
export interface JornadaConfig {
  metaMl: number;
  copoMl: number;
  lembrete: boolean;
  intervaloMin: number;
  de: number; // hora inicial
  ate: number; // hora final
}
export const DEFAULT_CONFIG: JornadaConfig = { metaMl: 2500, copoMl: 250, lembrete: true, intervaloMin: 60, de: 8, ate: 22 };

export const TREINO_LABEL: Record<TreinoTipo, string> = { jiujitsu: "Jiu-jitsu", academia: "Academia", outro: "Outro treino" };

/* ---- regras de XP ---- */
export const XP = {
  treino: 10, // treino concluído
  copo: 2, // a cada copo (tamanho do copo configurado)
  metaAgua: 10, // bônus ao bater a meta de água do dia
};
export const XP_POR_NIVEL = 50;

export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const dayOf = (iso: string) => ymd(new Date(iso));

export function aguaPorDia(goles: Gole[]) {
  const m = new Map<string, number>();
  for (const g of goles) m.set(dayOf(g.at), (m.get(dayOf(g.at)) ?? 0) + g.ml);
  return m;
}

/** XP total, calculado sempre a partir dos registros (nada de saldo guardado que pode divergir) */
export function calcXp(goles: Gole[], treinos: Treino[], cfg: JornadaConfig) {
  const porDia = aguaPorDia(goles);
  let agua = 0;
  let bonus = 0;
  for (const [, ml] of porDia) {
    agua += Math.floor(ml / cfg.copoMl) * XP.copo;
    if (ml >= cfg.metaMl) bonus += XP.metaAgua;
  }
  const treino = treinos.length * XP.treino;
  return { total: agua + bonus + treino, agua, bonus, treino };
}

export function nivel(xp: number) {
  const n = Math.floor(xp / XP_POR_NIVEL) + 1;
  const base = (n - 1) * XP_POR_NIVEL;
  return { n, atual: xp - base, prox: XP_POR_NIVEL, pct: ((xp - base) / XP_POR_NIVEL) * 100 };
}

/** equipamentos liberados por nível (o herói começa sem nada) */
export const EQUIP: { nivel: number; id: string; nome: string }[] = [
  { nivel: 2, id: "faixa", nome: "Faixa na testa" },
  { nivel: 3, id: "botas", nome: "Botas de couro" },
  { nivel: 4, id: "calca", nome: "Calça de treino" },
  { nivel: 5, id: "luvas", nome: "Luvas" },
  { nivel: 6, id: "tunica", nome: "Túnica" },
  { nivel: 7, id: "cinto", nome: "Cinto rosa" },
  { nivel: 8, id: "capa", nome: "Capa" },
  { nivel: 9, id: "elmo", nome: "Elmo" },
  { nivel: 10, id: "armadura", nome: "Armadura" },
  { nivel: 10, id: "cajado", nome: "Cajado" },
  { nivel: 12, id: "escudo", nome: "Escudo" },
  { nivel: 15, id: "coroa", nome: "Coroa e aura rosa" },
];
export const equipados = (n: number) => new Set(EQUIP.filter((e) => e.nivel <= n).map((e) => e.id));

/** dias seguidos (até hoje ou ontem) em que algo aconteceu */
export function sequencia(dias: Set<string>) {
  let d = new Date();
  if (!dias.has(ymd(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dias.has(ymd(d))) {
    n++;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  }
  return n;
}
