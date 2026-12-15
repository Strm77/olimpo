/** Stefanini 2 · mapa de referência do fluxo comercial V1 (9 blocos, 3 fases). */
import { CircleHelp, FileText, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { FINALS, PHASES, SECTOR, blockOf, type Block, type Final, type Sector } from "./fluxo";

type Filter = Sector | "todos";


/* ======================= mapa do fluxo (os 9 blocos) ======================= */
export function FluxoMapa({ filter }: { filter: Filter }) {
  return (
    <div className="space-y-5">
      <div className="rounded-[26px] bg-ink p-5 text-white sm:p-6">
        <p className="text-xs uppercase tracking-[0.2em] text-acid">Fluxo comercial · V1</p>
        <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">Do cliente ao contrato em 9 blocos</h2>
        <p className="mt-2 max-w-3xl text-sm text-white/70">
          Cada bloco mostra as informações que precisam estar ali, os documentos e vínculos, e a pergunta que libera o próximo passo. Nem todo projeto vira oportunidade, e
          uma oportunidade também pode nascer direto do cliente.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {(Object.keys(FINALS) as Final[]).map((f) => (
            <span key={f} className={cn("rounded-full px-2.5 py-1", FINALS[f].cls)}>
              {FINALS[f].label}
            </span>
          ))}
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-white/70">Todo final pede motivo</span>
        </div>
        {filter !== "todos" && (
          <p className="mt-3 text-sm text-white/80">
            Destacando o que é específico de cliente <b className={filter === "publico" ? "text-sky-300" : "text-amber-300"}>{SECTOR[filter].label.toLowerCase()}</b>; o que é só do outro tipo aparece apagado.
          </p>
        )}
      </div>

      {PHASES.map((ph) => (
        <section key={ph.n} className="space-y-3">
          <div className="flex items-baseline gap-3 px-1">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500">Fase {ph.n}</span>
            <h3 className="text-lg font-semibold text-ink">{ph.title}</h3>
            <span className="hidden text-sm text-neutral-500 sm:inline">{ph.sub}</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            {ph.blocks.map((n) => (
              <BlocoCard key={n} b={blockOf(n)} filter={filter} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const OWNER_LABEL = { cliente: "no cliente", projeto: "no projeto", oportunidade: "na oportunidade" };

function BlocoCard({ b, filter }: { b: Block; filter: Filter }) {
  const tone = (only?: Sector) => (!only ? "" : filter === "todos" ? "" : only === filter ? cn("ring-2", SECTOR[only].ring) : "opacity-35 line-through");
  return (
    <article className="flex flex-col rounded-[26px] bg-white p-5">
      <header className="flex items-start gap-3">
        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-lg font-semibold", b.n === 5 ? "bg-acid text-ink" : "bg-ink text-white")}>{b.n}</span>
        <div className="min-w-0">
          <h4 className="font-semibold text-ink">
            {b.title}
            {b.n === 5 && <span className="ml-2 rounded-full bg-acid/30 px-2 py-0.5 text-[11px] font-medium">gateway</span>}
          </h4>
          <p className="text-[11px] uppercase tracking-wider text-neutral-400">fica {OWNER_LABEL[b.owner]}</p>
        </div>
      </header>
      <p className="mt-3 text-sm text-neutral-600">{b.what}</p>

      <h5 className="mt-4 text-xs font-semibold uppercase tracking-wider text-neutral-500">Informações e campos</h5>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {b.fields.map((f) => (
          <li key={f.key} className={cn("inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700 transition", tone(f.only))}>
            {f.only && <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR[f.only].dot)} title={SECTOR[f.only].label} />}
            {f.label}
            {f.required && <span className="text-rose-500" title="Obrigatório para avançar">*</span>}
          </li>
        ))}
      </ul>

      {b.links.length > 0 && (
        <>
          <h5 className="mt-4 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            <Link2 className="h-3.5 w-3.5" /> Vínculos
          </h5>
          <ul className="mt-1.5 space-y-1 text-sm text-neutral-600">
            {b.links.map((l) => (
              <li key={l}>• {l}</li>
            ))}
          </ul>
        </>
      )}
      {b.docs.length > 0 && (
        <>
          <h5 className="mt-4 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-neutral-500">
            <FileText className="h-3.5 w-3.5" /> Documentos
          </h5>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {b.docs.map((d) => (
              <li key={d.label} className={cn("inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-xs text-neutral-700", tone(d.only))}>
                {d.only && <span className={cn("h-1.5 w-1.5 rounded-full", SECTOR[d.only].dot)} />}
                {d.label}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto pt-4">
        <div className="flex gap-2 rounded-2xl bg-neutral-100 p-3 text-sm text-ink">
          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-neutral-500" />
          <p>
            <span className="text-neutral-500">Para avançar{b.n < 9 ? ` ao bloco ${b.n + 1}` : ""}: </span>
            <b className="font-medium">{b.question}</b>
          </p>
        </div>
      </div>
    </article>
  );
}

