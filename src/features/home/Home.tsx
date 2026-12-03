/** Home: a Lola (robô 3D) com mensagens sobre os menus + o painel geral. */
import { useMemo, type Dispatch, type SetStateAction } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MenuId } from "@/app/menus";
import type { UserAccount } from "@/features/auth/AuthCard";
import { RobotStage, isChristmasSeason, type RobotMessage } from "@/features/lola/RobotStage";
import type { CofrinhoStore } from "@/features/cofrinho/store";
import { brl } from "@/features/cofrinho/data";
import { daysUntil as sharkDays, type SharkStore } from "@/features/shark/Shark";
import { brlShort, type StefaniniStore } from "@/features/stefanini/data";
import { TASK_GROUPS, type Task } from "@/features/tarefas/TaskBlocks";
import { HomePainel, buildAgenda, cofrinhoMonth } from "./HomePainel";

/* ======================= 1. Home ======================= */
function useRobotMessages(user: UserAccount, tasks: Task[], shark: SharkStore, stef: StefaniniStore, cof: CofrinhoStore): RobotMessage[] {
  return useMemo(() => {
    const now = new Date();
    const hour = now.getHours();
    const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
    const first = user.name.split(" ")[0];

    const pending = tasks.filter((t) => !t.done);
    const taskMsg =
      pending.length === 0
        ? "Todas as suas tarefas estão concluídas. Missão cumprida!"
        : `Você tem ${pending.length} ${pending.length === 1 ? "tarefa pendente" : "tarefas pendentes"}. A próxima (${TASK_GROUPS[pending[0].group].label}) é: “${pending[0].text}”.`;

    /* Cofrinho */
    const fin = cofrinhoMonth(cof);
    const cofMsg = fin.late.length
      ? `Atenção: ${fin.late.length} conta(s) atrasada(s) no Cofrinho, somando ${brl.format(fin.late.reduce((t, b) => t + b.amount, 0))}.`
      : fin.soon.length
        ? `No Cofrinho, ${fin.soon.length} conta(s) vence(m) nos próximos 3 dias: ${fin.soon.map((b) => b.name).slice(0, 2).join(", ")}.`
        : `No Cofrinho está tudo em dia. Saldo do mês: ${brl.format(fin.balance)}.`;
    const agenda = buildAgenda(cof, shark, stef, 7);
    const agendaMsg = agenda.length ? `Nos próximos 7 dias você tem ${agenda.length} item(ns) na agenda. O primeiro: ${agenda[0].title}.` : "Sua agenda dos próximos 7 dias está livre.";
    const today = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

    /* Shark: a Lola dá uma cambalhota e fica roxa */
    const sharkOpen = shark.arts.filter((a) => a.status !== "entregue");
    const inReview = sharkOpen.filter((a) => a.status === "revisao");
    const sharkMonth = shark.arts.filter((a) => a.status === "entregue" && a.doneAt?.slice(0, 7) === now.toISOString().slice(0, 7)).length;
    const nextDelivery = sharkOpen.filter((a) => a.deadline).sort((a, b) => (a.deadline! < b.deadline! ? -1 : 1))[0];
    const sharkClient = (id: number) => shark.clients.find((c) => c.id === id)?.name ?? "";
    const sharkMsg = sharkOpen.length
      ? `No Shark você tem ${sharkOpen.length} ${sharkOpen.length === 1 ? "arte em andamento" : "artes em andamento"}${inReview.length ? `, ${inReview.length} em revisão` : ""}.${
          nextDelivery
            ? ` A próxima é a Arte ${nextDelivery.no} de ${sharkClient(nextDelivery.clientId)}, ${
                sharkDays(nextDelivery.deadline!) < 0 ? "que está atrasada!" : sharkDays(nextDelivery.deadline!) === 0 ? "para hoje!" : `em ${sharkDays(nextDelivery.deadline!)} dia(s).`
              }`
            : ""
        }`
      : sharkMonth
        ? `No Shark você já entregou ${sharkMonth} arte(s) este mês. Quadro limpo!`
        : "No Shark o quadro está vazio. Bora criar a próxima arte?";

    /* Stefanini: a Lola fica azul */
    const goal = stef.plan.goal;
    const stefMsg = goal
      ? `Na Stefanini você já vendeu ${brlShort(stef.sold)}, ${Math.round((stef.sold / goal) * 100)}% da meta de ${brlShort(goal)}. Faltam ${brlShort(Math.max(0, goal - stef.sold))}.`
      : `Na Stefanini você acompanha ${stef.clients.length} cliente(s). Que tal definir a meta do ano?`;

    const xmasDays = Math.round((new Date(now.getFullYear(), 11, 25).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
    const xmasMsg = isChristmasSeason(now)
      ? xmasDays > 0
        ? `Ho ho ho! Faltam ${xmasDays} dia(s) para o Natal. 🎄`
        : xmasDays === 0
          ? "Feliz Natal! 🎅 Hoje é dia de descansar."
          : "Ainda estou no clima de Natal. Até amanhã com o gorro! 🎄"
      : null;

    const list: RobotMessage[] = [
      { text: `${greeting}, ${first}! Eu sou a Lola, sua assistente pessoal.` },
      { text: cofMsg },
      { text: sharkMsg, theme: "shark" },
      { text: stefMsg, theme: "stefanini" },
      ...(xmasMsg ? [{ text: xmasMsg }] : []),
      { text: taskMsg },
    ];
    const rest: RobotMessage[] = [agendaMsg, `Hoje é ${today}.`].map((t) => ({ text: t }));
    return [...list, ...rest];
  }, [user, tasks, shark.arts, shark.clients, shark.payments, cof, stef.plan.goal, stef.sold, stef.clients.length, stef.opps, stef.events]);
}


/* ======================= 1. Home ======================= */
export function Home({
  user,
  tasks,
  setTasks,
  onNavigate,
  shark,
  stefanini,
  cofrinho,
}: {
  cofrinho: CofrinhoStore;
  shark: SharkStore;
  stefanini: StefaniniStore;
  user: UserAccount;
  tasks: Task[];
  setTasks: Dispatch<SetStateAction<Task[]>>;
  onNavigate: (id: MenuId) => void;
}) {
  const messages = useRobotMessages(user, tasks, shark, stefanini, cofrinho);
  const pending = tasks.filter((t) => !t.done);
  const next = buildAgenda(cofrinho, shark, stefanini, 60)[0];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <RobotStage messages={messages} christmas={isChristmasSeason(new Date())} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1 xl:content-start">
          {/* cartão verde: tarefas */}
          <div className="rounded-[26px] bg-acid p-5 text-ink">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-2xl font-light">Tarefas</p>
                <p className="text-sm text-ink/60">{pending.length} pendentes no total</p>
              </div>
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <ul className="mt-4 space-y-2">
              {pending.slice(0, 4).map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                    className="flex w-full items-center gap-3 rounded-full bg-white/55 px-3 py-2 text-left text-sm transition-colors hover:bg-white/80"
                  >
                    <span
                      className={cn(
                        "grid h-5 w-5 shrink-0 place-items-center rounded-full border border-ink/30",
                        t.done && "border-ink bg-ink text-acid"
                      )}
                    >
                      {t.done && <Check className="h-3 w-3" />}
                    </span>
                    <span className={cn("min-w-0 flex-1 truncate", t.done && "text-ink/45 line-through")}>{t.text}</span>
                    <span title={TASK_GROUPS[t.group].label} className={cn("h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-ink/20", TASK_GROUPS[t.group].dot)} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="dark" onClick={() => onNavigate("diario")}>
                Abrir tarefas
              </Button>
              <Button variant="light" onClick={() => onNavigate("cofrinho")}>
                Cofrinho
              </Button>
            </div>
          </div>

          {/* cartão preto: próximo compromisso (vem dos menus) */}
          <button onClick={() => next && onNavigate(next.source)} className="rounded-[26px] bg-ink p-5 text-left text-white">
            <div className="flex items-start justify-between">
              <p className="text-sm text-white/60">Próximo compromisso</p>
              <ArrowUpRight className="h-5 w-5 text-white/60" />
            </div>
            {next ? (
              <>
                <p className="mt-2 text-2xl font-light leading-tight">{next.title}</p>
                <p className="mt-1 text-sm text-white/55">{next.detail}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge variant="lime" className="px-3 py-1">
                    {next.date.slice(8, 10)}/{next.date.slice(5, 7)}
                  </Badge>
                  {next.amount != null && <Badge className="border-white/15 bg-white/5 px-3 py-1 text-white">{brl.format(next.amount)}</Badge>}
                  <Badge className="border-white/15 bg-white/5 px-3 py-1 text-white">{next.source === "cofrinho" ? "Cofrinho" : next.source === "shark" ? "Shark" : "Stefanini"}</Badge>
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-white/60">Nada marcado. Aproveite!</p>
            )}
          </button>
        </div>
      </div>

      <HomePainel cofrinho={cofrinho} shark={shark} stefanini={stefanini} tasks={tasks} go={onNavigate} />
    </div>
  );
}
