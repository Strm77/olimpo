/**
 * Cofrinho — controle financeiro pessoal (protótipo).
 *
 * Submenus: Painel (saldo, contas, dívidas, metas), Faturas (leitura de PDF) e Assinaturas.
 * Os dados ficam em memória (some ao recarregar). Arquivos em src/components/cofrinho/:
 *  - data.ts: tipos, bancos, categorias, assinaturas conhecidas e dados de exemplo
 *  - parser.ts: leitor de faturas em PDF
 *  - store.ts: estado compartilhado (contas, faturas espelhadas, assinaturas automáticas)
 */
import { FileText, LayoutDashboard, Repeat, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { brl, monthKey } from "@/features/cofrinho/data";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { MonthRoller } from "@/features/cofrinho/ui";
import { Painel } from "@/features/cofrinho/Painel";
import { Faturas } from "@/features/cofrinho/Faturas";
import { Assinaturas } from "@/features/cofrinho/Assinaturas";

export { useCofrinhoStore } from "@/features/cofrinho/store";

type Tab = "painel" | "faturas" | "assinaturas";
const TABS: { id: Tab; label: string; icon: JSX.Element }[] = [
  { id: "painel", label: "Painel", icon: <LayoutDashboard /> },
  { id: "faturas", label: "Faturas", icon: <FileText /> },
  { id: "assinaturas", label: "Assinaturas", icon: <Repeat /> },
];

export function Cofrinho({ store }: { store: CofrinhoStore }) {
  const { tab, setTab, month, setMonth, bills, invoices, hasData, clearAll } = store;

  const info = (m: string) => {
    if (tab === "faturas") {
      const t = invoices.filter((i) => monthKey(i.due) === m).reduce((a, i) => a + i.total, 0);
      return t ? `${brl.format(t)} em faturas` : "sem faturas";
    }
    const open = bills.filter((b) => monthKey(b.due) === m && !b.paidAt).reduce((a, b) => a + b.amount, 0);
    return open ? `${brl.format(open)} a pagar` : "tudo pago";
  };

  return (
    <div className="space-y-5">
      {/* ---------- submenu ---------- */}
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Submenu do Cofrinho" className="inline-flex max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4",
                tab === t.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink"
              )}
            >
              <span className={tab === t.id ? "text-acid" : ""}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        <p className="hidden text-xs text-neutral-500 md:block">{hasData ? "Gravado neste navegador." : "Sem dados ainda."}</p>
        {hasData && (
          <Button
            variant="light"
            size="sm"
            className="ml-auto h-9 px-4"
            onClick={() => window.confirm("Apagar TODOS os dados do Cofrinho (contas, receitas, faturas, assinaturas e metas)? Não dá para desfazer.") && clearAll()}
          >
            <RotateCcw /> Apagar tudo
          </Button>
        )}
      </div>

      {/* ---------- roleta de meses ---------- */}
      <MonthRoller value={month} onChange={setMonth} info={info} />

      {tab === "painel" && <Painel store={store} />}
      {tab === "faturas" && <Faturas store={store} />}
      {tab === "assinaturas" && <Assinaturas store={store} />}
    </div>
  );
}
