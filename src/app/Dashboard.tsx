/**
 * Estrutura do app depois do login: lateral preta (trilho de ícones + painel
 * detalhado), cabeçalho, navegação do celular, modo Lock e o conteúdo de cada menu.
 * Os estados dos menus ficam aqui para não se perderem ao trocar de menu.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, Asterisk, Bell, ChevronDown, LogOut, MoreHorizontal, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SidePanel } from "@/app/SidePanel";
import type { UserAccount } from "@/features/auth/AuthCard";
import { Cofrinho, useCofrinhoStore } from "@/features/cofrinho/Cofrinho";
import { brl } from "@/features/cofrinho/data";
import { cofrinhoMonth } from "@/features/home/HomePainel";
import { GlassLock, GlassScreen, ModeToggle } from "@/features/lock/LockMode";
import { Orbital } from "@/features/orbital/Orbital";
import { useOrbitalStore } from "@/features/orbital/engine";
import { Avatar, Perfil } from "@/features/perfil/Perfil";
import { Shark, useSharkStore } from "@/features/shark/Shark";
import { Stefanini, useStefaniniStore } from "@/features/stefanini/Stefanini";
import { TaskBlock, type Task } from "@/features/tarefas/TaskBlocks";
import { MENUS, PROFILE_MENU, type MenuId } from "@/app/menus";
import { Home } from "@/features/home/Home";
import { Tarefas } from "@/features/tarefas/Tarefas";
import { load, save, usePersisted, STORAGE_FULL } from "@/lib/storage";

/* ======================= Estrutura (painel preto + conteúdo claro) ======================= */
export function Dashboard({
  user: account,
  onLogout,
  onUpdateUser,
}: {
  user: UserAccount;
  onLogout: () => void;
  onUpdateUser: (next: UserAccount) => string | null;
}) {
  /* nome como o usuário prefere ser chamado (preferência do perfil) */
  const user = account.greet === "primeiro" ? { ...account, name: account.name.trim().split(/\s+/)[0] } : account;
  const [active, setActive] = useState<MenuId>(() => (MENUS.some((m) => m.id === account.startMenu) ? (account.startMenu as MenuId) : "home"));
  const [since] = useState(() => new Date());
  const [tasks, setTasks] = usePersisted<Task[]>("tarefas", []);
  const shark = useSharkStore();
  const cofrinho = useCofrinhoStore(shark.incomes); // pagamentos do Shark entram como receita
  const stefanini = useStefaniniStore();
  const orbital = useOrbitalStore();
  /* painel detalhado da lateral: começa sempre aberto */
  const [panelOpen, setPanelOpen] = useState(true);
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [active]); // trocou de menu pela gaveta: fecha
  /* modo Lock: cada menu pede a senha ao ser aberto */
  // gravado por usuário: atualizar a página não desliga o Lock
  const lockKey = `lock:${account.login}`;
  const [pin, setPin] = useState<string | null>(() => load<{ pin: string | null }>(lockKey, { pin: null }).pin);
  const [locked, setLocked] = useState(() => load<{ locked: boolean }>(lockKey, { locked: false }).locked);
  useEffect(() => {
    save(lockKey, { pin, locked: !!pin && locked });
  }, [lockKey, pin, locked]);
  /* aviso quando o navegador não tem mais espaço para gravar */
  const [storageFull, setStorageFull] = useState(false);
  useEffect(() => {
    const on = () => setStorageFull(true);
    window.addEventListener(STORAGE_FULL, on);
    return () => window.removeEventListener(STORAGE_FULL, on);
  }, []);
  const [unlocked, setUnlocked] = useState<MenuId | null>(null);
  const [glass, setGlass] = useState<"create" | "chill" | null>(null);
  /* bloqueio automático: liga o Lock depois de X minutos sem mexer no app */
  useEffect(() => {
    const minutes = account.autoLock ?? 0;
    if (!pin || locked || !minutes) return;
    let timer = window.setTimeout(lock, minutes * 60000);
    function lock() {
      setLocked(true);
      setUnlocked(null);
    }
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lock, minutes * 60000);
    };
    const evs = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;
    evs.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      evs.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [pin, locked, account.autoLock]);
  const current = active === "perfil" ? PROFILE_MENU : MENUS.find((m) => m.id === active)!;

  const pending = tasks.filter((t) => !t.done).length;
  const done = tasks.length - pending;
  const artsOpen = shark.arts.filter((a) => a.status !== "entregue").length;
  const fin = cofrinhoMonth(cofrinho);

  const tiles = [
    { label: "Pendentes", value: pending, accent: true },
    { label: "Concluídas", value: done },
    { label: "Artes", value: artsOpen },
    { label: "Contas", value: fin.late.length + fin.soon.length },
  ];

  // informação de cada menu nos cartões da lateral
  const meta: Record<MenuId, { text: string; chip: string }> = {
    home: { text: "Lola está online", chip: "Ativo" },
    cofrinho: { text: fin.late.length ? `${fin.late.length} conta(s) atrasada(s)` : `Saldo ${brl.format(fin.balance)}`, chip: "R$" },
    shark: { text: `${artsOpen} arte(s) em andamento`, chip: "Design" },
    stefanini: { text: `${stefanini.clients.length} clientes · meta ${stefanini.plan.goal ? Math.round((stefanini.sold / stefanini.plan.goal) * 100) : 0}%`, chip: "CRM" },
    diario: { text: `${pending} tarefas pendentes`, chip: pending ? "Hoje" : "Ok" },
    orbital: { text: orbital.msgs.length ? `${orbital.msgs.filter((m) => m.role === "user").length} pergunta(s) nesta sessão` : "Editais, PNCP e Lei 14.133", chip: "Claude" },
    perfil: { text: "Conta e preferências", chip: "Perfil" },
  };

  const content: Record<MenuId, ReactNode> = {
    home: <Home user={user} tasks={tasks} setTasks={setTasks} onNavigate={setActive} shark={shark} stefanini={stefanini} cofrinho={cofrinho} />,
    cofrinho: <Cofrinho store={cofrinho} />,
    shark: (
      <Shark
        store={shark}
        taskCount={tasks.filter((t) => t.group === "shark" && !t.done).length}
        tasksPanel={<TaskBlock group="shark" tasks={tasks} setTasks={setTasks} className="max-w-3xl" />}
      />
    ),
    stefanini: <Stefanini store={stefanini} tasks={tasks} setTasks={setTasks} />,
    diario: <Tarefas tasks={tasks} setTasks={setTasks} />,
    orbital: <Orbital store={orbital} />,
    perfil: (
      <Perfil
        user={account}
        onSave={onUpdateUser}
        menus={MENUS}
        pin={pin}
        setPin={(p) => {
          setPin(p);
          if (!p) setLocked(false);
        }}
        locked={locked}
        onLockNow={() => {
          setLocked(true);
          setUnlocked(null);
        }}
        onUnlockMode={() => setGlass("chill")}
        onLogout={onLogout}
        since={since}
      />
    ),
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const isLocked = locked && unlocked !== active;
  const checkPin = (value: string) => (value === pin ? null : "Senha incorreta. Tente de novo.");

  const sidePanel = (
        <SidePanel
          active={active}
          title={current.label}
          description={current.description}
          icon={current.icon}
          locked={isLocked}
          tasks={tasks}
          setTasks={setTasks}
          cofrinho={cofrinho}
          shark={shark}
          stefanini={stefanini}
          go={setActive}
          fallback={<>
        <div className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <div key={t.label} className="flex h-[96px] flex-col justify-between rounded-[20px] bg-gradient-to-br from-[#262626] to-[#151515] p-3">
              <div className="flex items-center gap-2 text-xs text-white/70">
                <span className={cn("h-3.5 w-3.5 rounded-[4px] border-[1.5px]", t.accent ? "border-acid" : "border-white/40")} />
                {t.label}
              </div>
              <p className="text-right text-3xl font-light">{t.value}</p>
            </div>
          ))}
        </div>
    
        <div className="flex items-center justify-between px-1 pt-1">
          <span className="flex items-center gap-2 text-white/85">
            <span className="h-4 w-4 rounded-[5px] border-[1.5px] border-white/50" /> Menu
          </span>
          <ChevronDown className="h-4 w-4 text-white/50" />
        </div>
    
        <nav className="space-y-2">
          {MENUS.map((m) => {
            const on = m.id === active;
            return (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                className={cn(
                  "w-full rounded-[22px] p-3.5 text-left transition-colors",
                  m.id === "orbital"
                    ? cn("text-white ring-1 ring-indigo-400/30 bg-[radial-gradient(120%_140%_at_0%_0%,#4338ca_0%,#1e1b4b_60%,#0b0a1f_100%)]", on && "ring-2 ring-indigo-300")
                    : on
                      ? "bg-acid text-ink"
                      : "bg-ink-800 text-white hover:bg-ink-700"
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4",
                      m.id === "orbital" ? "bg-white/15 text-indigo-100" : on ? "bg-ink text-acid" : "bg-white/10 text-white"
                    )}
                  >
                    {m.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{m.label}</p>
                    <p className={cn("truncate text-xs", m.id === "orbital" ? "text-indigo-200/70" : on ? "text-ink/60" : "text-white/50")}>{m.description}</p>
                  </div>
                  <ArrowUpRight className={cn("h-4 w-4 shrink-0", m.id === "orbital" ? "text-indigo-200" : on ? "text-ink" : "text-white/40")} />
                </div>
                <div
                  className={cn(
                    "mt-3 flex items-center justify-between gap-2 rounded-full border px-3 py-1.5 text-xs",
                    m.id === "orbital" ? "border-white/15" : on ? "border-ink/15 bg-white/40" : "border-white/10"
                  )}
                >
                  <span className={cn("truncate", m.id === "orbital" ? "text-indigo-100/80" : on ? "text-ink/80" : "text-white/70")}>{meta[m.id].text}</span>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 font-medium",
                      m.id === "orbital" ? "bg-indigo-300 text-indigo-950" : on ? "bg-ink text-acid" : "bg-white/10 text-white"
                    )}
                  >
                    {meta[m.id].chip}
                  </span>
                </div>
              </button>
            );
          })}
        </nav>
        </>}
        />
  );

  return (
    <div className={cn("theme-lime min-h-full bg-[#e6e6e2] p-3 font-outfit sm:p-4", active === "stefanini" && "accent-stefanini", active === "shark" && "accent-shark", active === "orbital" && "accent-orbital")}>
      <div className="flex gap-4">
        {/* ---------- painel lateral preto ---------- */}
        <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 overflow-hidden rounded-[30px] bg-ink text-white md:flex">
          {/* trilho de ícones */}
          <div className="flex w-[76px] flex-col items-center gap-3 border-r border-white/10 py-5">
            <Asterisk className="mb-1 h-10 w-10 text-acid" strokeWidth={3} aria-label="Nox Aurea" />
            <button
              onClick={() => setPanelOpen((o) => !o)}
              aria-label={panelOpen ? "Esconder painel" : "Mostrar painel"}
              title={panelOpen ? "Esconder painel" : "Mostrar painel"}
              aria-expanded={panelOpen}
              className="mb-2 grid h-9 w-9 place-items-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-acid hover:text-acid"
            >
              {panelOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
            </button>
            {MENUS.map((m) => (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                title={m.label}
                aria-label={m.label}
                aria-current={m.id === active ? "page" : undefined}
                className={cn(
                  "grid h-11 w-11 place-items-center rounded-full transition-colors [&_svg]:h-[18px] [&_svg]:w-[18px]",
                  m.id === "orbital"
                    ? cn("bg-gradient-to-br from-indigo-600 to-indigo-950 text-indigo-100 hover:from-indigo-500", m.id === active && "ring-2 ring-indigo-300 ring-offset-2 ring-offset-ink")
                    : m.id === active
                      ? "bg-acid text-ink"
                      : "bg-white/[0.06] text-white/70 hover:bg-white/15 hover:text-white"
                )}
              >
                {m.icon}
              </button>
            ))}
            <div className="mt-auto flex flex-col items-center gap-3">
              <button aria-label="Notificações" className="relative grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-white/70 hover:bg-white/15">
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-acid" />
              </button>
              <button
                onClick={() => setActive("perfil")}
                title="Meu perfil"
                aria-label="Meu perfil"
                aria-current={active === "perfil" ? "page" : undefined}
                className={cn("rounded-full ring-offset-2 ring-offset-ink transition", active === "perfil" ? "ring-2 ring-acid" : "hover:ring-2 hover:ring-white/30")}
              >
                <Avatar user={account} className="h-11 w-11" />
              </button>
            </div>
          </div>

          {/* painel detalhado: sempre ativo, pode ser escondido pelo botão do trilho */}
          <div
            data-testid="painel-detalhado"
            className={cn("shrink-0 overflow-hidden transition-[width] duration-300 ease-out", panelOpen ? "w-[264px]" : "w-0")}
            aria-hidden={!panelOpen || undefined}
            {...(!panelOpen ? { inert: "" } : {})}
          >
            <div className="flex h-full w-[264px] flex-col gap-4 overflow-y-auto p-3 [scrollbar-width:none]">
              {sidePanel}
            </div>
          </div>
        </aside>

        {/* ---------- área principal clara ---------- */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-start gap-4 px-1 pb-4 pt-2 sm:px-3">
            <div className="flex min-w-0 items-center gap-3">
              <Asterisk className="h-9 w-9 shrink-0 rounded-full bg-ink p-1.5 text-acid md:hidden" strokeWidth={3} aria-hidden />
              <div className="min-w-0">
                <p className="text-sm text-neutral-500">
                  {greeting}, {user.name}
                </p>
                <h1 className="truncate text-3xl font-light tracking-tight sm:text-4xl">{current.label}</h1>
              </div>
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setDrawer(true)}
                aria-label="Abrir painel"
                className="grid h-11 w-11 place-items-center rounded-full bg-ink text-acid md:hidden"
              >
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              </button>
              <ModeToggle locked={locked} onLock={() => {
                  if (pin) {
                    setLocked(true);
                    setUnlocked(null);
                  } else setGlass("create");
                }} onChill={() => setGlass("chill")} />
              <button
                onClick={() => setActive("perfil")}
                aria-label="Abrir meu perfil"
                className="flex items-center gap-2.5 rounded-full bg-white p-1 transition-colors hover:bg-white/70 sm:py-1.5 sm:pl-1.5 sm:pr-3"
              >
                <Avatar user={account} className="h-9 w-9" />
                <span className="hidden text-left leading-tight sm:block">
                  <span className="block text-[11px] text-neutral-500">@{account.login}</span>
                  <span className="block max-w-[140px] truncate text-sm">{user.name}</span>
                </span>
                <MoreHorizontal className="ml-2 hidden h-4 w-4 text-neutral-500 sm:block" />
              </button>
              <Button variant="dark" onClick={onLogout} className="h-11 px-4">
                <LogOut /> Sair
              </Button>
            </div>
          </header>

          {/* abas: navegação no celular/tablet */}
          <nav className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 md:hidden [scrollbar-width:none]">
            {MENUS.map((m) => (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm transition-colors [&_svg]:h-4 [&_svg]:w-4",
                  m.id === "orbital" ? cn("bg-indigo-950 text-white", m.id === active && "ring-2 ring-indigo-400") : m.id === active ? "bg-ink text-white" : "bg-white text-neutral-700"
                )}
              >
                <span className={m.id === "orbital" ? "text-indigo-300" : m.id === active ? "text-acid" : ""}>{m.icon}</span>
                {m.label}
              </button>
            ))}
          </nav>

          {storageFull && (
            <div role="alert" className="mb-3 flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <span className="flex-1">
                O navegador ficou sem espaço e as últimas mudanças podem não ter sido gravadas. Apague dados que não usa mais (por exemplo, banners muito grandes ou faturas antigas).
              </span>
              <button onClick={() => setStorageFull(false)} className="shrink-0 font-medium underline">
                Entendi
              </button>
            </div>
          )}

          <main key={active} className={cn("relative flex-1 rounded-[30px] bg-[#f6f6f3] animate-in fade-in slide-in-from-bottom-2 duration-300", isLocked && "min-h-[560px] overflow-hidden")}>
            {/* o conteúdo continua atrás do vidro, só que embaçado e sem interação */}
            <div className="p-3 sm:p-6" aria-hidden={isLocked || undefined} {...(isLocked ? { inert: "" } : {})}>
              {isLocked && active === "perfil" ? <div className="h-[560px]" /> : content[active]}
            </div>
            {isLocked && (
              <GlassLock
                menu={current.label}
                onUnlock={(value) => {
                  const err = checkPin(value);
                  if (!err) setUnlocked(active);
                  return err;
                }}
              />
            )}
          </main>
        </div>
      </div>

      {glass === "create" && (
        <GlassScreen
          mode="create"
          title="Ativar modo Lock"
          subtitle="Crie uma senha de 2 a 8 caracteres. Todo menu vai pedir essa senha para abrir."
          onCancel={() => setGlass(null)}
          onSubmit={(value) => {
            setPin(value);
            setLocked(true);
            setUnlocked(null);
            setGlass(null);
            return null;
          }}
        />
      )}
      {glass === "chill" && (
        <GlassScreen
          mode="unlock"
          title="Voltar ao modo Chill"
          subtitle="Digite a senha para liberar todos os menus."
          onCancel={() => setGlass(null)}
          onSubmit={(value) => {
            const err = checkPin(value);
            if (!err) {
              setLocked(false);
              setGlass(null);
            }
            return err;
          }}
        />
      )}

      {/* celular/tablet pequeno: o painel detalhado abre como gaveta */}
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Painel">
          <button aria-label="Fechar painel" onClick={() => setDrawer(false)} className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
          <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col gap-3 overflow-y-auto rounded-r-[30px] bg-ink p-3 text-white [scrollbar-width:none]">
            <div className="flex items-center justify-between px-1 pt-1">
              <Asterisk className="h-8 w-8 text-acid" strokeWidth={3} aria-hidden />
              <button onClick={() => setDrawer(false)} aria-label="Fechar" className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20">
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidePanel}
          </div>
        </div>
      )}
    </div>
  );
}
