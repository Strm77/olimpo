/**
 * Identidade visual do Stefanini aplicada ao CRM (usada no Stefanini 3, quando look = "stefanini"):
 * selo/logo e cores da marca do cliente, mascotes e termômetro dos contatos.
 * No Stefanini 2 (sem look) tudo cai no avatar de iniciais de sempre.
 */
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandSeal, brandBackground } from "@/features/stefanini/ClienteCard";
import { brandOf, type BrandSource } from "@/features/stefanini/marca";
import { Mascote, Termometro, tempInfo } from "@/features/stefanini/perfil";
import { CLIENT_STATUS, clientName, daysFromToday, fmtDay, isActOpen, isInAnalysis, isOpenOpp, isOpportunity, type Activity, type Client, type Contact } from "./model";
import { Avatar, colorOf, useCrm } from "./ui";
import type { CrmStore } from "./store";

export const brandSrc = (c: Client): BrandSource => {
  const name = clientName(c);
  return { name, color: c.cor || colorOf(name), brand: c.brand, logo: c.logo };
};

/** número estável a partir do id (o mascote sorteia cor e forma por ele) */
const numId = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** temperatura do relacionamento: a informada no contato ou estimada pelas conversas recentes */
export function contactTemp(c: Contact, activities: Activity[]) {
  if (typeof c.temp === "number") return c.temp;
  const mine = activities.filter((a) => a.contatoId === c.id && a.status === "concluida");
  const recent = mine.filter((a) => (daysFromToday(a.concluidaEm ?? a.vencimento) ?? -999) > -90).length;
  if (!mine.length) return undefined;
  return Math.min(95, 25 + recent * 15 + (c.nivel ?? 0) * 5);
}

export function ClientFace({ c, size = 40 }: { c?: Client; size?: number }) {
  const { look } = useCrm();
  if (!c) return <Avatar name="?" size={size} />;
  return look ? <BrandSeal client={brandSrc(c)} size={size} /> : <Avatar name={clientName(c)} size={size} />;
}

export function PersonFace({ c, size = 40, ring }: { c: Contact; size?: number; ring?: boolean }) {
  const { look, store } = useCrm();
  if (!look) return <Avatar name={c.nome} size={size} ring={ring} />;
  return (
    <span className={cn("inline-block shrink-0 rounded-full", ring && "ring-2 ring-acid ring-offset-2")} style={{ width: size, height: size }}>
      <Mascote contact={{ id: numId(c.id), name: c.nome }} mood={contactTemp(c, store.activities) ?? 50} className="h-full w-full" />
    </span>
  );
}

/** termômetro do contato (só no visual Stefanini) */
export function PersonTemp({ c, compact }: { c: Contact; compact?: boolean }) {
  const { look, store } = useCrm();
  if (!look) return null;
  const t = contactTemp(c, store.activities);
  if (t === undefined) return null;
  return (
    <span className="mt-1.5 block w-full max-w-[220px]">
      <Termometro value={t} compact={compact} />
    </span>
  );
}

function stats(store: CrmStore, c: Client) {
  const deals = store.deals.filter((d) => d.clientId === c.id);
  const acts = store.activities.filter((a) => a.clientId === c.id);
  const people = store.contacts.filter((x) => x.clientId === c.id);
  const temps = people.map((p) => contactTemp(p, store.activities)).filter((t): t is number => t !== undefined);
  const last = acts
    .filter((a) => a.status === "concluida")
    .map((a) => (a.concluidaEm ?? a.vencimento ?? "").slice(0, 10))
    .filter(Boolean)
    .sort()
    .pop();
  const primary = people.find((p) => p.principal) ?? [...people].sort((a, b) => (b.influencia ?? 0) - (a.influencia ?? 0))[0];
  return {
    projects: deals.filter((d) => !isOpportunity(d) && isInAnalysis(d)).length,
    open: deals.filter(isOpenOpp).length,
    acts: acts.filter(isActOpen).length,
    temp: temps.length ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : undefined,
    last,
    primary,
  };
}

