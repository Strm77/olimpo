/** Stefanini 2 · CRM — peças de interface compartilhadas e navegação interna. */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmStore } from "./store";
import type { Id, Sector } from "./model";

/* ======================= navegação ======================= */
export type CrmTab = "inicio" | "dashboard" | "clientes" | "projetos" | "oportunidades" | "atividades" | "contatos" | "documentos" | "nogo" | "planejamento" | "fechamento";
export type Open = { k: "cliente"; id: Id; sub?: string } | { k: "negocio"; id: Id; sub?: string };
export interface Nav {
  tab: CrmTab;
  open: Open | null;
  stack: Open[];
}
export interface CrmCtxValue {
  store: CrmStore;
  nav: Nav;
  sector: Sector | "todos";
  setTab: (t: CrmTab) => void;
  go: (o: Open) => void;
  back: () => void;
  setSub: (sub: string) => void;
  person: (id: Id | null) => void; // abre a ficha da pessoa (gaveta)
  /** "stefanini": visual do menu Stefanini (marca do cliente, mascotes, termômetro) */
  look?: "stefanini";
}
export const CrmCtx = createContext<CrmCtxValue | null>(null);
export const useCrm = () => useContext(CrmCtx)!;

/* ======================= estilos ======================= */
export const inp =
  "w-full rounded-2xl border border-black/10 bg-neutral-50 px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-neutral-400 focus:border-ink focus:bg-white disabled:opacity-60";
export const card = "rounded-[26px] bg-white";

export function Field({ label, children, className, req, hint }: { label: string; children: ReactNode; className?: string; req?: boolean; hint?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 flex items-center gap-1 text-xs font-medium text-neutral-600">
        {label}
        {req && <span className="text-rose-500">*</span>}
        {hint && <span className="ml-auto font-normal text-neutral-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function Btn({
  children, onClick, kind = "light", className, disabled, type = "button", title,
}: { children: ReactNode; onClick?: () => void; kind?: "dark" | "light" | "lime" | "danger" | "ghost"; className?: string; disabled?: boolean; type?: "button" | "submit"; title?: string }) {
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4",
        kind === "dark" && "bg-ink text-white hover:bg-ink/85",
        kind === "light" && "border border-black/10 bg-white text-ink hover:bg-neutral-100",
        kind === "lime" && "bg-acid text-ink hover:bg-acid-600",
        kind === "danger" && "bg-rose-600 text-white hover:bg-rose-700",
        kind === "ghost" && "text-neutral-600 hover:bg-neutral-100 hover:text-ink",
        className
      )}
    >
      {children}
    </button>
  );
}

export const Chip = ({ children, cls, className }: { children: ReactNode; cls?: string; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", cls ?? "bg-neutral-100 text-neutral-700", className)}>{children}</span>
);

export const SECTOR_UI: Record<Sector, { label: string; chip: string; dot: string }> = {
  publico: { label: "Público", chip: "bg-[#C6BDFF] text-black", dot: "bg-sky-500" },
  privado: { label: "Privado", chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
};
export const SectorChip = ({ s }: { s: Sector }) => (
  <Chip cls={SECTOR_UI[s].chip}>
    <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR_UI[s].dot)} />
    {SECTOR_UI[s].label}
  </Chip>
);

