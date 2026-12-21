/** Entregas: tudo o que já foi entregue, por cliente e projeto. Aprovada sem entrega aparece à parte. */
import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Btn, Chips, Empty, Thumb, h2, inp, panel, sel, sub } from "./ui";
import { fullDate, shortDate, type SharkStore } from "./data";
import { artLabel, isDelivered, vLabel, daysInStage } from "./logic";
import { DeliverSheet } from "./Mover";

export function Entregas({ store }: { store: SharkStore }) {
  const { arts, clients, projects } = store;
  const [client, setClient] = useState(0);
  const [project, setProject] = useState(0);
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [group, setGroup] = useState<"cliente" | "projeto" | "data">("cliente");
  const [deliver, setDeliver] = useState<number | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const ready = arts.filter((a) => a.status === "aprovado" && (!client || a.clientId === client));
  const ql = q.trim().toLowerCase();
  const list = arts
    .filter(isDelivered)
    .filter((a) => (!client || a.clientId === client) && (!project || a.projectId === project) && (!from || (a.doneAt ?? "") >= from) && (!to || (a.doneAt ?? "") <= to))
    .filter((a) => !ql || `${artLabel(a)} ${clients.find((c) => c.id === a.clientId)?.name ?? ""} ${a.delivery?.formats ?? ""} ${a.delivery?.notes ?? ""}`.toLowerCase().includes(ql))
    .sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "") || b.no - a.no);
  const keyOf = (a: (typeof list)[number]) => (group === "cliente" ? clients.find((c) => c.id === a.clientId)?.name ?? "Cliente" : group === "projeto" ? projects.find((p) => p.id === a.projectId)?.name ?? "Sem projeto" : (a.doneAt ?? "").slice(0, 7));
  const groups = new Map<string, typeof list>();
  for (const a of list) groups.set(keyOf(a), [...(groups.get(keyOf(a)) ?? []), a]);
  const art = deliver != null ? arts.find((a) => a.id === deliver) : undefined;

  return (
    <div className="space-y-5">
      {ready.length > 0 && (
        <section className={panel} aria-label="Aprovadas aguardando entrega">
          <h2 className={h2}>Aprovadas, aguardando entrega · {ready.length}</h2>
          <p className={sub}>Aprovar não é entregar: registre a entrega quando enviar os arquivos finais.</p>
          <ul className="mt-3 space-y-2">
            {ready.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#1f4a33] bg-[#0d1f15] p-2.5">
                <Thumb art={a} color={clients.find((c) => c.id === a.clientId)?.color} className="h-10 w-10 shrink-0" />
                <button onClick={() => store.setOpenArt(a.id)} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-sm font-semibold">{artLabel(a)}</span>
                  <span className="text-xs text-[#8a8a85]">
                    {clients.find((c) => c.id === a.clientId)?.name} · aprovada {a.approvedAt ? shortDate(a.approvedAt) : ""} · há {daysInStage(a, today)} dia(s)
                  </span>
                </button>
                <Btn kind="ok" onClick={() => setDeliver(a.id)}>
                  Registrar entrega
                </Btn>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={panel} aria-label="Histórico de entregas">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={h2}>Histórico de entregas · {list.length}</h2>
            <p className={sub}>Só artes com entrega registrada. As anteriores a esta versão aparecem como "registro antigo".</p>
          </div>
          <Chips
            label="Agrupar por"
            value={group}
            onChange={setGroup}
            options={[
              { value: "cliente", label: "Cliente" },
              { value: "projeto", label: "Projeto" },
              { value: "data", label: "Mês" },
            ]}
          />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5c5c58]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar entrega" aria-label="Buscar entrega" className={cn(inp, "pl-9")} />
          </div>
          <select aria-label="Cliente" value={client} onChange={(e) => (setClient(Number(e.target.value)), setProject(0))} className={sel}>
            <option value={0}>Todos os clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select aria-label="Projeto" value={project} onChange={(e) => setProject(Number(e.target.value))} className={sel}>
            <option value={0}>Todos os projetos</option>
            {projects
              .filter((p) => !client || p.clientId === client)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Entregues desde" className={inp} />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Entregues até" className={inp} />
          </div>
        </div>
        {list.length === 0 ? (
          <div className="mt-4">
            <Empty>Nenhuma entrega com esse filtro.</Empty>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {[...groups.entries()].map(([k, items]) => (
              <div key={k}>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[#8a8a85]">
                  {group === "data" ? new Date(`${k}-01T12:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : k} · {items.length}
                </p>
                <ul className="grid gap-2 md:grid-cols-2">
                  {items.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-[#262626] bg-[#0f0f0f] p-2.5">
                      <Thumb art={a} color={clients.find((c) => c.id === a.clientId)?.color} className="h-11 w-11 shrink-0" />
                      <button onClick={() => store.setOpenArt(a.id)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-sm font-semibold">{artLabel(a)}</span>
                        <span className="block truncate text-xs text-[#8a8a85]">
                          {a.doneAt ? fullDate(a.doneAt) : "—"}
                          {a.delivery ? [a.delivery.versionN ? vLabel(a.delivery.versionN) : "", a.delivery.formats, a.delivery.by].filter(Boolean).map((x) => ` · ${x}`).join("") : ""}
                        </span>
                      </button>
                      {!a.delivery && <Badge tone="cinza">antigo</Badge>}
                      {a.delivery?.link && (
                        <a href={a.delivery.link} target="_blank" rel="noopener noreferrer" aria-label={`Abrir link da entrega de ${artLabel(a)}`} className="grid h-8 w-8 place-items-center rounded-full border border-[#2c2c2c] hover:bg-[#1c1c1c]">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
      {art && <DeliverSheet store={store} art={art} onClose={() => setDeliver(null)} />}
    </div>
  );
}
