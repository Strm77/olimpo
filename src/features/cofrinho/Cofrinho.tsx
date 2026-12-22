/**
 * Cofrinho — gestão financeira pessoal.
 *
 * Abas: Painel · Movimentações · Contas · Cartões e faturas · Dívidas · Metas · Assinaturas.
 * Arquivos:
 *  - data.ts ....... tipos, catálogos e datas (formatos antigos continuam válidos)
 *  - engine.ts ..... cálculos puros: livro-caixa único, saldo, previsão, calendário, insights e alertas
 *  - store.ts ...... estado gravado (contas da nuvem do usuário ou do navegador na conta de teste)
 *  - kit.tsx ....... peças visuais escuras
 */
import { useRef, useState } from "react";
import { useSubRoute } from "@/lib/route";
import { CreditCard, Download, FileUp, HandCoins, LayoutDashboard, ListChecks, ArrowLeftRight, Repeat, RotateCcw, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { isCloud } from "@/lib/storage";
import { monthKey } from "@/features/cofrinho/data";
import { fmt } from "@/features/cofrinho/engine";
import type { CofrinhoStore, CofrinhoTab } from "@/features/cofrinho/store";
import { MonthRoller } from "@/features/cofrinho/ui";
import { Painel } from "@/features/cofrinho/Painel";
import { Movimentacoes } from "@/features/cofrinho/Movimentacoes";
import { Contas } from "@/features/cofrinho/Contas";
import { Cartoes } from "@/features/cofrinho/Cartoes";
import { Faturas } from "@/features/cofrinho/Faturas";
import { Dividas } from "@/features/cofrinho/Dividas";
import { Metas } from "@/features/cofrinho/Metas";
import { Assinaturas } from "@/features/cofrinho/Assinaturas";
import { Btn, useToast } from "@/features/cofrinho/kit";

export { useCofrinhoStore } from "@/features/cofrinho/store";

const TABS: { id: CofrinhoTab; label: string; icon: JSX.Element }[] = [
  { id: "painel", label: "Painel", icon: <LayoutDashboard /> },
  { id: "movimentacoes", label: "Movimentações", icon: <ArrowLeftRight /> },
  { id: "contas", label: "Contas", icon: <ListChecks /> },
  { id: "faturas", label: "Cartões e faturas", icon: <CreditCard /> },
  { id: "dividas", label: "Dívidas", icon: <HandCoins /> },
  { id: "metas", label: "Metas", icon: <Target /> },
  { id: "assinaturas", label: "Assinaturas", icon: <Repeat /> },
];
const WITH_MONTH: CofrinhoTab[] = ["painel", "movimentacoes", "contas"];

export function Cofrinho({ store }: { store: CofrinhoStore }) {
  const { tab, setTab, month, setMonth, bills, hasData, clearAll, counts, exportData, importData } = store;
  /* URL: #/cofrinho/<aba>[/<mês AAAA-MM>] */
  useSubRoute("cofrinho", [tab, WITH_MONTH.includes(tab) ? month : null], (parts) => {
    const t = parts[0] as CofrinhoTab;
    if (TABS.some((x) => x.id === t)) setTab(t);
    if (parts[1] && /^\d{4}-\d{2}$/.test(parts[1])) setMonth(parts[1]);
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast, node: toastNode } = useToast();
  const [busy, setBusy] = useState(false);

  const info = (m: string) => {
    const open = bills.filter((b) => !b.canceledAt && monthKey(b.due) === m && !b.paidAt).reduce((a, b) => a + b.amount, 0);
    return open ? `${fmt(open)} a pagar` : "tudo pago";
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cofrinho-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast("Backup baixado.");
  };
  const restore = async (file: File) => {
    setBusy(true);
    try {
      const data = JSON.parse(await file.text());
      if (hasData && !window.confirm("Restaurar este backup SUBSTITUI todos os dados atuais do Cofrinho pelos do arquivo. Continuar?")) return;
      const err = importData(data);
      toast(err ?? "Backup restaurado.");
    } catch {
      toast("Não consegui ler este arquivo.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const wipe = () => {
    const resumo = [
      counts.contas && `${counts.contas} conta(s)`,
      counts.recorrencias && `${counts.recorrencias} recorrência(s)`,
      counts.receitas && `${counts.receitas} receita(s)`,
      counts.despesas && `${counts.despesas} despesa(s)`,
      counts.dividas && `${counts.dividas} dívida(s)`,
      counts.cartoes && `${counts.cartoes} cartão(ões)`,
      counts.faturas && `${counts.faturas} fatura(s) em PDF`,
      counts.metas && `${counts.metas} meta(s)`,
      counts.assinaturas && `${counts.assinaturas} assinatura(s)`,
    ]
      .filter(Boolean)
      .join(", ");
    if (
      window.confirm(
        `APAGAR TUDO do Cofrinho?\n\nSerão apagados: ${resumo || "todos os registros"}, além de depósitos, compras, pagamentos e configurações.\n${isCloud() ? "Isso vale para todos os seus aparelhos." : "Isso vale para este navegador."}\nOs pagamentos do Shark continuam (são do Shark).\n\nNão dá para desfazer. Se quiser guardar uma cópia, cancele e use "Baixar backup" antes.`
      )
    ) {
      clearAll();
      toast("Dados do Cofrinho apagados.");
    }
  };

  return (
    <div className="space-y-4">
      {/* ---------- submenu ---------- */}
      <div role="tablist" aria-label="Submenu do Cofrinho" className="flex max-w-full gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-[0.06em] transition-colors [&_svg]:h-4 [&_svg]:w-4",
              tab === t.id ? "bg-[#ffffff] text-[#000000]" : "border border-[#2c2c2c] text-[#bdbdb8] hover:bg-[#1c1c1c]"
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs text-[#8a8a85]">
          {hasData ? (isCloud() ? "Gravado na sua conta (sincroniza entre aparelhos)." : "Conta de teste: gravado só neste navegador.") : "Sem dados ainda."}
        </p>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {hasData && (
            <Btn onClick={download}>
              <Download /> Baixar backup
            </Btn>
          )}
          <Btn onClick={() => fileRef.current?.click()} disabled={busy}>
            <FileUp /> Restaurar backup
          </Btn>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Arquivo de backup" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          {hasData && (
            <Btn kind="danger" onClick={wipe}>
              <RotateCcw /> Apagar tudo
            </Btn>
          )}
        </div>
      </div>

      {WITH_MONTH.includes(tab) && <MonthRoller value={month} onChange={setMonth} info={info} />}

      {tab === "painel" && <Painel store={store} />}
      {tab === "movimentacoes" && <Movimentacoes store={store} />}
      {tab === "contas" && <Contas store={store} />}
      {tab === "faturas" && (
        <div className="space-y-4">
          <Cartoes store={store} />
          <Faturas store={store} />
        </div>
      )}
      {tab === "dividas" && <Dividas store={store} />}
      {tab === "metas" && <Metas store={store} />}
      {tab === "assinaturas" && <Assinaturas store={store} />}
      {toastNode}
    </div>
  );
}
