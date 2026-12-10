/**
 * Card de cliente com a identidade da marca: fundo em degradê granulado nas
 * cores do cliente, selo com a sigla, números do relacionamento e o contato
 * principal com acesso rápido.
 */
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS, digits, fmtDate, type Client, type Contact } from "./data";
import { brandOf, mix, type BrandSource } from "./marca";
import { Mascote, tempInfo } from "./perfil";

export function brandBackground(client: BrandSource) {
  const b = brandOf(client);
  return {
    background: `radial-gradient(120% 90% at 100% 0%, ${b.accent} 0%, transparent 46%), radial-gradient(90% 80% at 0% 100%, ${mix(b.primary, "#000000", 0.35)} 0%, transparent 70%), linear-gradient(160deg, ${mix(b.primary, "#ffffff", 0.12)} 0%, ${b.primary} 55%, ${mix(b.primary, "#000000", 0.2)} 100%)`,
    color: b.ink,
  };
}

/** selo redondo com a sigla do cliente (lembra a marca sem copiar o logotipo) */
export function BrandSeal({ client, size = 56 }: { client: BrandSource; size?: number }) {
  const b = brandOf(client);
  const fs = b.mark.length > 4 ? size * 0.2 : b.mark.length > 2 ? size * 0.27 : size * 0.38;
  if (b.logo)
    return (
      <span className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-4" style={{ width: size, height: size, ["--tw-ring-color" as string]: `${b.ink}33` }} aria-hidden>
        <img src={b.logo} alt="" className="h-[74%] w-[74%] object-contain" />
      </span>
    );
  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full font-black tracking-tight ring-4"
      style={{ width: size, height: size, background: b.primary, color: b.ink, fontSize: fs, ["--tw-ring-color" as string]: `${b.ink}33` }}
      aria-hidden
    >
      <span className="absolute inset-x-0 bottom-0 h-[38%]" style={{ background: b.accent }} />
      <span className="absolute bottom-[34%] left-1/2 h-1.5 w-[70%] -translate-x-1/2 rounded-full" style={{ background: b.accent, opacity: 0.55 }} />
      <span className="relative -translate-y-[12%] leading-none">{b.mark}</span>
    </span>
  );
}

export interface ClientStats {
  people: number;
  projects: number;
  open: number;
  acts: number;
  last?: string;
  temp?: number;
  primary?: Contact;
}

export function ClientBrandCard({ client, stats, onOpen }: { client: Client; stats: ClientStats; onOpen: () => void }) {
  const b = brandOf(client);
  const st = STATUS[client.status];
  const muted = b.ink === "#ffffff" ? "rgba(255,255,255,.72)" : "rgba(0,0,0,.62)";
  const glass = b.ink === "#ffffff" ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.45)";
  const p = stats.primary;
  const phone = p ? digits(p.phone) : "";
  return (
    <article data-client={client.name} className="grain flex flex-col overflow-hidden rounded-[30px] p-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,.35)]" style={brandBackground(client)}>
      <div className="flex items-start justify-between gap-3">
        <BrandSeal client={client} size={64} />
        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", st.cls)}>{st.label}</span>
      </div>

      <button onClick={onOpen} className="mt-4 text-left" aria-label={`Abrir cliente ${client.name}`}>
        <h3 className="text-2xl font-semibold leading-tight tracking-tight">{client.name}</h3>
        <p className="truncate text-sm" style={{ color: muted }}>
          {[client.segment, client.city].filter(Boolean).join(" · ") || "—"}
        </p>
      </button>

      {client.about.summary && (
        <p className="mt-2 line-clamp-2 text-sm" style={{ color: muted }}>
          {client.about.summary}
        </p>
      )}

      <div className="mt-4 grid grid-cols-3 rounded-2xl py-2.5 text-center backdrop-blur-sm" style={{ background: glass }}>
        {[
          [String(stats.projects), stats.projects === 1 ? "projeto" : "projetos"],
          [String(stats.open), "oportunid."],
          [stats.last ? fmtDate(stats.last).slice(0, 6) : "—", "última conversa"],
        ].map(([v, k], i) => (
          <div key={k} className={cn("min-w-0 px-1", i > 0 && "border-l")} style={{ borderColor: `${b.ink}22` }}>
            <p className="text-lg font-semibold tabular-nums leading-tight">{v}</p>
            <p className="truncate text-[11px]" style={{ color: muted }}>
              {k}
            </p>
          </div>
        ))}
      </div>

      {typeof stats.temp === "number" && (
        <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: muted }}>
          <span className="h-2 w-2 rounded-full" style={{ background: tempInfo(stats.temp).color }} />
          Relacionamento {tempInfo(stats.temp).label.toLowerCase()} · {stats.temp}°{stats.acts > 0 && ` · ${stats.acts} atividade${stats.acts > 1 ? "s" : ""} em aberto`}
        </div>
      )}

      <div className="mt-auto flex items-center gap-2 pt-4">
        {p && (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Mascote contact={p} mood={stats.temp ?? 50} className="h-9 w-9" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{p.name}</span>
              <span className="block truncate text-[11px]" style={{ color: muted }}>
                {p.role || "contato principal"}
              </span>
            </span>
          </span>
        )}
        {p && (phone || p.email) ? (
          <a
            href={phone ? `https://wa.me/55${phone}` : `mailto:${p.email}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white pl-4 pr-1 text-sm font-medium text-ink shadow-sm hover:bg-neutral-100"
          >
            Falar
            <span className="grid h-8 w-8 place-items-center rounded-full text-white" style={{ background: b.primary === "#ffffff" ? "#0d0d0d" : mix(b.primary, "#000000", 0.15) }}>
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </a>
        ) : (
          <button onClick={onOpen} className="ml-auto inline-flex h-10 items-center gap-2 rounded-full bg-white pl-4 pr-1 text-sm font-medium text-ink shadow-sm hover:bg-neutral-100">
            Abrir
            <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </button>
        )}
      </div>
    </article>
  );
}

/** versão compacta, para o Início */
export function ClientMiniCard({ client, stats, onOpen }: { client: Client; stats: ClientStats; onOpen: () => void }) {
  const b = brandOf(client);
  const muted = b.ink === "#ffffff" ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.6)";
  return (
    <button
      onClick={onOpen}
      aria-label={`Abrir cliente ${client.name}`}
      className="grain flex w-[210px] shrink-0 snap-start flex-col rounded-[24px] p-4 text-left shadow-[0_8px_24px_-14px_rgba(0,0,0,.45)] transition-transform hover:-translate-y-0.5 sm:w-auto"
      style={brandBackground(client)}
    >
      <div className="flex items-center gap-3">
        <BrandSeal client={client} size={42} />
        <span className="min-w-0">
          <span className="block truncate font-semibold leading-tight">{client.name}</span>
          <span className="block truncate text-[11px]" style={{ color: muted }}>
            {client.segment || STATUS[client.status].label}
          </span>
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs" style={{ color: muted }}>
        <span>
          <b className="text-sm tabular-nums" style={{ color: b.ink }}>
            {stats.open}
          </b>{" "}
          oport.
        </span>
        <span>
          <b className="text-sm tabular-nums" style={{ color: b.ink }}>
            {stats.projects}
          </b>{" "}
          proj.
        </span>
        <span>
          <b className="text-sm tabular-nums" style={{ color: b.ink }}>
            {stats.acts}
          </b>{" "}
          ativ.
        </span>
        {typeof stats.temp === "number" && (
          <span className="ml-auto flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: tempInfo(stats.temp).color }} />
            {stats.temp}°
          </span>
        )}
      </div>
    </button>
  );
}
