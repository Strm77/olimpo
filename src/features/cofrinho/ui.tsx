import { useEffect, useState, type ReactNode } from "react";
import {
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Droplets,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wifi,
  Zap,
  HandCoins,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BANKS, addMonths, monthKey, monthName, todayIso, type BankId, type BillType } from "./data";

export const whiteCard = "rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";
/** título e subtítulo padrão das tabelas/quadros do Cofrinho (mesmo tamanho em todas as abas) */
export const tableTitle = "text-xl font-light leading-tight [overflow-wrap:anywhere] sm:text-2xl";
export const tableSub = "mt-0.5 text-sm text-neutral-500";
export const field =
  "h-10 w-full rounded-full border border-transparent bg-[#f2f2ee] px-4 text-sm text-ink placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid";
export const smallLabel = "mb-1 block px-1 text-xs text-neutral-500";

export const BILL_ICONS: Record<BillType, ReactNode> = {
  moradia: <House />,
  energia: <Zap />,
  agua: <Droplets />,
  internet: <Wifi />,
  telefone: <Smartphone />,
  cartao: <CreditCard />,
  saude: <HeartPulse />,
  educacao: <GraduationCap />,
  seguro: <ShieldCheck />,
  impostos: <Landmark />,
  transporte: <Car />,
  divida: <HandCoins />,
  outros: <Receipt />,
};

export function BillIcon({ type, bank, className }: { type: BillType; bank?: BankId; className?: string }) {
  const b = bank ? BANKS[bank] : null;
  return (
    <span
      className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f2f2ee] text-ink [&_svg]:h-4 [&_svg]:w-4", className)}
      style={b ? { background: b.bg, color: b.fg } : undefined}
    >
      {BILL_ICONS[type]}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex max-w-full overflow-x-auto rounded-full bg-[#f2f2ee] p-1 [scrollbar-width:none]", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "shrink-0 rounded-full px-4 py-1.5 text-sm transition-colors",
            value === o.value ? "bg-ink text-white" : "text-neutral-600 hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- roleta horizontal de meses (3 por vez) ---------- */
export function MonthRoller({ value, onChange, info }: { value: string; onChange: (m: string) => void; info?: (m: string) => ReactNode }) {
  const current = monthKey(todayIso());
  const [start, setStart] = useState(() => addMonths(value, -1));

  /* se o mês escolhido mudar para fora da janela (ex.: ao restaurar), recentraliza */
  useEffect(() => {
    setStart((s) => (value < s || value > addMonths(s, 2) ? addMonths(value, -1) : s));
  }, [value]);

  const months = [0, 1, 2].map((i) => addMonths(start, i));
  const arrow =
    "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:bg-ink hover:text-acid";

  return (
    <div className="flex items-center gap-2 sm:gap-3" aria-label="Meses">
      <button type="button" className={arrow} aria-label="Meses anteriores" onClick={() => setStart((s) => addMonths(s, -3))}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="relative grid min-w-0 flex-1 grid-cols-3 gap-2 sm:gap-3">
        {/* linha da timeline */}
        <span aria-hidden className="pointer-events-none absolute left-4 right-4 top-1/2 h-px bg-neutral-300" />
        {months.map((m) => {
          const isCurrent = m === current;
          const selected = m === value;
          const y = m.slice(0, 4);
          return (
            <button
              key={m}
              type="button"
              aria-pressed={selected}
              aria-label={`${monthName(m)} de ${y}${isCurrent ? " (mês atual)" : ""}`}
              onClick={() => onChange(m)}
              className={cn(
                "relative min-w-0 rounded-[20px] px-2 py-2.5 text-center transition-all sm:px-4 sm:py-3",
                isCurrent ? "!bg-[#ffd84d] !text-[#000000]" : "bg-white text-ink hover:bg-[#ecece7]",
                selected ? "ring-2 ring-ink ring-offset-2 ring-offset-[#f6f6f3]" : "opacity-80 hover:opacity-100"
              )}
            >
              <span className="bn-title block truncate text-base sm:text-[22px]">
                <span className="sm:hidden">{monthName(m, "short")}</span>
                <span className="hidden sm:inline">{monthName(m)}</span>
              </span>
              <span className={cn("block text-[11px] font-bold", isCurrent ? "!text-[#000000]/70" : "text-neutral-500")}>
                {y}
                {isCurrent && " · atual"}
              </span>
              {info && <span className="mt-1 hidden truncate text-[11px] sm:block">{info(m)}</span>}
            </button>
          );
        })}
      </div>
      <button type="button" className={arrow} aria-label="Próximos meses" onClick={() => setStart((s) => addMonths(s, 3))}>
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

/* ---------- miniatura de cartão com as cores do banco ---------- */
export function MiniCard({
  bank,
  last4,
  title,
  subtitle,
  selected,
  onClick,
  small,
}: {
  bank: BankId;
  last4: string;
  title?: string;
  subtitle?: string;
  selected?: boolean;
  onClick?: () => void;
  small?: boolean;
}) {
  const b = BANKS[bank];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-pressed={onClick ? selected : undefined}
      className={cn(
        "relative flex shrink-0 flex-col justify-between overflow-hidden rounded-[18px] text-left shadow-[0_10px_24px_-14px_rgba(0,0,0,0.6)] transition-transform",
        small ? "h-7 w-11 rounded-md p-1" : "aspect-[1.586] w-56 p-4",
        onClick && "hover:-translate-y-0.5",
        selected && "ring-2 ring-ink ring-offset-2 ring-offset-[#f6f6f3]"
      )}
      style={{ background: b.bg, color: b.fg }}
    >
      {/* brilho */}
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-white/15" />
      {small ? (
        <span className="text-[8px] font-semibold leading-none">{last4}</span>
      ) : (
        <>
          <div className="flex items-start justify-between">
            <span className="text-sm font-semibold">{b.name}</span>
            <span aria-hidden className="h-6 w-8 rounded-md bg-gradient-to-br from-yellow-200 to-yellow-500 opacity-90" />
          </div>
          <div>
            <p className="font-mono text-sm tracking-widest opacity-90">•••• {last4}</p>
            {title && <p className="mt-1 text-lg font-medium leading-tight">{title}</p>}
            {subtitle && <p className="text-[11px] opacity-75">{subtitle}</p>}
          </div>
        </>
      )}
    </Tag>
  );
}

/* ---------- gráfico de rosca (pizza) ---------- */
export function Donut({ data, size = 200, center }: { data: { label: string; value: number; color: string }[]; size?: number; center?: ReactNode }) {
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const r = 70;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" role="img" aria-label="Gastos por categoria">
        <circle cx="90" cy="90" r={r} fill="none" stroke="#f2f2ee" strokeWidth="26" />
        {data.map((d) => {
          const len = (d.value / total) * c;
          const el = (
            <circle
              key={d.label}
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth="26"
              strokeDasharray={`${Math.max(len - 2, 0)} ${c}`}
              strokeDashoffset={-acc}
            >
              <title>{d.label}</title>
            </circle>
          );
          acc += len;
          return el;
        })}
      </svg>
      {center && <div className="absolute inset-0 grid place-items-center text-center">{center}</div>}
    </div>
  );
}
