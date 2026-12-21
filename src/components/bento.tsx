/**
 * Kit "bento" — o mesmo visual da aba Tarefas para as outras telas.
 * Fundo quase preto, blocos chapados (cor saturada com texto preto, ou #121212 com linha #222),
 * cantos bem arredondados, números gigantes e micro-rótulos em caixa-alta.
 * Gradiente só na barra de progresso e nos brilhos dos contadores.
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ---------------- paleta (extraída da aba Tarefas) ---------------- */
export const BN = {
  bg: "#080808",
  s1: "#121212",
  s2: "#161616",
  line: "#222222",
  ink: "#f4f4f0",
  mute: "#8a8a85",
  lime: "#D6F35B",
  off: "#F4F4F0",
  lav: "#9B8CFF",
  lavMid: "#887BE1",
  lavLight: "#C6BDFF",
  mint: "#4BE38D",
  mintLight: "#A6F4C6",
  yellow: "#FFD84D",
  yellowLight: "#FFE99A",
  pink: "#FF4FA3",
} as const;
/** gradiente roxo→rosa (progresso) */
export const GRAD = "linear-gradient(90deg, #C2B9FF 0%, #AB9EFF 35%, #B07FEB 65%, #F356AE 100%)";

export type Tone = "dark" | "dark2" | "lime" | "off" | "lav" | "lavMid" | "lavLight" | "mint" | "yellow" | "pink";
const TONE: Record<Tone, { bg: string; fg: string; border?: string }> = {
  dark: { bg: BN.s1, fg: BN.ink, border: BN.line },
  dark2: { bg: BN.s2, fg: BN.ink, border: BN.line },
  lime: { bg: BN.lime, fg: "#000" },
  off: { bg: BN.off, fg: "#000" },
  lav: { bg: BN.lav, fg: "#000" },
  lavMid: { bg: BN.lavMid, fg: "#000" },
  lavLight: { bg: BN.lavLight, fg: "#000" },
  mint: { bg: BN.mint, fg: "#000" },
  yellow: { bg: BN.yellow, fg: "#000" },
  pink: { bg: BN.pink, fg: "#000" },
};
export const isLightTone = (t: Tone) => t !== "dark" && t !== "dark2";

/** grade bento: 4 colunas no celular, 12 no computador, empacotamento denso */
export function Bento({ children, className, cols = "grid-cols-4 lg:grid-cols-12" }: { children: ReactNode; className?: string; cols?: string }) {
  return <div className={cn("grid gap-3 [grid-auto-flow:row_dense] md:gap-3.5", cols, className)}>{children}</div>;
}

type TileProps = {
  tone?: Tone;
  /** classes de col-span / row-span (ex.: "col-span-2 lg:col-span-3") */
  span?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /** brilho radial difuso na base (roxo, verde, rosa…) */
  glow?: string;
  onClick?: () => void;
  label?: string;
  as?: "div" | "section" | "button" | "article";
  pressed?: boolean;
  testId?: string;
};
/** um bloco da grade. Cor saturada → texto preto, sem borda; escuro → #121212 com linha #222. */
export function Tile({ tone = "dark", span, className, style, children, glow, onClick, label, as, pressed, testId }: TileProps) {
  const t = TONE[tone];
  const Comp = (as ?? (onClick ? "button" : "div")) as "div";
  const bg = glow ? `radial-gradient(85% 60% at 50% 108%, ${glow}aa, ${glow}22 55%, transparent 80%), ${t.bg}` : t.bg;
  return (
    <Comp
      {...(onClick ? { onClick, type: "button" } : {})}
      {...(label ? { "aria-label": label } : {})}
      {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
      {...(testId ? { "data-testid": testId } : {})}
      data-tone={tone}
      className={cn(
        "bn-tile relative flex min-w-0 flex-col overflow-hidden rounded-[24px] p-4 text-left md:p-5",
        onClick && "cursor-pointer transition-[transform,filter] duration-200 hover:brightness-[1.06] active:scale-[0.985]",
        span ?? "col-span-2 lg:col-span-3",
        className
      )}
      style={{ background: bg, color: t.fg, border: t.border ? `1px solid ${t.border}` : "0", ...style }}
    >
      {children}
    </Comp>
  );
}

/** micro-rótulo em caixa-alta, letter-spacing largo */
export function Label({ children, className, dot }: { children: ReactNode; className?: string; dot?: string }) {
  return (
    <span className={cn("bn-label flex items-center gap-2 text-[11px] font-extrabold uppercase leading-none tracking-[0.16em] opacity-70", className)}>
      {dot && <i aria-hidden className="h-2 w-2 shrink-0 rounded-full not-italic" style={{ background: dot }} />}
      {children}
    </span>
  );
}

/** número gigante (hierarquia principal do bloco) */
export function Big({ children, className, size = "lg" }: { children: ReactNode; className?: string; size?: "sm" | "md" | "lg" | "xl" }) {
  const s = {
    sm: "text-[34px] md:text-[40px]",
    md: "text-[44px] md:text-[56px]",
    lg: "text-[52px] md:text-[clamp(56px,5.4vw,84px)]",
    xl: "text-[64px] md:text-[clamp(72px,7vw,112px)]",
  }[size];
  return <span className={cn("bn-big block font-black leading-[0.85] tracking-[-0.055em] tabular-nums", s, className)}>{children}</span>;
}

/** barra de progresso em pílula com o gradiente roxo→rosa */
export function GradBar({ pct, label, className, height = 40 }: { pct: number; label?: ReactNode; className?: string; height?: number }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div className={cn("relative overflow-hidden rounded-full bg-[#1e1e1e]", className)} style={{ height }} role="progressbar" aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}>
      <i className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700" style={{ width: `${w ? Math.max(w, 8) : 0}%`, background: GRAD, boxShadow: "0 0 28px #AB9EFF66" }} />
      {label !== undefined && <span className={cn("absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-extrabold", w >= 14 ? "text-black" : "text-[#8a8a85]")}>{label}</span>}
    </div>
  );
}

/** pílula (botão) — off-white com texto preto, ou escura */
export function Pill({ children, onClick, tone = "off", className, label, type = "button", expanded }: { children: ReactNode; onClick?: () => void; tone?: "off" | "dark" | "black"; className?: string; label?: string; type?: "button" | "submit"; expanded?: boolean }) {
  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      className={cn(
        "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-extrabold transition-colors",
        tone === "off" && "bg-[#F4F4F0] text-black hover:bg-white",
        tone === "dark" && "border border-[#222] bg-[#121212] text-[#f4f4f0] hover:bg-[#1b1b1b]",
        tone === "black" && "bg-black text-white hover:bg-[#1a1a1a]",
        className
      )}
    >
      {children}
    </button>
  );
}

/** etiqueta pequena (ex.: "Atrasada" preta com texto rosa) */
export function Tag({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.12em]", className)} style={style}>
      {children}
    </span>
  );
}
