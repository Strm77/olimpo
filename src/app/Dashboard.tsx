/**
 * Estrutura do app depois do login: lateral preta (trilho de ícones + painel
 * detalhado), cabeçalho, navegação do celular, modo Lock e o conteúdo de cada menu.
 * Os estados dos menus ficam aqui para não se perderem ao trocar de menu.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readRoute, useRouteChange, writeRoute } from "@/lib/route";
import { ArrowLeft, ArrowUpRight, Bell, ChevronDown, LogOut, PanelLeftOpen, Search, WifiOff, X } from "lucide-react";
import logoCoelho from "@/assets/logo-coelho.png";
import { BgSwitch, type Fundo } from "@/components/BgSwitch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SidePanel } from "@/app/SidePanel";
import type { UserAccount } from "@/features/auth/AuthCard";
import { Cofrinho, useCofrinhoStore } from "@/features/cofrinho/Cofrinho";
import { GlassLock, GlassScreen, ModeToggle } from "@/features/lock/LockMode";
import { LeitorEdital } from "@/features/leitor/LeitorEdital";
import { Avatar, Perfil } from "@/features/perfil/Perfil";
import { Shark, useSharkStore } from "@/features/shark/Shark";
import { Stefanini, useStefaniniStore } from "@/features/stefanini/Stefanini";
import { Stefanini2 } from "@/features/stefanini2/Stefanini2";
import { Stefanini3 } from "@/features/stefanini3/Stefanini3";
import { useCrmStore } from "@/features/stefanini2/crm/store";
import { isOpenOpp, isProject } from "@/features/stefanini2/crm/model";
import type { Task } from "@/features/tarefas/TaskBlocks";
import { MENUS, PROFILE_MENU, VISIBLE_MENUS, type MenuId } from "@/app/menus";
import { Home } from "@/features/home/Home";
import { buildNotifications } from "@/features/home/homeData";
import { makeGo, makeQuick } from "@/features/home/nav";
import { CommandPalette, NotificationCenter, useCtrlK } from "@/features/home/Overlays";
import { useUnifiedTasks } from "@/features/tarefas/crmBridge";
import { Tarefas } from "@/features/tarefas/Tarefas";
import { Atividades } from "@/features/tarefas/Atividades";
import { Diario } from "@/features/diario/Diario";
import { Jornada, LembreteAgua, useJornadaStore } from "@/features/jornada/Jornada";
import { Metas } from "@/features/metas/Metas";
import { useMetasStore } from "@/features/metas/data";
import { useXpOlimpo, usePersonagem } from "@/features/rpg/data";
import { PersonagemMini } from "@/features/rpg/Personagem";
import { load, save, usePersisted, STORAGE_PROBLEM } from "@/lib/storage";

/* ======================= Estrutura (painel preto + conteúdo claro) ======================= */
/** cor do quadradinho do título, a mesma das áreas da aba Tarefas */
const PAGE_DOT: Partial<Record<string, string>> = { home: "#ff4fa3", cofrinho: "#ff9ccf", shark: "#4be38d", stefanini3: "#9b8cff", stefanini: "#9b8cff", stefanini2: "#9b8cff", bordo: "#ff4fa3", orbital: "#9b8cff", jornada: "#ff4fa3", metas: "#ff4fa3" };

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
  const [active, setActive] = useState<MenuId>(() => {
    const r = readRoute().menu; // a URL (#/shark/...) manda: atualizar a página volta para a mesma tela
    if (r && (MENUS.some((m) => m.id === r) || r === "perfil")) return r as MenuId;
    return MENUS.some((m) => m.id === account.startMenu) ? (account.startMenu as MenuId) : "home";
  });
  /* menu na URL: trocar de menu empilha no histórico (voltar do navegador funciona); a primeira vez só substitui */
  const firstRoute = useRef(true);
  useLayoutEffect(() => {
    if (readRoute().menu !== active) writeRoute(active, [], firstRoute.current);
    firstRoute.current = false;
  }, [active]);
  useRouteChange(() => {
    const r = readRoute().menu;
    if (r && (MENUS.some((m) => m.id === r) || r === "perfil")) setActive(r as MenuId);
  });
  const [since] = useState(() => new Date());
  const [tasks, setTasks] = usePersisted<Task[]>("tarefas", []);
  const [fundo, setFundo] = usePersisted<Fundo>("ui:fundo", "escuro");
  const claro = fundo === "claro";
  const isHome = active === "home";
  const shark = useSharkStore(user.name);
  const cofrinho = useCofrinhoStore(shark.incomes); // pagamentos do Shark entram como receita
  const stefanini = useStefaniniStore();
  const stefanini2 = useCrmStore(user.name);
  const stefanini3 = useCrmStore(user.name, "stefanini3");
  const jornada = useJornadaStore();
  const personagem = usePersonagem();
  const metas = useMetasStore();
  const xpOlimpo = useXpOlimpo(jornada.xp.total, metas, tasks, personagem);
  /* tarefas + atividades do CRM numa lista só (mesma ponte do menu Tarefas) — usada pela Home, busca e notificações */
  /* artes do Shark e contas do Cofrinho entram nas Tarefas lendo e gravando no próprio registro (sem cópia) */
  const sharkBridge = { arts: shark.arts, clients: shark.clients, me: user.name, moveArt: shark.moveArt, updateArt: shark.updateArt };
  const cofrinhoBridge = { bills: cofrinho.bills, payBill: cofrinho.payBill, unpayBill: cofrinho.unpayBill, saveBill: cofrinho.saveBill };
  /* a Home não mostra finanças: lá entram só as artes, não as contas */
  const unified = useUnifiedTasks(tasks, setTasks, stefanini3.activities, stefanini3.clients, (changed) => changed.forEach((a) => stefanini3.saveActivity(a)), { shark: sharkBridge });
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifRead, setNotifRead] = usePersisted<string[]>("home:notificacoes-lidas", []);
  const notifs = useMemo(() => buildNotifications(unified.tasks, stefanini3, shark), [unified.tasks, stefanini3, shark]);
  const unread = notifs.filter((n) => !notifRead.includes(n.id)).length;
  // guarda só o "lido" de avisos que ainda existem (a lista não cresce para sempre)
  const markRead = (ids: string[]) => setNotifRead(ids.filter((id) => notifs.some((n) => n.id === id)));
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useCtrlK(openSearch);
  /* painel detalhado da lateral: começa aberto (no celular deitado, onde falta altura, começa fechado) */
  const [drawer, setDrawer] = useState(false);
  const swipe = useRef<number | null>(null);
  useEffect(() => setDrawer(false), [active]); // trocou de menu pela gaveta: fecha
  /* outras telas pedem troca de menu (ex.: projeto da Stefanini abre o Leitor de Edital) */
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (MENUS.some((m) => m.id === id)) setActive(id as MenuId);
    };
    window.addEventListener("olimpo:menu", on);
    return () => window.removeEventListener("olimpo:menu", on);
  }, []);
  /* trocou de menu: começa do topo, como nos apps */
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [active]);
  /* gaveta: fecha com Esc */
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  /* sem internet: avisa (a conta da nuvem guarda as mudanças e reenvia quando a conexão voltar) */
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  /* modo Lock: cada menu pede a senha ao ser aberto */
  // gravado por usuário: atualizar a página não desliga o Lock
  const lockKey = `lock:${account.login}`;
  const [pin, setPin] = useState<string | null>(() => load<{ pin: string | null }>(lockKey, { pin: null }).pin);
  const [locked, setLocked] = useState(() => load<{ locked: boolean }>(lockKey, { locked: false }).locked);
  useEffect(() => {
    save(lockKey, { pin, locked: !!pin && locked });
  }, [lockKey, pin, locked]);
  /* aviso quando não dá para gravar (sem espaço no navegador ou sem conexão com o servidor) */
  const [storageProblem, setStorageProblem] = useState("");
  useEffect(() => {
    const on = (e: Event) => setStorageProblem((e as CustomEvent<string>).detail);
    window.addEventListener(STORAGE_PROBLEM, on);
    return () => window.removeEventListener(STORAGE_PROBLEM, on);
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

  const pending = unified.tasks.filter((t) => !t.done).length; // tarefas + CRM + artes do Shark
  const done = tasks.length - pending;
  const artsOpen = shark.arts.filter((a) => a.status !== "entregue").length;

  const tiles = [
    { label: "Pendentes", value: pending, accent: true },
    { label: "Concluídas", value: done },
    { label: "Artes", value: artsOpen },
    { label: "Atrasadas", value: unified.tasks.filter((t) => !t.done && !!t.due && t.due < new Date().toLocaleDateString("sv-SE")).length },
  ];

  // informação de cada menu nos cartões da lateral
  const meta: Record<MenuId, { text: string; chip: string }> = {
    home: { text: "Lola está online", chip: "Ativo" },
    cofrinho: { text: "Controle financeiro", chip: "Abrir" },
    shark: { text: `${artsOpen} arte(s) em andamento`, chip: "Design" },
    stefanini: { text: `${stefanini.clients.length} clientes · meta ${stefanini.plan.goal ? Math.round((stefanini.sold / stefanini.plan.goal) * 100) : 0}%`, chip: "CRM" },
    stefanini2: { text: `${stefanini2.clients.length} clientes · ${stefanini2.deals.filter((d) => isProject(d) && d.status !== "nogo").length} projetos · ${stefanini2.deals.filter(isOpenOpp).length} oportunidades`, chip: "CRM" },
    stefanini3: { text: `${stefanini3.clients.length} clientes · ${stefanini3.deals.filter(isOpenOpp).length} oportunidades`, chip: "CRM" },
    diario: { text: `${pending} tarefas pendentes`, chip: pending ? "Hoje" : "Ok" },
    atividades: { text: `${pending} tarefas pendentes`, chip: "Antigo" },
    bordo: { text: "Protegido por senha", chip: "Cofre" },
    orbital: { text: "Leitor de Edital · Lei 14.133", chip: "Claude" },
    jornada: { text: `Nível ${xpOlimpo.lv.n} · ${xpOlimpo.total} XP`, chip: "XP" },
    metas: { text: "Metas, hábitos e check-ins do ano", chip: "2027" },
    perfil: { text: "Conta e preferências", chip: "Perfil" },
  };

  const goTo = makeGo(setActive, shark);
  const quick = makeQuick(setActive, shark);

  const content: Record<MenuId, ReactNode> = {
    home: <Home user={user} tasks={unified.tasks} setTasks={unified.setTasks} crm={stefanini3} shark={shark} go={goTo} quick={quick} onSearch={openSearch} onNotifs={() => setNotifOpen(true)} unread={unread} personagem={<PersonagemMini xp={xpOlimpo} onAbrir={() => (window.location.hash = "#/metas/personagem")} />} />,
    cofrinho: <Cofrinho store={cofrinho} />,
    shark: (
      <Shark
        store={shark}
        tasks={tasks}
        setTasks={setTasks}
      />
    ),
    stefanini: <Stefanini store={stefanini} tasks={tasks} setTasks={setTasks} />,
    stefanini2: <Stefanini2 store={stefanini2} />,
    stefanini3: <Stefanini3 store={stefanini3} tasks={tasks} setTasks={setTasks} />,
    /* "Tarefas" mostra a tela em blocos; a tela antiga fica no menu oculto "Atividades 2" */
    diario: <Atividades tasks={tasks} setTasks={setTasks} crm={stefanini3} shark={sharkBridge} cofrinho={cofrinhoBridge} />,
    atividades: <Tarefas tasks={tasks} setTasks={setTasks} />,
    bordo: <Diario cloud={!!account.cloud} email={account.cloud ? account.login : undefined} />,
    jornada: <Jornada store={jornada} xp={xpOlimpo} />,
    metas: <Metas store={metas} crm={stefanini3} cofrinho={cofrinho} jornada={jornada} tasks={tasks} setTasks={setTasks} go={setActive} xp={xpOlimpo} />,
    orbital: <LeitorEdital cloud={!!account.cloud} stefanini={stefanini} goStefanini={() => setActive("stefanini")} />,
    perfil: (
      <Perfil
        user={account}
        onSave={onUpdateUser}
        menus={VISIBLE_MENUS}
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
  const dateLabel = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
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
          {VISIBLE_MENUS.map((m) => {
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
                      m.art ? "bg-transparent" : m.id === "orbital" ? "bg-white/15 text-indigo-100" : on ? "bg-ink text-acid" : "bg-white/10 text-white"
                    )}
                  >
                    {m.art ? <MenuArt src={m.art} className="h-12 w-12" /> : m.icon}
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

  const lockToggle = () => {
    if (pin) {
      setLocked(true);
      setUnlocked(null);
    } else setGlass("create");
  };

  return (
    <div
      className={cn(
        "theme-lime min-h-full font-outfit transition-colors duration-500", claro ? "fundo-claro bg-[#e6e6e2]" : "bg-[#0a0a0a]",
        /* margens: no celular o cabeçalho cuida do topo e a barra de abas do rodapé; no modo paisagem respeita a Dynamic Island nas laterais */
        "pb-[calc(var(--tabbar-h)+var(--safe-bottom)+1.25rem)] pl-[max(0.75rem,var(--safe-left))] pr-[max(0.75rem,var(--safe-right))]",
        "md:pb-[max(1rem,var(--safe-bottom))] md:pl-[max(1rem,var(--safe-left))] md:pr-[max(1rem,var(--safe-right))] md:pt-[max(1rem,var(--safe-top))]",
        (active === "stefanini" || active === "stefanini2" || active === "stefanini3") && "accent-stefanini",
        active === "shark" && "accent-shark",
        active === "orbital" && "accent-orbital",
        active === "bordo" && "accent-bordo"
      )}
    >
      {/* faixa escura atrás da barra de status do iPhone (app instalado): o relógio e a bateria ficam sempre legíveis */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[var(--safe-top)] bg-[#070707]" />
      <div className="flex gap-4">
        {/* ---------- painel lateral preto ---------- */}
        <aside className="sticky top-[max(1rem,var(--safe-top))] hidden h-[calc(100dvh-max(1rem,var(--safe-top))-max(1rem,var(--safe-bottom)))] shrink-0 overflow-hidden rounded-[30px] bg-[#070707] text-white md:flex">
          {/* trilho de ícones (rola quando falta altura, como no celular deitado) */}
          <div className="flex w-[76px] flex-col items-center gap-3 overflow-y-auto [&>*]:shrink-0 py-5 [scrollbar-width:none]">
            <img src={logoCoelho} alt="Olimpo" className="mb-1 h-11 w-11 shrink-0 object-contain" draggable={false} />
            {VISIBLE_MENUS.map((m) => (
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
                    : m.art
                      ? cn("bg-white/[0.04] hover:bg-white/10", m.id === active && "bg-white/10 ring-2 ring-acid ring-offset-2 ring-offset-[#070707]")
                      : m.id === active
                        ? "bg-acid text-ink"
                        : "bg-white/[0.06] text-white/70 hover:bg-white/15 hover:text-white"
                )}
              >
                {m.art ? <MenuArt src={m.art} className="h-12 w-12" /> : m.icon}
              </button>
            ))}
            <div className="mt-auto flex flex-col items-center gap-3">
              <button onClick={() => setNotifOpen(true)} aria-label={`Notificações${unread ? ` (${unread} não lidas)` : ""}`} className="relative grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-white/70 hover:bg-white/15">
                <Bell className="h-[18px] w-[18px]" />
                {unread > 0 && <span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-acid" />}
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

        </aside>

        {/* ---------- área principal clara ---------- */}
        <div className="flex min-w-0 flex-1 flex-col estilo-tarefas md:rounded-[30px] md:border md:border-[#1c1c1c] md:bg-[#080808] md:p-6 md:shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
          {/* celular: barra superior preta e fixa (abaixo da Dynamic Island); computador: cabeçalho claro de sempre */}
          <header
            className={cn(
              "sticky top-0 z-30 -mx-3 mb-3 flex items-center gap-3 rounded-b-[28px] bg-[#070707] px-4 pb-3.5 pt-[calc(var(--safe-top)+0.75rem)] text-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.6)]",
              "md:static md:mx-0 md:mb-0 md:flex-wrap md:gap-x-3 md:gap-y-6 md:rounded-none md:bg-transparent md:px-1 md:pb-6 md:pt-0 md:shadow-none"
            )}
          >
            {/* título da tela (no computador fica na segunda linha, como na referência) */}
            <div className={cn("flex min-w-0 flex-1 items-center gap-2.5 md:order-3 md:gap-4", active === "diario" || active === "metas" ? "md:sr-only" : "md:w-full md:flex-none md:basis-full")}>
              <img src={logoCoelho} alt="" aria-hidden className="h-9 w-9 shrink-0 object-contain max-[379px]:hidden md:hidden" draggable={false} />
              {!isHome && (
                <button
                  onClick={() => setActive("home")}
                  aria-label="Voltar para a Home"
                  title="Voltar para a Home"
                  className="hidden h-12 w-12 shrink-0 place-items-center rounded-full border border-[#262626] bg-[#121212] text-[#f4f4f0] transition-colors hover:bg-[#1b1b1b] md:grid"
                >
                  <ArrowLeft className="h-[18px] w-[18px]" />
                </button>
              )}
              <div className="min-w-0 md:flex-1">
                <p className={cn("truncate text-xs text-white/55 md:text-sm md:font-semibold md:text-[#8a8a85]", !isHome && "md:hidden")}>
                  {greeting}, {user.name}
                  {isHome && <span className="max-sm:hidden"> · {dateLabel}</span>}
                </p>
                <h1 className="truncate text-[26px] font-light leading-tight tracking-tight md:py-1 md:font-['Archivo',_'Outfit',_sans-serif] md:text-[clamp(56px,7vw,112px)] md:font-black md:leading-[0.85] md:tracking-[-0.065em]">
                  {current.label}
                  <span aria-hidden className="ml-[0.04em] hidden h-[0.22em] w-[0.22em] md:inline-block" style={{ background: PAGE_DOT[active] ?? "#9b8cff" }} />
                </h1>
                <p className="sr-only">{current.description}</p>
              </div>
              {isHome && (
                <button
                  onClick={() => document.getElementById("lola")?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="hidden h-12 shrink-0 items-center gap-2 rounded-full border border-[#262626] bg-[#121212] pl-1.5 pr-5 text-sm font-extrabold text-[#f4f4f0] transition-colors hover:bg-[#1b1b1b] md:flex"
                >
                  <img src={logoCoelho} alt="" aria-hidden className="h-9 w-9 object-contain" draggable={false} /> Resumo da Lola
                </button>
              )}
            </div>


            <div className="flex shrink-0 items-center gap-1.5 md:order-2 md:ml-auto md:gap-2">
              <button
                onClick={() => setDrawer(true)}
                aria-label="Abrir painel"
                aria-expanded={drawer}
                className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-acid md:hidden"
              >
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              </button>
              <ModeToggle adaptive locked={locked} onLock={lockToggle} onChill={() => setGlass("chill")} />
              <BgSwitch value={fundo} onChange={setFundo} className="max-md:hidden" />
              <button onClick={openSearch} aria-label="Buscar (Ctrl+K)" title="Buscar (Ctrl+K)" className="relative hidden h-11 w-11 place-items-center rounded-full border border-[#262626] bg-[#121212] text-[#c9c9c4] hover:text-white lg:grid">
                <Search className="h-4 w-4" />
              </button>
              <button onClick={() => setNotifOpen(true)} aria-label={`Notificações${unread ? ` (${unread} não lidas)` : ""}`} className="relative hidden h-11 w-11 place-items-center rounded-full border border-[#262626] bg-[#121212] text-[#c9c9c4] hover:text-white md:grid">
                <Bell className="h-4 w-4" />
                {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#ff4fa3] px-1 text-[10px] font-black text-black ring-2 ring-[#080808]">{unread > 9 ? "9+" : unread}</span>}
              </button>
              <button
                onClick={() => setActive("perfil")}
                aria-label="Abrir meu perfil"
                aria-current={active === "perfil" ? "page" : undefined}
                className="flex items-center gap-2.5 rounded-full bg-white/10 p-0.5 transition-colors md:border md:border-[#262626] md:bg-[#121212] md:p-1 md:hover:bg-[#1b1b1b] lg:pr-3"
              >
                <Avatar user={account} className="h-9 w-9 md:h-8 md:w-8" />
                <span className="hidden text-left leading-tight lg:block">
                  <span className="block text-[10px] font-semibold text-[#8a8a85]">@{account.login}</span>
                  <span className="block max-w-[140px] truncate text-xs font-bold text-[#f4f4f0]">{user.name}</span>
                </span>
              </button>
              <Button variant="dark" onClick={onLogout} title="Sair" className="h-10 w-10 bg-white/10 px-0 md:h-11 md:w-11 md:border md:border-[#262626] md:bg-[#121212] md:hover:bg-[#1b1b1b]">
                <LogOut /> <span className="sr-only">Sair</span>
              </Button>
            </div>
          </header>

          {!online && (
            <div role="status" className="mb-3 flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white animate-in fade-in slide-in-from-top-1">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-acid" />
              <span className="flex-1">
                Sem conexão com a internet.{" "}
                {account.cloud
                  ? "O que você mudar fica guardado nesta tela e é enviado quando a conexão voltar. Não feche o app até lá."
                  : "A conta de teste continua funcionando neste aparelho."}
              </span>
            </div>
          )}

          {storageProblem && (
            <div role="alert" className="mb-3 flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
              <span className="flex-1">{storageProblem}</span>
              <button onClick={() => setStorageProblem("")} className="shrink-0 font-medium underline">
                Entendi
              </button>
            </div>
          )}

          <main key={active} className={cn("conteudo-escuro relative flex-1 rounded-[30px] animate-in fade-in slide-in-from-bottom-2 duration-300", isHome ? "" : "bg-[#0d0d0d] md:border md:border-[#1c1c1c]", isLocked && "min-h-[560px] overflow-hidden")}>
            {/* o conteúdo continua atrás do vidro, só que embaçado e sem interação */}
            <div className={isHome ? "" : "p-3 sm:p-6"} aria-hidden={isLocked || undefined} {...(isLocked ? { inert: "" } : {})}>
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

      {/* ---------- celular: barra de abas inferior (acima do indicador Home) ---------- */}
      <nav aria-label="Menus" className="mobile-tabbar pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(0.5rem,var(--safe-bottom))] pl-[max(0.75rem,var(--safe-left))] pr-[max(0.75rem,var(--safe-right))] md:hidden">
        <div className="pointer-events-auto mx-auto flex h-[var(--tabbar-h)] max-w-xl items-stretch gap-0.5 rounded-[28px] bg-[#070707]/95 p-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.55)] ring-1 ring-white/10 backdrop-blur-xl">
          {VISIBLE_MENUS.map((m) => {
            const on = m.id === active;
            const orb = m.id === "orbital";
            return (
              <button
                key={m.id}
                onClick={() => setActive(m.id)}
                aria-current={on ? "page" : undefined}
                className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[22px] leading-none"
              >
                <span
                  className={cn(
                    "grid h-7 w-12 max-w-full place-items-center rounded-full transition-colors duration-200 [&_svg]:h-[18px] [&_svg]:w-[18px]",
                    m.art ? (on ? "bg-white/10 ring-1 ring-acid" : "") : on ? (orb ? "bg-indigo-500 text-white" : "bg-acid text-ink") : orb ? "text-indigo-300" : "text-white/60"
                  )}
                >
                  {m.art ? <MenuArt src={m.art} className="h-8 w-8" /> : m.icon}
                </span>
                <span className={cn("max-w-full truncate text-[10.5px] tracking-tight", on ? "font-medium text-white" : "text-white/55")}>{m.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        tasks={unified.tasks}
        crm={stefanini3}
        shark={shark}
        menus={VISIBLE_MENUS}
        go={goTo}
        goMenu={(m) => {
          setActive(m);
          setDrawer(false);
        }}
      />
      <LembreteAgua store={jornada} />
      <NotificationCenter open={notifOpen} onClose={() => setNotifOpen(false)} items={notifs} read={notifRead} setRead={markRead} go={goTo} />

      {/* celular/tablet pequeno: o painel detalhado abre como gaveta (fecha com toque fora, Esc ou deslizando para a esquerda) */}
      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Painel">
          <button aria-label="Fechar painel" data-no-press onClick={() => setDrawer(false)} className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200" />
          <div
            onTouchStart={(e) => (swipe.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (swipe.current !== null && e.changedTouches[0].clientX - swipe.current < -70) setDrawer(false);
              swipe.current = null;
            }}
            className="absolute inset-y-0 left-0 flex w-[320px] max-w-[86vw] flex-col gap-3 overflow-y-auto overscroll-contain rounded-r-[30px] bg-[#070707] p-3 pb-[max(0.75rem,var(--safe-bottom))] pl-[max(0.75rem,var(--safe-left))] pt-[max(0.75rem,var(--safe-top))] text-white shadow-2xl animate-in slide-in-from-left duration-300 ease-out [scrollbar-width:none]"
          >
            <div className="flex items-center justify-between px-1 pt-1">
              <img src={logoCoelho} alt="" aria-hidden className="h-9 w-9 object-contain" draggable={false} />
              <BgSwitch value={fundo} onChange={setFundo} className="ml-auto mr-2" />
              <button onClick={() => setDrawer(false)} aria-label="Fechar" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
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

/** ícone ilustrado do menu (vidro 3D, fundo transparente) */
function MenuArt({ src, className }: { src: string; className?: string }) {
  return <img src={src} alt="" aria-hidden draggable={false} className={cn("pointer-events-none select-none object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]", className)} />;
}
