/** Calendário de produção: prazos de criação e aprovação, entregas, ajustes, datas de projeto e tarefas. Dia / semana / mês. */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { Btn, Chips, h2, panel, sel, usePeople } from "./ui";
import { STAGES, toIso, todayIso, type SharkStore } from "./data";
import { CAL_KIND, calendarItems, plusDays, weekStart, type CalItem } from "./logic";

type View = "dia" | "semana" | "mes";
const WD = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

export function Calendario({ store, tasks }: { store: SharkStore; tasks: Task[] }) {
  const people = usePeople(store);
  const [view, setView] = useState<View>("mes");
  const [cursor, setCursor] = useState(todayIso());
  const [f, setF] = useState({ client: 0, project: 0, owner: "", status: "" });
  const [day, setDay] = useState<string | null>(null);
  const today = todayIso();
  const all = useMemo(() => calendarItems(store.arts, store.projects, tasks, (id) => store.clients.find((c) => c.id === id)?.name ?? ""), [store.arts, store.projects, store.clients, tasks]);
  const items = all.filter((i) => (!f.client || i.clientId === f.client) && (!f.project || i.projectId === f.project || (i.artId && store.arts.find((a) => a.id === i.artId)?.projectId === f.project)) && (!f.owner || i.owner === f.owner) && (!f.status || i.status === f.status));
  const byDay = (d: string) => items.filter((i) => i.date === d);

  const [y, m] = cursor.split("-").map(Number);
  const move = (n: number) => {
    if (view === "dia") setCursor(plusDays(cursor, n));
    else if (view === "semana") setCursor(plusDays(cursor, 7 * n));
    else setCursor(toIso(new Date(y, m - 1 + n, 1)));
  };
  const title =
    view === "mes"
      ? new Date(y, m - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
      : view === "semana"
        ? `Semana de ${new Date(weekStart(cursor) + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}`
        : new Date(cursor + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

  const open = (i: CalItem) => {
    if (i.artId) store.setOpenArt(i.artId);
    else if (i.projectId) {
      store.setTab("projetos");
      store.setOpenProject(i.projectId);
    } else if (i.taskId) store.setTab("tarefas");
  };
  const Item = ({ i, compact }: { i: CalItem; compact?: boolean }) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        open(i);
      }}
      title={`${CAL_KIND[i.kind].label}: ${i.title}`}
      className={cn("flex w-full min-w-0 items-center gap-1.5 rounded-lg text-left", compact ? "px-1 py-0.5 text-[10px]" : "border border-[#262626] bg-[#0f0f0f] p-2 text-sm hover:bg-[#151515]", i.late && "bg-[#2a1411] text-[#ff8b7d]", i.done && "opacity-50")}
    >
      <i className="h-2 w-2 shrink-0 rounded-full" style={{ background: i.late ? "#ff6b5a" : CAL_KIND[i.kind].color }} />
      <span className="min-w-0 flex-1 truncate">
        {compact ? i.title : (
          <>
            <span className="block truncate font-semibold">{i.title}</span>
            <span className="block truncate text-xs text-[#8a8a85]">
              {CAL_KIND[i.kind].label}
              {i.sub ? ` · ${i.sub}` : ""}
              {i.late ? " · atrasado" : ""}
            </span>
          </>
        )}
      </span>
    </button>
  );

  let grid: string[] = [];
  if (view === "mes") {
    const first = weekStart(`${cursor.slice(0, 7)}-01`);
    const last = toIso(new Date(y, m, 0));
    for (let d = first; d <= last || grid.length % 7; d = plusDays(d, 1)) grid.push(d);
  } else if (view === "semana") {
    const s = weekStart(cursor);
    grid = Array.from({ length: 7 }, (_, i) => plusDays(s, i));
  }
  const soon = items.filter((i) => !i.done && i.date >= today && i.date <= plusDays(today, 3)).length;
  const late = items.filter((i) => i.late).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Chips<View>
          label="Visualização"
          value={view}
          onChange={setView}
          options={[
            { value: "dia", label: "Dia" },
            { value: "semana", label: "Semana" },
            { value: "mes", label: "Mês" },
          ]}
        />
        <div className="flex items-center gap-1">
          <Btn onClick={() => move(-1)} aria-label="Anterior" className="w-9 px-0">
            <ChevronLeft />
          </Btn>
          <Btn onClick={() => setCursor(today)}>Hoje</Btn>
          <Btn onClick={() => move(1)} aria-label="Próximo" className="w-9 px-0">
            <ChevronRight />
          </Btn>
        </div>
        <h2 className={cn(h2, "capitalize")}>{title}</h2>
        <span className="ml-auto text-xs text-[#8a8a85]">
          {late > 0 && <b className="text-[#ff6b5a]">{late} atrasado(s)</b>}
          {late > 0 && soon > 0 && " · "}
          {soon > 0 && <b className="text-[#ffd84d]">{soon} nos próximos 3 dias</b>}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4">
        <select aria-label="Filtrar calendário por cliente" value={f.client} onChange={(e) => setF({ ...f, client: Number(e.target.value), project: 0 })} className={sel}>
          <option value={0}>Todos os clientes</option>
          {store.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Filtrar calendário por projeto" value={f.project} onChange={(e) => setF({ ...f, project: Number(e.target.value) })} className={sel}>
          <option value={0}>Todos os projetos</option>
          {store.projects
            .filter((p) => !f.client || p.clientId === f.client)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <select aria-label="Filtrar calendário por responsável" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })} className={sel}>
          <option value="">Todos os responsáveis</option>
          {people.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select aria-label="Filtrar calendário por etapa" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={sel}>
          <option value="">Todas as etapas</option>
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] text-[#8a8a85]">
        {Object.values(CAL_KIND).map((k) => (
          <span key={k.label} className="inline-flex items-center gap-1">
            <i className="h-2 w-2 rounded-full" style={{ background: k.color }} /> {k.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <i className="h-2 w-2 rounded-full bg-[#ff6b5a]" /> Atrasado
        </span>
      </div>

      {view === "dia" ? (
        <div className={panel}>
          {byDay(cursor).length === 0 ? <p className="text-sm text-[#8a8a85]">Nada neste dia.</p> : <div className="space-y-2">{byDay(cursor).map((i) => <Item key={i.id} i={i} />)}</div>}
        </div>
      ) : (
        <div className={cn(panel, "!p-2 sm:!p-3")}>
          <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[10px] font-bold uppercase tracking-[0.08em] text-[#5c5c58]">
            {WD.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((d) => {
              const list = byDay(d);
              const out = view === "mes" && d.slice(0, 7) !== cursor.slice(0, 7);
              const hasLate = list.some((i) => i.late);
              return (
                <div
                  key={d}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDay(d)}
                  onKeyDown={(e) => e.key === "Enter" && setDay(d)}
                  aria-label={`${new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long" })}: ${list.length} item(ns)`}
                  className={cn("min-w-0 cursor-pointer rounded-xl border p-1 text-left", view === "semana" ? "min-h-[160px]" : "min-h-[64px] sm:min-h-[92px]", d === today ? "border-[#ff4d17]" : "border-[#1f1f1f]", out && "opacity-40", hasLate && "bg-[#1a0d0b]", day === d && "ring-1 ring-[#ffffff]")}
                >
                  <span className={cn("block text-[11px] font-bold tabular-nums", d === today ? "text-[#ff4d17]" : "text-[#8a8a85]")}>{Number(d.slice(8))}</span>
                  <div className="mt-0.5 space-y-0.5">
                    <div className="hidden space-y-0.5 sm:block">
                      {list.slice(0, view === "semana" ? 6 : 3).map((i) => (
                        <Item key={i.id} i={i} compact />
                      ))}
                    </div>
                    {list.length > 0 && (
                      <span className={cn("flex flex-wrap gap-0.5 sm:hidden")}>
                        {list.slice(0, 4).map((i) => (
                          <i key={i.id} className="h-1.5 w-1.5 rounded-full" style={{ background: i.late ? "#ff6b5a" : CAL_KIND[i.kind].color }} />
                        ))}
                      </span>
                    )}
                    {list.length > (view === "semana" ? 6 : 3) && <span className="hidden text-[10px] text-[#8a8a85] sm:block">+{list.length - (view === "semana" ? 6 : 3)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {day && view !== "dia" && (
        <div className={panel}>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold capitalize">{new Date(day + "T12:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</h3>
            <Btn onClick={() => setDay(null)}>Fechar</Btn>
          </div>
          <div className="mt-2 space-y-2">{byDay(day).length ? byDay(day).map((i) => <Item key={i.id} i={i} />) : <p className="text-sm text-[#8a8a85]">Nada neste dia.</p>}</div>
        </div>
      )}
    </div>
  );
}
