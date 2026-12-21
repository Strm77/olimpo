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
  laranja: "#ffd84d",
  texto: "#f4f4f0",
  linha: "#222222",
} as const;
export type Tone = "verde" | "vermelho" | "amarelo" | "azul" | "cinza";

export const panel = "rounded-[24px] border border-[#222] bg-[#121212] p-4 sm:p-5";
export const h2 = "text-lg font-black tracking-[-0.035em] text-[#f4f4f0] sm:text-[22px]";
export const sub = "mt-0.5 text-sm text-[#8a8a85]";
export const inp =
  "h-10 w-full min-w-0 rounded-xl border border-[#222] bg-[#0b0b0b] px-3 text-sm text-[#f4f4f0] placeholder:text-[#5c5c58] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd84d] [color-scheme:dark]";
export const lbl = "mb-1 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#8a8a85]";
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
        "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4",
        kind === "primary" && "bg-[#ffd84d] text-[#000000] hover:bg-[#ffe27a]",
        kind === "solid" && "bg-[#f4f4f0] text-[#000000] hover:bg-[#ffffff]",
        kind === "ok" && "bg-[#4be38d] text-[#000000] hover:bg-[#6cf0a5]",
        kind === "ghost" && "border border-[#222] bg-[#121212] text-[#f4f4f0] hover:bg-[#1b1b1b]",
        kind === "danger" && "border border-[#ff4fa3]/40 bg-[#000] text-[#ff4fa3] hover:bg-[#1a0812]",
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
      className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#222] text-[#d6d6d1] hover:bg-[#1c1c1c] disabled:opacity-40 [&_svg]:h-4 [&_svg]:w-4", className)}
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
        <span id={id} role="tooltip" className="absolute right-0 top-7 z-30 w-64 rounded-xl border border-[#222] bg-[#0b0b0b] p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-[#d6d6d1] shadow-xl">
          {text}
        </span>
      )}
    </span>
  );
}

/** contador no estilo bento: micro-rótulo, número grande e brilho difuso na cor do significado.
 *  solid: bloco chapado na cor (texto preto), para o número mais importante. */
export function Kpi({ label, value, tone = "cinza", hint, info, testid, onClick, solid, className }: { label: string; value: string; tone?: Tone; hint?: ReactNode; info: ReactNode; testid?: string; onClick?: () => void; solid?: boolean; className?: string }) {
  const color = C[tone];
  const flat = solid && tone !== "cinza";
  /* contagens curtas (ex.: "12") ganham número gigante; valores em reais ficam menores para caber */
  const short = value.length <= 5;
  return (
    <div
      className={cn("relative flex min-h-[132px] min-w-0 flex-col overflow-visible rounded-[24px] p-4 sm:p-5", flat ? "text-black" : "border border-[#222] text-[#f4f4f0]", className)}
      style={{ background: flat ? color : tone === "cinza" ? "#121212" : `radial-gradient(85% 60% at 50% 110%, ${color}88, ${color}1a 55%, transparent 80%), #121212` }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className={cn("flex min-w-0 items-start gap-2 text-[10.5px] font-extrabold uppercase leading-tight tracking-[0.1em]", flat ? "text-black/70" : "text-[#8a8a85]")}>
          <span className="mt-[3px] h-2 w-2 shrink-0 rounded-full" style={{ background: flat ? "#000" : color }} />
          <span className="min-w-0 [overflow-wrap:normal] [word-break:keep-all]">{label}</span>
        </p>
        <InfoTip text={info} label={label} />
      </div>
      <button type="button" disabled={!onClick} onClick={onClick} className="mt-auto block w-full pt-3 text-left disabled:cursor-default">
        <span data-testid={testid} className={cn("block whitespace-nowrap font-black leading-[0.9] tracking-[-0.05em]", short ? (flat ? "text-[64px] sm:text-[clamp(64px,6vw,96px)]" : "text-[44px] sm:text-[52px]") : flat ? "text-[clamp(1.9rem,7vw,3.4rem)] sm:text-[clamp(2.2rem,3.6vw,3.6rem)]" : "text-[clamp(1.3rem,5vw,2.2rem)] sm:text-[clamp(1.5rem,2.3vw,2.3rem)]", num)}>
          {value}
        </span>
        {hint && <span className={cn("mt-2 block truncate text-xs font-semibold", flat ? "text-black/65" : "text-[#8a8a85]")}>{hint}</span>}
      </button>
    </div>
  );
}

/** chips de filtro rápido */
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; count?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors",
            value === o.value ? "bg-[#f4f4f0] text-[#000000]" : "border border-[#222] bg-[#121212] text-[#bdbdb8] hover:bg-[#1b1b1b]"
          )}
        >
          {o.label}
          {o.count !== undefined && <span className={cn("rounded-full px-1.5 text-[10px]", value === o.value ? "bg-[#000000] text-[#ffffff]" : "bg-[#222]")}>{o.count}</span>}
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
        className={cn("estilo-tarefas conteudo-escuro flex h-full w-full flex-col overflow-hidden border-l border-[#222] bg-[#0a0a0a] text-[#f4f4f0]", wide ? "max-w-3xl" : "max-w-xl")}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#222] px-5 py-4">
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
    <div role="status" className="fixed inset-x-3 bottom-24 z-[85] mx-auto w-fit max-w-[90vw] rounded-full bg-[#f4f4f0] px-5 py-2.5 text-sm font-bold text-[#000000] md:bottom-6">
      {msg}
    </div>
  ) : null;
  return { toast: setMsg, node };
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[20px] border-2 border-dashed border-[#222] px-4 py-8 text-center text-sm font-bold text-[#6f6f6a]">{children}</p>;
}

export function Bar({ pct, color = C.verde }: { pct: number; color?: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[#222]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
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
