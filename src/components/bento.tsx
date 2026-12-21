/** Peças "bento" na mesma linguagem da aba Tarefas: cartões escuros com número enorme e brilho,
 *  blocos de cor saturada com texto preto e a barra em degradê roxo → rosa. */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const BN = {
  lilas: "#9b8cff",
  lilasClaro: "#c6bdff",
  verde: "#4be38d",
  verdeClaro: "#a6f4c6",
  amarelo: "#ffd84d",
  amareloClaro: "#ffe99a",
  rosa: "#ff4fa3",
  rosaClaro: "#ffb3d6",
  texto: "#f4f4f0",
  mudo: "#8a8a85",
} as const;
export const GRADIENTE = `linear-gradient(90deg, ${BN.lilasClaro}, ${BN.lilas} 55%, ${BN.rosa})`;

/** título de seção: grosso, com o quadradinho de cor */
export function BentoTitle({ children, color = BN.lilas, action, className }: { children: ReactNode; color?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <h2 className="bn-title text-[clamp(26px,3vw,40px)] text-[#f4f4f0]">
        {children}
        <span aria-hidden className="ml-[0.06em] inline-block h-[0.22em] w-[0.22em]" style={{ background: color }} />
      </h2>
      {action && <div className="min-w-0 max-w-full">{action}</div>}
    </div>
  );
}

/** cartão com número grande. fill = bloco de cor saturada (texto preto); sem fill = escuro com brilho na cor */
export function Stat({
  label,
  value,
  color = BN.lilas,
  fill,
  money,
  hint,
  extra,
  onClick,
  testid,
  className,
  minH = 168,
}: {
  label: ReactNode;
  value: ReactNode;
  color?: string;
  fill?: boolean;
  money?: boolean;
  hint?: ReactNode;
  extra?: ReactNode;
  onClick?: () => void;
  testid?: string;
  className?: string;
  minH?: number;
}) {
  const style: CSSProperties = { minHeight: minH, ...(fill ? { background: color } : {}) };
  const body = (
    <>
      {!fill && <span aria-hidden className="bn-glow" style={{ background: color }} />}
      <span className="relative flex items-start justify-between gap-2">
        <span className={cn("flex min-w-0 items-center gap-2 text-[13px] font-bold", fill ? "text-[#000000]/75" : "text-[#c9c9c4]")}>
          {!fill && <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />}
          <span className="min-w-0 truncate">{label}</span>
        </span>
        {extra}
      </span>
      <span className="relative mt-auto block pt-4">
        <span data-testid={testid} className={cn("bn-big block", money && "bn-money")}>
          {value}
        </span>
        {hint && <span className={cn("mt-2 block truncate text-xs font-semibold", fill ? "text-[#000000]/70" : "text-[#8a8a85]")}>{hint}</span>}
      </span>
    </>
  );
  const cls = cn("bn-card flex flex-col p-4 text-left sm:p-5", fill && "bn-fill", onClick && "transition-transform hover:-translate-y-0.5", className);
  return onClick ? (
    <button type="button" onClick={onClick} className={cls} style={style}>
      {body}
    </button>
  ) : (
    <div className={cls} style={style}>
      {body}
    </div>
  );
}

/** cartão de progresso: % enorme + barra grossa em degradê roxo → rosa */
export function ProgressCard({ label, pct, caption, inside, footer, className }: { label: ReactNode; pct: number; caption?: ReactNode; inside?: ReactNode; footer?: ReactNode; className?: string }) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div className={cn("bn-card flex flex-col justify-between gap-3 p-4 sm:p-5", className)} style={{ minHeight: 168 }}>
      <div className="flex items-start justify-between gap-3">
        <span className="bn-big" style={{ fontSize: "clamp(52px, 16cqi, 100px)" }}>
          {p}
          <span className="relative top-[0.08em] ml-[0.02em] align-top text-[0.42em] tracking-[-0.02em]">%</span>
        </span>
        <span className="min-w-0 text-right">
          <span className="block text-[13px] font-semibold text-[#c9c9c4]">{label}</span>
          {caption && <span className="bn-title mt-1 block text-[clamp(16px,2vw,22px)]">{caption}</span>}
        </span>
      </div>
      <div className="relative h-11 rounded-full bg-[#1e1e1e]" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
        <i
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
          style={{ width: `${p ? Math.max(p, 12) : 0}%`, background: GRADIENTE, boxShadow: `0 0 28px ${BN.lilas}66` }}
        />
        {inside && <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[13px] font-extrabold text-[#000000]">{inside}</span>}
      </div>
      {footer && <p className="truncate text-[13px] font-semibold text-[#8a8a85]">{footer}</p>}
    </div>
  );
}

/** bloco de cor saturada com título grosso (como os blocos de tarefa) */
export function Tile({ color, tag, title, children, onClick, className, size = "m" }: { color: string; tag?: ReactNode; title: ReactNode; children?: ReactNode; onClick?: () => void; className?: string; size?: "s" | "m" | "l" }) {
  const cls = cn("bn-card bn-fill flex min-w-0 flex-col p-4 text-left sm:p-5", onClick && "transition-transform hover:-translate-y-0.5", className);
  const body = (
    <>
      {tag && <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#000000] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#ffffff]">{tag}</span>}
      <span className={cn("bn-title line-clamp-3 block break-words", size === "l" ? "text-[clamp(30px,3.4vw,48px)]" : size === "m" ? "text-[clamp(22px,2.2vw,30px)]" : "text-[19px]")}>{title}</span>
      {children && <span className="mt-auto block pt-3 text-[13px] font-bold text-[#000000]/75">{children}</span>}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cls} style={{ background: color }}>
      {body}
    </button>
  ) : (
    <div className={cls} style={{ background: color }}>
      {body}
    </div>
  );
}

/** abas em pílula (branca quando ativa), iguais às ATIVAS / FEITAS */
export function PillTabs<T extends string>({ value, options, onChange, label, className }: { value: T; options: { value: T; label: ReactNode; count?: number }[]; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#262626] bg-[#121212] p-1 [scrollbar-width:none]", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={cn("inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-[12px] font-extrabold uppercase tracking-[0.1em] transition-colors", on ? "bg-[#f4f4f0] text-[#000000]" : "text-[#8a8a85] hover:text-[#f4f4f0]")}
          >
            {o.label}
            {o.count !== undefined && <span className={cn("rounded-full px-2 py-0.5 text-[10px] tracking-normal", on ? "bg-[#000000] text-[#ffffff]" : "bg-[#242424] text-[#f4f4f0]")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