/** cartão do cliente com a marca (aba Clientes do Stefanini 3) */
export function BrandClientCard({ c, onOpen }: { c: Client; onOpen: () => void }) {
  const { store } = useCrm();
  const src = brandSrc(c);
  const b = brandOf(src);
  const st = stats(store, c);
  const muted = b.ink === "#ffffff" ? "rgba(255,255,255,.72)" : "rgba(0,0,0,.62)";
  const glass = b.ink === "#ffffff" ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.45)";
  const p = st.primary;
  const phone = (p?.telefone ?? "").replace(/\D/g, "");
  return (
    <article data-client={clientName(c)} className="grain flex flex-col overflow-hidden rounded-[30px] p-5 shadow-[0_10px_30px_-12px_rgba(0,0,0,.35)]" style={brandBackground(src)}>
      <div className="flex items-start justify-between gap-3">
        <BrandSeal client={src} size={64} />
        <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", CLIENT_STATUS[c.status].cls)}>{CLIENT_STATUS[c.status].label}</span>
      </div>
      <button onClick={onOpen} className="mt-4 text-left" aria-label={`Abrir cliente ${clientName(c)}`}>
        <h3 className="text-2xl font-semibold leading-tight tracking-tight">{clientName(c)}</h3>
        <p className="truncate text-sm" style={{ color: muted }}>
          {[c.sector === "publico" ? "Público" : "Privado", c.segmento || c.tipoInstituicao, c.cidade].filter(Boolean).join(" · ")}
        </p>
      </button>
      {c.obs && (
        <p className="mt-2 line-clamp-2 text-sm" style={{ color: muted }}>
          {c.obs}
        </p>
      )}
      <div className="mt-4 grid grid-cols-3 rounded-2xl py-2.5 text-center backdrop-blur-sm" style={{ background: glass }}>
        {[
          [String(st.projects), st.projects === 1 ? "projeto" : "projetos"],
          [String(st.open), "oportunid."],
          [st.last ? fmtDay(st.last).slice(0, 6) : "—", "última conversa"],
        ].map(([v, k], i) => (
          <div key={k} className={cn("min-w-0 px-1", i > 0 && "border-l")} style={{ borderColor: `${b.ink}22` }}>
            <p className="text-lg font-semibold tabular-nums leading-tight">{v}</p>
            <p className="truncate text-[11px]" style={{ color: muted }}>
              {k}
            </p>
          </div>
        ))}
      </div>
      {typeof st.temp === "number" && (
        <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: muted }}>
          <span className="h-2 w-2 rounded-full" style={{ background: tempInfo(st.temp).color }} />
          Relacionamento {tempInfo(st.temp).label.toLowerCase()} · {st.temp}°{st.acts > 0 && ` · ${st.acts} atividade${st.acts > 1 ? "s" : ""} em aberto`}
        </div>
      )}
      <div className="mt-auto flex items-center gap-2 pt-4">
        {p && (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Mascote contact={{ id: numId(p.id), name: p.nome }} mood={st.temp ?? 50} className="h-9 w-9" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{p.nome}</span>
              <span className="block truncate text-[11px]" style={{ color: muted }}>
                {p.cargo || "contato principal"}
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
            <span className="grid h-8 w-8 place-items-center rounded-full bg-ink text-white">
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

/** versão compacta (Início) */
export function BrandClientMini({ c, onOpen }: { c: Client; onOpen: () => void }) {
  const { store } = useCrm();
  const src = brandSrc(c);
  const b = brandOf(src);
  const st = stats(store, c);
  const muted = b.ink === "#ffffff" ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.6)";
  return (
    <button
      onClick={onOpen}
      aria-label={`Abrir cliente ${clientName(c)}`}
      className="grain flex min-h-[150px] w-[210px] shrink-0 snap-start flex-col rounded-[24px] p-4 text-left transition-transform hover:-translate-y-0.5 sm:w-auto"
      style={brandBackground(src)}
    >
      <div className="flex items-center gap-3">
        <BrandSeal client={src} size={42} />
        <span className="min-w-0">
          <span className="block truncate font-semibold leading-tight">{clientName(c)}</span>
          <span className="block truncate text-[11px]" style={{ color: muted }}>
            {c.segmento || CLIENT_STATUS[c.status].label}
          </span>
        </span>
      </div>
      <div className="mt-auto flex items-end gap-4 pt-4 text-[10px] font-extrabold uppercase tracking-[0.12em]" style={{ color: muted }}>
        {(
          [
            [st.open, "oport."],
            [st.projects, "proj."],
            [st.acts, "ativ."],
          ] as const
        ).map(([n, k]) => (
          <span key={k} className="flex flex-col gap-1">
            <b className="text-[28px] font-black normal-case leading-[0.85] tracking-[-0.05em] tabular-nums" style={{ color: b.ink }}>
              {n}
            </b>
            {k}
          </span>
        ))}
        {typeof st.temp === "number" && (
          <span className="ml-auto flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: tempInfo(st.temp).color }} />
            {st.temp}°
          </span>
        )}
      </div>
    </button>
  );
}

export const clientStatsOf = stats;
