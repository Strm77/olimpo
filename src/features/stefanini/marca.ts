/**
 * Identidade visual de cada cliente: cores da marca e uma sigla estilizada
 * (não reproduz logotipos oficiais; só lembra a marca pelas cores e pela sigla).
 * Cliente sem marca conhecida usa a cor cadastrada nele.
 */
import type { Client } from "./data";

export type BrandSource = Pick<Client, "name" | "color" | "brand" | "logo">;

export interface Brand {
  /** cor principal (fundo do card) */
  primary: string;
  /** cor de destaque (detalhes, selo) */
  accent: string;
  /** texto que vai sobre a cor principal */
  ink: string;
  /** sigla mostrada no selo */
  mark: string;
  /** logo enviado (quando houver, aparece no lugar da sigla) */
  logo?: string;
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/* a ordem importa: as chaves mais específicas vêm antes ("bb seguros" antes de "banco do brasil") */
const BRANDS: [RegExp, Omit<Brand, "ink"> & { ink?: string }][] = [
  [/\bcaixa\b|\bcef\b/, { primary: "#005CA9", accent: "#F39200", mark: "CAIXA" }],
  [/bb seguros/, { primary: "#0A2D8F", accent: "#FCFC30", mark: "BB·S" }],
  [/brasil ?seg/, { primary: "#123C9C", accent: "#FFD200", mark: "BSeg" }],
  [/bb ts|bb tecnologia/, { primary: "#001E62", accent: "#FFCC29", mark: "BB·TS" }],
  [/banco do brasil|^bb$/, { primary: "#FCFC30", accent: "#465EFF", ink: "#13235F", mark: "BB" }],
  [/correios/, { primary: "#FFD400", accent: "#00416B", ink: "#00416B", mark: "C" }],
  [/anatel/, { primary: "#00508C", accent: "#2DB4E6", mark: "ANATEL" }],
  [/\banm\b|mineracao/, { primary: "#10473A", accent: "#E0A526", mark: "ANM" }],
  [/codevasf/, { primary: "#007A3D", accent: "#3AA0DD", mark: "CDV" }],
  [/cooperforte/, { primary: "#004F93", accent: "#8DC63F", mark: "CF" }],
  [/\bder\b/, { primary: "#232F4B", accent: "#F28C28", mark: "DER" }],
  [/\bmidr\b|integracao e (do )?desenvolvimento regional/, { primary: "#00702E", accent: "#FFD34E", mark: "MIDR" }],
  [/ministerio da justica|\bmjsp\b|\bmj\b/, { primary: "#0C2C63", accent: "#C9A227", mark: "MJ" }],
  [/\bprf\b|rodoviaria/, { primary: "#1B3E8A", accent: "#FFC20E", mark: "PRF" }],
  [/\bpf\b|policia federal/, { primary: "#0A1B3D", accent: "#D4AF37", mark: "PF" }],
  [/sef ?mg|fazenda .*minas/, { primary: "#A3102A", accent: "#F2C14E", mark: "SEF" }],
  [/sicoob/, { primary: "#003641", accent: "#00AE9D", mark: "SICOOB" }],
  [/softys|falcon/, { primary: "#0057B8", accent: "#7FD1F3", mark: "SF" }],
  [/caesb/, { primary: "#0067B1", accent: "#00C1F3", mark: "CAESB" }],
];

/** luminância relativa, para escolher texto claro ou escuro */
function luminance(hex: string) {
  const m = hex.replace("#", "").match(/.{2}/g);
  if (!m) return 0;
  const [r, g, b] = m.map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const readableOn = (hex: string) => (luminance(hex) > 0.45 ? "#0d0d0d" : "#ffffff");

/** mistura duas cores hex (t = 0 → a, t = 1 → b) */
export function mix(a: string, b: string, t: number) {
  const pa = a.replace("#", "").match(/.{2}/g)!.map((x) => parseInt(x, 16));
  const pb = b.replace("#", "").match(/.{2}/g)!.map((x) => parseInt(x, 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

function shortMark(name: string) {
  const words = name.split(/[\s\-–/]+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
  return words
    .filter((w) => w.length > 2 || /^[A-Z]{2,}$/.test(w))
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

const HEX = /^#[0-9a-f]{6}$/i;
export function brandOf(client: BrandSource): Brand {
  const key = norm(client.name);
  const hit = BRANDS.find(([re]) => re.test(key));
  // cores vindas do logo enviado têm prioridade sobre as conhecidas
  if (client.brand && HEX.test(client.brand.primary)) {
    const primary = client.brand.primary;
    const accent = HEX.test(client.brand.accent) ? client.brand.accent : mix(primary, "#ffffff", 0.55);
    return { primary, accent, ink: readableOn(primary), mark: hit?.[1].mark ?? (shortMark(client.name) || "?"), logo: client.logo };
  }
  if (hit) {
    const b = hit[1];
    return { ...b, ink: b.ink ?? readableOn(b.primary), logo: client.logo };
  }
  const primary = /^#[0-9a-f]{6}$/i.test(client.color) ? client.color : "#3b6cf6";
  return { primary, accent: mix(primary, "#ffffff", 0.55), ink: readableOn(primary), mark: shortMark(client.name) || "?", logo: client.logo };
}

const rgb = (hex: string) =>
  hex
    .replace("#", "")
    .match(/.{2}/g)!
    .map((x) => parseInt(x, 16))
    .join(" ");

/**
 * Variáveis CSS para pintar uma tela inteira com as cores do cliente:
 * o destaque (--acid, usado nos botões e realces) vira a cor da marca,
 * clareada quando for escura demais para texto preto em cima.
 */
export function brandVars(client: BrandSource): Record<string, string> {
  const b = brandOf(client);
  // escolhe a cor mais clara entre principal e destaque, e garante contraste com texto preto
  let base = luminance(b.accent) >= luminance(b.primary) ? b.accent : b.primary;
  let guard = 0;
  while (luminance(base) < 0.32 && guard++ < 8) base = mix(base, "#ffffff", 0.22);
  return {
    "--acid": rgb(base),
    "--acid-600": rgb(mix(base, "#000000", 0.12)),
    "--acid-soft": rgb(mix(base, "#ffffff", 0.78)),
    "--brand": b.primary,
    "--brand-accent": b.accent,
    "--brand-ink": b.ink,
  };
}