/** abas horizontais (mesmo visual do submenu dos outros módulos) */
export function Tabs<T extends string>({ tabs, value, onChange, label, small }: { tabs: { id: T; label: string; icon?: ReactNode; n?: number; danger?: boolean }[]; value: T; onChange: (t: T) => void; label: string; small?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={cn("inline-flex min-w-0 max-w-full overflow-x-auto rounded-full p-1 [scrollbar-width:none]", small ? "bg-neutral-100" : "bg-white")}>
      {tabs.map((t) => {
        const on = value === t.id;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-full transition-colors [&_svg]:h-4 [&_svg]:w-4",
              small ? "px-3 py-1.5 text-[13px]" : "px-4 py-2 text-sm",
              on ? (t.danger ? "bg-rose-600 text-white" : "bg-ink text-white") : t.danger ? "text-rose-600 hover:text-rose-700" : "text-neutral-600 hover:text-ink"
            )}
          >
            {t.icon && <span className={on && !t.danger ? "text-acid" : ""}>{t.icon}</span>}
            {t.label}
            {t.n !== undefined && <span className={cn("text-xs", on ? (t.danger ? "text-white/80" : "text-acid") : "text-neutral-400")}>{t.n}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder: string }) {
  return (
    <label className="relative block min-w-[180px] flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(inp, "rounded-full bg-white pl-9")} />
    </label>
  );
}

export function Select({ value, onChange, children, className, label }: { value: string; onChange: (v: string) => void; children: ReactNode; className?: string; label?: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(inp, "w-auto rounded-full bg-white pr-8", className)}>
      {children}
    </select>
  );
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-[26px] bg-white px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-neutral-100 text-neutral-500 [&_svg]:h-6 [&_svg]:w-6">{icon}</span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-neutral-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export const Kpi = ({ label, value, sub, tone, onClick }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "dark" | "red" | "green"; onClick?: () => void }) => {
  const Tag = onClick ? "button" : "div";
  // bento: tons saturados chapados com texto preto; neutro = cartão escuro
  const solid = tone === "dark" ? "#9B8CFF" : tone === "red" ? "#FF4FA3" : tone === "green" ? "#4BE38D" : null;
  return (
    <Tag
      onClick={onClick}
      style={solid ? { background: solid, color: "#000" } : undefined}
      className={cn(
        "flex min-h-[132px] flex-col rounded-[24px] p-4 text-left",
        !solid && "border border-[#222] !bg-[#121212] text-white",
        onClick && "transition-transform active:scale-[.98]"
      )}
    >
      <p className={cn("text-[10.5px] font-extrabold uppercase tracking-[.14em] [word-break:keep-all]", solid ? "text-black/70" : "text-neutral-400")}>{label}</p>
      <p className="mt-auto pt-3 text-[44px] font-black leading-[.85] tracking-[-.05em] tabular-nums sm:text-[56px]">{value}</p>
      {sub && <p className={cn("mt-2 text-xs font-semibold", solid ? "text-black/65" : "text-neutral-500")}>{sub}</p>}
    </Tag>
  );
};

/** janela (no celular ocupa a tela) */
export function Modal({ title, onClose, children, wide, footer }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-[#f6f6f3] shadow-2xl sm:rounded-[28px]",
          wide ? "sm:max-w-4xl" : "sm:max-w-2xl"
        )}
      >
        <header className="flex items-center gap-3 border-b border-black/5 bg-white px-5 py-4">
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-full hover:bg-neutral-100">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="flex flex-wrap items-center gap-2 border-t border-black/5 bg-white px-5 py-3 pb-[max(0.75rem,var(--safe-bottom))]">{footer}</footer>}
      </div>
    </div>
  );
}

export const ErrorLine = ({ msg }: { msg: string | null }) => (msg ? <p className="rounded-2xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{msg}</p> : null);

/** ano em área expansível (abre o ano atual por padrão) */
export function YearBlock({ year, count, children, open: initial, danger, extra }: { year: number; count: number; children: ReactNode; open?: boolean; danger?: boolean; extra?: ReactNode }) {
  const [open, setOpen] = useState(initial ?? year === new Date().getFullYear());
  return (
    <section className={cn("rounded-[26px]", danger ? "bg-rose-50/70 ring-1 ring-rose-200" : "bg-white")}>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left">
        <span className={cn("text-xl font-semibold tabular-nums", danger ? "text-rose-700" : "text-ink")}>{year}</span>
        <Chip cls={danger ? "bg-rose-600 text-white" : "bg-ink text-white"}>
          {count} registro{count === 1 ? "" : "s"}
        </Chip>
        {extra}
        <ChevronDown className={cn("ml-auto h-5 w-5 text-neutral-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="px-3 pb-4 sm:px-5">{children}</div>}
    </section>
  );
}

export function BackBar({ label, crumbs }: { label?: string; crumbs: ReactNode[] }) {
  const { back } = useCrm();
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-sm text-neutral-500">
      <button onClick={back} className="mr-1 inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-ink hover:bg-neutral-100">
        <ChevronLeft className="h-4 w-4" /> {label ?? "Voltar"}
      </button>
      {crumbs.map((c, i) => (
        <span key={i} className={cn("truncate", i === crumbs.length - 1 && "font-medium text-ink")}>
          {i > 0 && <span className="mx-1 text-neutral-300">/</span>}
          {c}
        </span>
      ))}
    </nav>
  );
}

/** lista de sugestões para campos de "responsável" */
export const PeopleList = ({ id, people }: { id: string; people: string[] }) => (
  <datalist id={id}>
    {people.map((p) => (
      <option key={p} value={p} />
    ))}
  </datalist>
);

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";
const PALETTE = ["#2563eb", "#0891b2", "#059669", "#ca8a04", "#ea580c", "#dc2626", "#db2777", "#7c3aed", "#4f46e5", "#0d9488"];
export const colorOf = (s: string) => PALETTE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];
export const Avatar = ({ name, size = 36, ring }: { name: string; size?: number; ring?: boolean }) => (
  <span
    className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-white", ring && "ring-2 ring-acid ring-offset-2")}
    style={{ width: size, height: size, background: colorOf(name || "?"), fontSize: size * 0.38 }}
  >
    {initialsOf(name)}
  </span>
);
