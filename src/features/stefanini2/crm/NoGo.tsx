/**
 * Central NO GO: tudo o que não avançou, separado por ano.
 * O mesmo registro aparece no ano da decisão ou no ano de entrada, conforme o
 * agrupamento escolhido — sem cópia.
 */
import { useMemo, useState } from "react";
import { Ban, ChevronRight, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { clientName, dealName, fmtDay, norm, yearsOf, type Deal } from "./model";
import { Chip, Empty, SearchBox, Select, Tabs, YearBlock, useCrm } from "./ui";

type Row = {
  d: Deal;
  kind: "projeto" | "oportunidade";
  data: string;
  ano: number;
  responsavel: string;
  justificativa: string;
};

export function NoGoTab() {
  const { store, sector } = useCrm();
  const [by, setBy] = useState<"decisao" | "entrada">("decisao");
  const [q, setQ] = useState("");
  const [f, setF] = useState({ cliente: "", responsavel: "", tema: "", kind: "" });

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const d of store.deals) {
      if (sector !== "todos" && d.tipo !== sector) continue;
      if (d.status === "nogo") {
        const dec = [...d.decisoes].reverse().find((x) => x.resultado === "nogo");
        out.push({ d, kind: "projeto", data: dec?.data ?? d.dataDecisao ?? d.dataEntrada, ano: dec?.ano ?? d.anoDecisao ?? d.anoEntrada, responsavel: dec?.responsavel ?? d.responsavel, justificativa: dec?.justificativa ?? "" });
      } else if (d.opp?.encerramento?.resultado === "nogo") {
        const e = d.opp.encerramento;
        out.push({ d, kind: "oportunidade", data: e.data, ano: e.ano, responsavel: d.opp.responsavel, justificativa: e.motivo });
      }
    }
    const nq = norm(q);
    return out
      .filter(
        (r) =>
          (!f.cliente || r.d.clientId === f.cliente) &&
          (!f.responsavel || r.responsavel === f.responsavel) &&
          (!f.tema || r.d.tema === f.tema) &&
          (!f.kind || r.kind === f.kind) &&
          (!nq || norm([dealName(r.d), r.d.nome, r.d.orgao, r.d.edital, r.d.tema, r.justificativa, clientName(store.clients.find((c) => c.id === r.d.clientId))].join(" ")).includes(nq))
      )
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [store.deals, store.clients, sector, q, f]);

  const yearOfRow = (r: Row) => (by === "decisao" ? r.ano : r.d.anoEntrada);
  const years = yearsOf(rows.map(yearOfRow));
  const resp = [...new Set(rows.map((r) => r.responsavel).filter(Boolean))].sort();
  const temas = [...new Set(store.deals.filter((d) => d.status === "nogo" || d.opp?.encerramento?.resultado === "nogo").map((d) => d.tema).filter(Boolean))].sort();
  const clients = store.clients.filter((c) => store.deals.some((d) => d.clientId === c.id && (d.status === "nogo" || d.opp?.encerramento?.resultado === "nogo")));

  return (
    <div className="space-y-4">
      <header className="rounded-[26px] bg-rose-700 p-5 text-white sm:p-6">
        <p className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-white/70">
          <Ban className="h-4 w-4" /> Central NO GO
        </p>
        <h2 className="mt-1 text-2xl font-semibold">Negócios que não avançaram</h2>
        <p className="mt-1 max-w-2xl text-sm text-white/80">Projetos reprovados na análise e oportunidades encerradas como NO GO. Nada é apagado: cada registro guarda documentos, atividades e histórico.</p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/15 px-3 py-1">{rows.filter((r) => r.kind === "projeto").length} projetos reprovados</span>
          <span className="rounded-full bg-white/15 px-3 py-1">{rows.filter((r) => r.kind === "oportunidade").length} oportunidades encerradas como NO GO</span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Tabs
          small
          label="Agrupar por"
          value={by}
          onChange={setBy}
          tabs={[
            { id: "decisao", label: "Ano da decisão" },
            { id: "entrada", label: "Ano de entrada" },
          ]}
        />
        <div className="min-w-[200px] flex-1">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nome, órgão, edital, tema, justificativa…" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Select label="Cliente" value={f.cliente} onChange={(v) => setF({ ...f, cliente: v })}>
          <option value="">Todos os clientes</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {clientName(c)}
            </option>
          ))}
        </Select>
        <Select label="Origem" value={f.kind} onChange={(v) => setF({ ...f, kind: v })}>
          <option value="">Projetos e oportunidades</option>
          <option value="projeto">Só projetos reprovados</option>
          <option value="oportunidade">Só oportunidades NO GO</option>
        </Select>
        <Select label="Responsável" value={f.responsavel} onChange={(v) => setF({ ...f, responsavel: v })}>
          <option value="">Todos os responsáveis</option>
          {resp.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
        <Select label="Tema" value={f.tema} onChange={(v) => setF({ ...f, tema: v })}>
          <option value="">Todos os temas</option>
          {temas.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </div>

      {!rows.length && !q && !Object.values(f).some(Boolean) ? (
        <Empty icon={<Ban />} title="Nenhum NO GO registrado" text="Quando um projeto for reprovado na análise, ou uma oportunidade for encerrada como NO GO, ele aparece aqui no ano correspondente." />
      ) : (
        <div className="space-y-3">
          {years.map((y) => {
            const list = rows.filter((r) => yearOfRow(r) === y);
            const proj = list.filter((r) => r.kind === "projeto");
            const opp = list.filter((r) => r.kind === "oportunidade");
            return (
              <YearBlock key={y} year={y} count={list.length} danger>
                {!list.length ? (
                  <p className="px-2 py-3 text-sm text-neutral-500">Nenhum NO GO em {y}{by === "decisao" ? " (pela data da decisão)" : " (pelo ano de entrada)"}.</p>
                ) : (
                  <div className="space-y-4">
                    <Grupo title="Projetos reprovados" rows={proj} by={by} />
                    <Grupo title="Oportunidades encerradas como NO GO" rows={opp} by={by} />
                  </div>
                )}
              </YearBlock>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Grupo({ title, rows, by }: { title: string; rows: Row[]; by: "decisao" | "entrada" }) {
  const { store, go } = useCrm();
  if (!rows.length) return null;
  return (
    <div>
      <h4 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-rose-700">
        {title} · {rows.length}
      </h4>
      <ul className="space-y-2">
        {rows.map((r) => {
          const c = store.clients.find((x) => x.id === r.d.clientId);
          const docs = store.docs.filter((x) => x.dealIds.includes(r.d.id)).length;
          const sub = r.kind === "projeto" ? "analise" : "historico";
          return (
            <li key={r.d.id}>
              <button onClick={() => go({ k: "negocio", id: r.d.id, sub })} className="w-full rounded-2xl border-l-4 border-rose-600 bg-white p-3 text-left transition hover:shadow-md sm:p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip cls="bg-rose-600 text-white">NO GO</Chip>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{dealName(r.d)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {[clientName(c), r.d.orgao && r.d.orgao !== clientName(c) ? r.d.orgao : "", r.d.edital && `Edital ${r.d.edital}`, r.d.tema].filter(Boolean).join(" · ")}
                </p>
                <p className={cn("mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-900", !r.justificativa && "italic text-rose-400")}>{r.justificativa || "Sem justificativa registrada"}</p>
                <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-500">
                  <span>Decisão em {fmtDay(r.data)} (ano {r.ano})</span>
                  <span>Entrada {fmtDay(r.d.dataEntrada)} (ano {r.d.anoEntrada})</span>
                  {r.responsavel && <span>Responsável: {r.responsavel}</span>}
                  <span>Origem: {r.kind === "projeto" ? "projeto em análise" : "oportunidade"}</span>
                  {docs > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3 w-3" /> {docs} documento{docs === 1 ? "" : "s"}
                    </span>
                  )}
                  {by === "entrada" && r.ano !== r.d.anoEntrada && <span className="font-medium text-rose-700">decidido em outro ano</span>}
                </p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
