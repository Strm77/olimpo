/** Produtividade da operação criativa (sem foco financeiro): volume, ritmo, prazo, revisões e responsáveis. */
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Bar, C, Kpi, h2, panel, sub } from "./ui";
import type { Art, SharkStore } from "./data";
import { byOwner, isLate, periodNumbers, series } from "./logic";
import { ArtListSheet, GroupBars, usePeriod } from "./Painel";

const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)}%`);

export function Produtividade({ store }: { store: SharkStore }) {
  const { arts } = store;
  const per = usePeriod("mes");
  const [list, setList] = useState<{ title: string; arts: Art[] } | null>(null);
  const num = useMemo(() => periodNumbers(arts, per.range), [arts, per.range]);
  const weekly = useMemo(() => series(arts, per.mode === "personalizado" ? per.range : per.chartRange, "semana"), [arts, per.mode, per.range, per.chartRange]);
  const monthly = useMemo(() => {
    const t = new Date();
    const from = new Date(t.getFullYear(), t.getMonth() - 5, 1);
    return series(arts, { from: `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, "0")}-01`, to: t.toISOString().slice(0, 10) }, "mes");
  }, [arts]);
  const owners = useMemo(() => byOwner(arts, per.range), [arts, per.range]);
  const maxOwner = Math.max(1, ...owners.map((o) => o.created + o.delivered));
  const late = arts.filter(isLate);
  const keys = [
    { k: "created", label: "Criadas", color: C.azul },
    { k: "approved", label: "Aprovadas", color: C.verde },
    { k: "delivered", label: "Entregues", color: C.texto },
    { k: "adjustments", label: "Ajustes", color: "#ffd84d" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className={h2}>Produtividade {per.label}</h2>
          <p className={sub}>Criada, aprovada e entregue contam separado. Clique num número para ver as artes.</p>
        </div>
        {per.control}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Artes produzidas" value={String(num.created)} tone="azul" info="Artes criadas no período: 1ª versão registrada ou saída da criação." onClick={() => setList({ title: "Produzidas", arts: num.lists.created })} />
        <Kpi label="Artes aprovadas" value={String(num.approved)} tone="verde" info="Artes aprovadas no período." onClick={() => setList({ title: "Aprovadas", arts: num.lists.approved })} />
        <Kpi label="Artes entregues" value={String(num.delivered)} info="Artes com entrega registrada no período." onClick={() => setList({ title: "Entregues", arts: num.lists.delivered })} />
        <Kpi label="Atrasadas agora" value={String(late.length)} tone={late.length ? "vermelho" : "cinza"} info="Artes em andamento com o prazo da etapa vencido." onClick={() => setList({ title: "Atrasadas", arts: late })} />
        <Kpi label="Briefing → entrega" value={num.avgDays == null ? "—" : `${num.avgDays.toFixed(1).replace(".", ",")} dias`} hint={num.avgBase ? `média de ${num.avgBase} entrega(s)` : "sem entregas no período"} info="Dias entre a data de entrada (briefing) e a entrega registrada, em média." />
        <Kpi label="Revisões por arte" value={num.revisions == null ? "—" : num.revisions.toFixed(1).replace(".", ",")} hint={num.revisionsBase ? `${num.revisionsBase} arte(s) com versões` : "nenhuma versão registrada"} info="Média de versões registradas por arte (só artes que têm versões)." />
        <Kpi label="Aprovadas na 1ª versão" value={pct(num.firstPassRate)} tone="verde" hint={num.firstPassBase ? `de ${num.firstPassBase}` : "sem base ainda"} info="Aprovadas sem ajustes e na primeira versão. Artes antigas, sem histórico, não entram." />
        <Kpi label="Entregues no prazo" value={pct(num.onTimeRate)} tone="verde" hint={num.onTimeBase ? `de ${num.onTimeBase} com prazo` : "nenhuma entrega com prazo"} info="Entregas registradas até a data combinada (ou o prazo de criação, quando não há data combinada)." />
      </div>

      <section className={panel}>
        <h3 className={h2}>Evolução semanal</h3>
        <div className="mt-3">
          <GroupBars data={weekly} keys={keys} />
        </div>
      </section>
      <section className={panel}>
        <h3 className={h2}>Evolução mensal · últimos 6 meses</h3>
        <div className="mt-3">
          <GroupBars data={monthly} keys={keys} />
        </div>
      </section>

      <section className={panel} aria-label="Volume por responsável">
        <h3 className={h2}>Volume por responsável</h3>
        <p className={sub}>Criadas e entregues {per.label}; "em aberto" é a carga atual.</p>
        {owners.length === 0 ? (
          <p className="mt-3 text-sm text-[#8a8a85]">Sem produção no período.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {owners.map((o) => (
              <li key={o.owner}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className={cn("font-semibold", o.owner === "Sem responsável" && "text-[#8a8a85]")}>{o.owner}</span>
                  <span className="text-xs text-[#8a8a85] tabular-nums">
                    {o.created} criadas · {o.delivered} entregues · {o.open} em aberto
                  </span>
                </div>
                <div className="mt-1 grid gap-1">
                  <Bar pct={(o.created / maxOwner) * 100} color={C.azul} />
                  <Bar pct={(o.delivered / maxOwner) * 100} color={C.texto} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-[#5c5c58]">Artes antigas (de antes do histórico) contam como criadas, aprovadas e entregues na data de entrega que já estava gravada; não entram nas taxas de 1ª versão e revisões.</p>
      {list && <ArtListSheet store={store} title={list.title} arts={list.arts} onClose={() => setList(null)} />}
    </div>
  );
}
