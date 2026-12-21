/** Peças visuais do Cofrinho no padrão escuro do Olimpo (mesma linguagem da aba Tarefas). */
import { useEffect, useId, useState, type ReactNode } from "react";
import { Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* cores com significado fixo */
export const C = {
  verde: "#4be38d",
  vermelho: "#ff4fa3",
  amarelo: "#ffd84d",
  azul: "#9b8cff",
  cinza: "#8a8a85",
  laranja: "#ff4d17",
  texto: "#f4f4f0",
  linha: "#262626",
} as const;
export type Tone = "verde" | "vermelho" | "amarelo" | "azul" | "cinza";

export const panel = "rounded-[24px] border border-[#262626] bg-[#121212] p-4 sm:p-5";
export const h2 = "bn-title text-[22px] text-[#f4f4f0] sm:text-[26px]";
export const sub = "mt-0.5 text-sm text-[#8a8a85]";
export const inp =
  "h-10 w-full min-w-0 rounded-xl border border-[#2c2c2c] bg-[#0b0b0b] px-3 text-sm text-[#f4f4f0] placeholder:text-[#5c5c58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff4d17] [color-scheme:dark]";
export const lbl = "mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#8a8a85]";
export const num = "tabular-nums";

export function Btn({
  children,
  kind = "ghost",
  className,
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "ghost" | "danger" | "solid" | "ok" }) {
  return (
    <button
      type="button"
      {...p}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4",
        kind === "primary" && "bg-[linear-gradient(90deg,#c6bdff,#9b8cff_55%,#ff4fa3)] font-extrabold text-[#000000] hover:brightness-110",
        kind === "solid" && "bg-[#ffffff] text-[#000000] hover:bg-[#e8e8e4]",
        kind === "ok" && "bg-[#4be38d] text-[#000000] hover:bg-[#6cf0a5]",
        kind === "ghost" && "border border-[#2c2c2c] bg-transparent text-[#f4f4f0] hover:bg-[#1c1c1c]",
        kind === "danger" && "border border-[#5a2a24] bg-transparent text-[#ff8b7d] hover:bg-[#2a1411]",
        className
      )}
    >
      {children}
    </button>
  );
}

export function IconBtn({ label, children, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...p}
      className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#2c2c2c] text-[#d6d6d1] hover:bg-[#1c1c1c] disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4", className)}
    >
      {children}
    </button>
  );
}

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.06em] text-[#000000]" style={{ background: C[tone] }}>
      {children}
    </span>
  );
}

/** "i" que mostra o que o número significa */
export function InfoTip({ text, label }: { text: ReactNode; label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`O que é ${label}?`}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        className="grid h-6 w-6 place-items-center rounded-full text-[#8a8a85] hover:bg-[#1f1f1f] hover:text-[#f4f4f0]"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span id={id} role="tooltip" className="absolute right-0 top-7 z-30 w-64 rounded-xl border border-[#2c2c2c] bg-[#0b0b0b] p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-[#d6d6d1] shadow-xl">
          {text}
        </span>
      )}
    </span>
  );
}

export function Kpi({ label, value, tone = "cinza", hint, info, testid, onClick }: { label: string; value: string; tone?: Tone; hint?: ReactNode; info: ReactNode; testid?: string; onClick?: () => void }) {
  const cor = tone === "cinza" ? "#6d6d68" : C[tone];
  const money = /R\$/.test(value);
  return (
    <div className="bn-card flex min-h-[150px] min-w-0 flex-col !overflow-visible p-4 sm:p-5">
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[24px]">
        <span className="bn-glow" style={{ background: cor }} />
      </span>
      <div className="relative flex items-start justify-between gap-2">
        <p className="flex min-w-0 items-start gap-2 text-[13px] font-bold leading-tight text-[#c9c9c4]">
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ background: cor }} />
          <span className="min-w-0 break-words">{label}</span>
        </p>
        <InfoTip text={info} label={label} />
      </div>
      <button type="button" disabled={!onClick} onClick={onClick} className="relative mt-auto block w-full pt-4 text-left disabled:cursor-default">
        <span data-testid={testid} className={cn("bn-big block", money && "bn-money")} style={{ color: tone === "cinza" ? C.texto : C[tone] }}>
          {value}
        </span>
        {hint && <span className="mt-2 block text-xs font-semibold text-[#8a8a85]">{hint}</span>}
      </button>
    </div>
  );
}

/** chips de filtro rápido */
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-[#262626] bg-[#121212] p-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-extrabold uppercase tracking-[0.1em] transition-colors",
            value === o.value ? "bg-[#f4f4f0] text-[#000000]" : "text-[#8a8a85] hover:text-[#f4f4f0]"
          )}
        >
          {o.label}
          {o.count !== undefined && <span className={cn("rounded-full px-1.5 text-[10px]", value === o.value ? "bg-[#000000] text-[#ffffff]" : "bg-[#262626]")}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** painel lateral (detalhes) — fecha com Esc */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-[#000000]/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cn("estilo-tarefas conteudo-escuro flex h-full w-full flex-col overflow-hidden border-l border-[#262626] bg-[#0a0a0a] text-[#f4f4f0]", wide ? "max-w-3xl" : "max-w-xl")}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#262626] px-5 py-4">
          <h2 className="min-w-0 truncate text-xl font-extrabold tracking-[-0.02em]">{title}</h2>
          <IconBtn label="Fechar" onClick={onClose}>
            <X />
          </IconBtn>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/** confirmação na própria tela (sem janela do navegador) */
export function useConfirm() {
  const [ask, setAsk] = useState<{ text: string; run: () => void } | null>(null);
  const node = ask ? (
    <div role="alertdialog" aria-label="Confirmar" className="fixed inset-x-3 bottom-24 z-[90] mx-auto flex max-w-lg flex-wrap items-center gap-3 rounded-2xl border border-[#3a3a3a] bg-[#151515] p-4 text-sm text-[#f4f4f0] shadow-2xl md:bottom-6">
      <p className="min-w-0 flex-1">{ask.text}</p>
      <Btn onClick={() => setAsk(null)}>Cancelar</Btn>
      <Btn
        kind="danger"
        onClick={() => {
          ask.run();
          setAsk(null);
        }}
      >
        Confirmar
      </Btn>
    </div>
  ) : null;
  return { confirm: (text: string, run: () => void) => setAsk({ text, run }), node };
}

/** aviso curto de retorno ("Conta paga", "Desfeito"...) */
export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <div role="status" className="fixed inset-x-3 bottom-24 z-[85] mx-auto w-fit max-w-[90vw] rounded-full bg-[#ffffff] px-4 py-2 text-sm font-semibold text-[#000000] shadow-xl md:bottom-6">
      {msg}
    </div>
  ) : null;
  return { toast: setMsg, node };
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-[#2c2c2c] px-4 py-8 text-center text-sm text-[#8a8a85]">{children}</p>;
}

export function Bar({ pct, color = C.verde }: { pct: number; color?: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-[#262626]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

/** valor digitado "1.234,56" → número (0 é aceito quando allowZero) */
export function parseMoney(raw: string, allowZero = false): number | null {
  const s = raw.replace(/[^\d,.-]/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) return null;
  return Math.round(n * 100) / 100;
}
export const moneyStr = (n: number) => n.toFixed(2).replace(".", ",");
