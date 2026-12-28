/**
 * Jornada: água e treinos gamificados (XP, níveis e um herói 16-bit que ganha equipamento).
 * O herói começa sem nada e vai se equipando conforme sobe de nível.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, Droplet, Dumbbell, Lock, Minus, Plus, Swords, Trash2, Trophy, Undo2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersisted } from "@/lib/storage";
import { BentoTitle, GRADIENTE } from "@/components/bento";
import { DEFAULT_CONFIG, EQUIP, TREINO_LABEL, XP, XP_POR_NIVEL, aguaPorDia, calcXp, dayOf, equipados, nivel, sequencia, ymd, type Gole, type JornadaConfig, type Treino, type TreinoTipo } from "./logic";

const ROSA = "#ff4fa3";
const ROSA2 = "#ff9ccf";

/* ======================= estado ======================= */
export function useJornadaStore() {
  const [goles, setGoles] = usePersisted<Gole[]>("jornada:agua", []);
  const [treinos, setTreinos] = usePersisted<Treino[]>("jornada:treinos", []);
  const [cfg, setCfg] = usePersisted<JornadaConfig>("jornada:config", DEFAULT_CONFIG);
  const [visto, setVisto] = usePersisted<number>("jornada:nivel-visto", 1);
  const config = { ...DEFAULT_CONFIG, ...cfg };
  const xp = useMemo(() => calcXp(goles, treinos, config), [goles, treinos, config.copoMl, config.metaMl]); // eslint-disable-line react-hooks/exhaustive-deps
  const hoje = ymd();
  const aguaHoje = goles.filter((g) => dayOf(g.at) === hoje).reduce((s, g) => s + g.ml, 0);
  const beber = (ml: number) => setGoles((l) => [...l, { id: Date.now(), at: new Date().toISOString(), ml }]);
  const desfazerGole = () =>
    setGoles((l) => {
      const i = [...l].reverse().findIndex((g) => dayOf(g.at) === hoje);
      if (i < 0) return l;
      const idx = l.length - 1 - i;
      return [...l.slice(0, idx), ...l.slice(idx + 1)];
    });
  const treinar = (tipo: TreinoTipo, min?: number, nota?: string) => setTreinos((l) => [...l, { id: Date.now(), date: hoje, at: new Date().toISOString(), tipo, ...(min ? { min } : {}), ...(nota ? { nota } : {}) }]);
  const removerTreino = (id: number) => setTreinos((l) => l.filter((t) => t.id !== id));
  return { goles, treinos, cfg: config, setCfg, xp, aguaHoje, beber, desfazerGole, treinar, removerTreino, visto, setVisto };
}
export type JornadaStore = ReturnType<typeof useJornadaStore>;

/* ======================= herói 16-bit ======================= */
const HW = 40;
const HH = 56;
function drawHeroi(g: CanvasRenderingContext2D, t: number, eq: Set<string>) {
  const p = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  g.clearRect(0, 0, HW, HH);
  const b = Math.sin(t / 500) > 0 ? 0 : 1; // respiração
  const K = "#1a0b16";
  const PELE = "#f0c39a";
  const PELE2 = "#d9a47c";
  const cx = 20;
  /* aura (nível 15) */
  if (eq.has("coroa")) {
    g.globalAlpha = 0.25 + 0.15 * Math.sin(t / 300);
    p(cx - 15, 8, 30, 46, ROSA);
    g.globalAlpha = 1;
  }
  /* capa atrás */
  if (eq.has("capa")) {
    p(cx - 9, 19 + b, 18, 28, K);
    p(cx - 8, 20 + b, 16, 27, "#7b1f55");
    p(cx - 8, 20 + b, 5, 27, "#9b2f6e");
  }
  /* pernas */
  p(cx - 6, 36, 5, 15, K);
  p(cx + 1, 36, 5, 15, K);
  p(cx - 5, 36, 3, 14, PELE);
  p(cx + 2, 36, 3, 14, PELE);
  p(cx - 3, 36, 1, 14, PELE2);
  p(cx + 4, 36, 1, 14, PELE2);
  if (eq.has("calca")) {
    p(cx - 6, 35, 12, 12, K);
    p(cx - 5, 35, 4, 11, "#3a2a55");
    p(cx + 1, 35, 4, 11, "#3a2a55");
  }
  /* pés / botas */
  if (eq.has("botas")) {
    p(cx - 7, 47, 6, 5, K);
    p(cx + 1, 47, 6, 5, K);
    p(cx - 6, 47, 4, 4, "#6b4426");
    p(cx + 2, 47, 4, 4, "#6b4426");
    p(cx - 6, 47, 4, 1, "#8a5a34");
    p(cx + 2, 47, 4, 1, "#8a5a34");
  } else {
    p(cx - 6, 50, 5, 2, K);
    p(cx + 1, 50, 5, 2, K);
  }
  /* tronco (sem roupa: forma simples, sem detalhes) */
  p(cx - 7, 20 + b, 14, 17 - b, K);
  p(cx - 6, 21 + b, 12, 15 - b, PELE);
  p(cx + 3, 21 + b, 3, 15 - b, PELE2);
  if (eq.has("tunica")) {
    p(cx - 7, 20 + b, 14, 18 - b, K);
    p(cx - 6, 21 + b, 12, 16 - b, "#5b2a8a");
    p(cx - 6, 21 + b, 4, 16 - b, "#7b3fbf");
  }
  if (eq.has("armadura")) {
    p(cx - 8, 20 + b, 16, 15 - b, K);
    p(cx - 7, 21 + b, 14, 13 - b, "#b9b4c9");
    p(cx - 7, 21 + b, 14, 2, "#e4e0ee");
    p(cx - 1, 23 + b, 2, 9, ROSA);
    p(cx - 10, 19 + b, 5, 4, "#e4e0ee"); // ombreiras
    p(cx + 5, 19 + b, 5, 4, "#e4e0ee");
  }
  if (eq.has("cinto")) p(cx - 7, 33, 14, 2, ROSA);
  /* braços */
  const armY = 21 + b;
  p(cx - 10, armY, 4, 13, K);
  p(cx + 6, armY, 4, 13, K);
  p(cx - 9, armY + 1, 2, 11, eq.has("tunica") || eq.has("armadura") ? "#7b3fbf" : PELE);
  p(cx + 7, armY + 1, 2, 11, eq.has("tunica") || eq.has("armadura") ? "#5b2a8a" : PELE2);
  /* mãos / luvas */
  const mao = eq.has("luvas") ? ROSA : PELE;
  p(cx - 10, armY + 12, 4, 3, K);
  p(cx + 6, armY + 12, 4, 3, K);
  p(cx - 9, armY + 12, 2, 2, mao);
  p(cx + 7, armY + 12, 2, 2, mao);
  /* escudo (mão esquerda) */
  if (eq.has("escudo")) {
    p(cx - 16, armY + 4, 9, 12, K);
    p(cx - 15, armY + 5, 7, 10, "#3a2a55");
    p(cx - 12, armY + 6, 1, 8, ROSA);
    p(cx - 14, armY + 9, 5, 1, ROSA);
  }
  /* cajado (mão direita) */
  if (eq.has("cajado")) {
    p(cx + 8, 6, 2, 46, K);
    p(cx + 8, 8, 1, 43, "#8a5a34");
    const pulse = Math.sin(t / 250) > 0 ? 1 : 0;
    g.globalAlpha = 0.35;
    p(cx + 4 - pulse, 1 - pulse, 10 + pulse * 2, 10 + pulse * 2, ROSA);
    g.globalAlpha = 1;
    p(cx + 6, 3, 6, 6, K);
    p(cx + 7, 4, 4, 4, ROSA);
    p(cx + 7, 4, 1, 1, "#ffffff");
  }
  /* cabeça */
  const hy = 9 + b;
  p(cx - 6, hy, 12, 11, K);
  p(cx - 5, hy + 1, 10, 9, PELE);
  p(cx + 3, hy + 1, 2, 9, PELE2);
  const pisca = t % 3600 < 140;
  p(cx - 3, hy + 5, 2, pisca ? 1 : 2, K);
  p(cx + 1, hy + 5, 2, pisca ? 1 : 2, K);
  p(cx - 5, hy, 10, 2, "#3a2418"); // cabelo
  if (eq.has("faixa") && !eq.has("elmo")) {
    p(cx - 6, hy + 2, 12, 2, ROSA);
    p(cx + 6, hy + 3 + (Math.sin(t / 200) > 0 ? 0 : 1), 3, 1, ROSA);
  }
  if (eq.has("elmo")) {
    p(cx - 7, hy - 2, 14, 7, K);
    p(cx - 6, hy - 1, 12, 5, "#b9b4c9");
    p(cx - 6, hy - 1, 12, 1, "#e4e0ee");
    p(cx - 1, hy - 5, 2, 4, ROSA); // penacho
  }
  if (eq.has("coroa")) {
    p(cx - 5, hy - 5, 10, 3, "#ffd84d");
    p(cx - 5, hy - 7, 2, 2, "#ffd84d");
    p(cx - 1, hy - 7, 2, 2, "#ffd84d");
    p(cx + 3, hy - 7, 2, 2, "#ffd84d");
    p(cx - 1, hy - 4, 2, 1, ROSA);
  }
}
export function Heroi({ nivelN, className }: { nivelN: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    const eq = equipados(nivelN);
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 66) return;
      last = now;
      drawHeroi(g, now, eq);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [nivelN]);
  return <canvas ref={ref} width={HW} height={HH} className={cn("[image-rendering:pixelated]", className)} role="img" aria-label={`Herói no nível ${nivelN}`} />;
}

/* ======================= lembrete de água (vale em qualquer tela, com o Olimpo aberto) ======================= */
export function LembreteAgua({ store }: { store: JornadaStore }) {
  const { cfg, goles, beber } = store;
  const [show, setShow] = useState(false);
  const [adiado, setAdiado] = usePersisted<number>("jornada:lembrete-adiado", 0);
  useEffect(() => {
    if (!cfg.lembrete) return;
    const check = () => {
      const now = new Date();
      const h = now.getHours();
      if (h < cfg.de || h >= cfg.ate) return;
      const ultimo = goles.length ? new Date(goles[goles.length - 1].at).getTime() : 0;
      const base = Math.max(ultimo, adiado);
      if (Date.now() - base < cfg.intervaloMin * 60000) return;
      setShow((was) => {
        if (!was && typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) {
          try {
            new Notification("Hora de beber água", { body: `Toma um copo (${cfg.copoMl} ml) e ganha +${XP.copo} XP.`, icon: "/icons/icon-192.png", tag: "olimpo-agua" });
          } catch {
            /* alguns navegadores só notificam pelo service worker */
          }
        }
        return true;
      });
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
  }, [cfg.lembrete, cfg.intervaloMin, cfg.de, cfg.ate, cfg.copoMl, goles, adiado]);
  if (!show) return null;
  return (
    <div role="alert" className="fixed bottom-24 right-4 z-[70] w-[min(92vw,320px)] rounded-[6px] border-2 border-[#ff4fa3] bg-[#140a1c] p-3 text-[#f4f4f0] shadow-[4px_4px_0_#000] animate-in fade-in slide-in-from-bottom-2 md:bottom-6">
      <p className="flex items-center gap-2 font-mono text-[11px] font-black uppercase tracking-[0.14em] text-[#ff9ccf]">
        <Droplet className="h-4 w-4 text-[#ff4fa3]" /> Hora de beber água
      </p>
      <p className="mt-1 text-sm text-[#c9c9c4]">Um copo agora vale +{XP.copo} XP para o seu herói.</p>
      <div className="mt-2.5 flex gap-2">
        <button
          onClick={() => {
            beber(cfg.copoMl);
            setShow(false);
          }}
          className="flex-1 rounded-full px-3 py-2 text-sm font-extrabold text-[#000]"
          style={{ background: GRADIENTE }}
        >
          + {cfg.copoMl} ml
        </button>
        <button
          onClick={() => {
            setAdiado(Date.now());
            setShow(false);
          }}
          className="rounded-full border border-[#333] px-3 py-2 text-sm font-bold text-[#c9c9c4] hover:text-white"
        >
          Depois
        </button>
      </div>
    </div>
  );
}

/* ======================= tela ======================= */
const card = "bn-card p-4 sm:p-5";
export function Jornada({ store }: { store: JornadaStore }) {
  const { cfg, setCfg, xp, aguaHoje, beber, desfazerGole, treinar, treinos, removerTreino, goles, visto, setVisto } = store;
  const lv = nivel(xp.total);
  const eq = equipados(lv.n);
  const proximo = EQUIP.find((e) => e.nivel > lv.n);
  const pctAgua = Math.min(100, (aguaHoje / cfg.metaMl) * 100);
  const hoje = ymd();
  const treinosHoje = treinos.filter((t) => t.date === hoje);
  const porDia = aguaPorDia(goles);
  const dias7 = [...Array(7)].map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const k = ymd(d);
    return { k, d, ml: porDia.get(k) ?? 0, treinos: treinos.filter((t) => t.date === k).length };
  });
  const seqAgua = sequencia(new Set([...porDia].filter(([, ml]) => ml >= cfg.metaMl).map(([k]) => k)));
  const seqTreino = sequencia(new Set(treinos.map((t) => t.date)));
  const semana = treinos.filter((t) => t.date >= dias7[0].k).length;
  const [ganho, setGanho] = useState<string | null>(null);
  /* subiu de nível: comemora uma vez e mostra o que ganhou */
  useEffect(() => {
    if (lv.n > visto) {
      const novos = EQUIP.filter((e) => e.nivel > visto && e.nivel <= lv.n).map((e) => e.nome);
      setGanho(`Nível ${lv.n}!${novos.length ? ` Ganhou: ${novos.join(", ")}.` : ""}`);
      setVisto(lv.n);
    }
  }, [lv.n, visto, setVisto]);
  const [notif, setNotif] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const [min, setMin] = useState("");

  return (
    <div className="space-y-4">
      {ganho && (
        <div role="status" className="flex items-center gap-3 rounded-[6px] border-2 border-[#ff4fa3] bg-[#1d0c1a] px-4 py-3 font-mono text-sm font-black uppercase tracking-[0.1em] text-[#ffd1ea] shadow-[4px_4px_0_#000] animate-in zoom-in-95">
          <Trophy className="h-5 w-5 text-[#ff4fa3]" /> {ganho}
          <button onClick={() => setGanho(null)} className="ml-auto text-xs text-[#8a8a85] hover:text-white">
            ok
          </button>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-3.5">
        {/* herói */}
        <section className={cn(card, "flex flex-col bg-[radial-gradient(circle_at_50%_45%,rgba(255,79,163,0.22),transparent_60%)]")} aria-label="Seu herói">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="bn-label text-[#ff9ccf]">Herói</p>
              <p className="bn-title mt-1 text-[clamp(40px,5vw,64px)] leading-none">
                Nv. <span style={{ color: ROSA }}>{lv.n}</span>
              </p>
            </div>
            <p className="text-right font-mono text-xs font-bold text-[#8a8a85]">
              <span className="block text-lg font-black text-[#f4f4f0]">{xp.total}</span>
              XP total
            </p>
          </div>
          <div className="my-3 grid flex-1 place-items-center rounded-[8px] bg-[#0b0710] py-3" style={{ backgroundImage: "linear-gradient(#170d22 50%, #0b0710 50%)", backgroundSize: "100% 8px" }}>
            <Heroi nivelN={lv.n} className="h-[220px] w-auto sm:h-[260px]" />
          </div>
          <div className="relative h-9 rounded-[4px] border-2 border-[#000] bg-[#1e1e1e] shadow-[3px_3px_0_#000]" role="img" aria-label={`${lv.atual} de ${lv.prox} XP para o próximo nível`}>
            <i className="absolute inset-y-0 left-0" style={{ width: `${Math.max(4, lv.pct)}%`, background: GRADIENTE }} />
            <span className="absolute inset-0 grid place-items-center font-mono text-xs font-black text-[#fff]">
              {lv.atual}/{lv.prox} XP
            </span>
          </div>
          <p className="mt-2 text-[13px] font-semibold text-[#8a8a85]">
            {proximo ? (
              <>
                Próximo equipamento no nível <b className="text-[#ff9ccf]">{proximo.nivel}</b>: {proximo.nome}
              </>
            ) : (
              "Todos os equipamentos conquistados."
            )}
          </p>
        </section>

        <div className="grid gap-3 sm:grid-cols-2 md:gap-3.5">
          {/* água */}
          <section className={cn(card, "sm:col-span-2")} aria-label="Água de hoje">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="bn-label flex items-center gap-1.5 text-[#ff9ccf]">
                  <Droplet className="h-3.5 w-3.5" /> Água hoje
                </p>
                <p className="bn-title mt-1 text-[clamp(36px,4.5vw,56px)] leading-none">
                  {(aguaHoje / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}
                  <span className="text-[0.45em] text-[#8a8a85]"> / {(cfg.metaMl / 1000).toLocaleString("pt-BR")} L</span>
                </p>
              </div>
              <p className="font-mono text-xs font-bold text-[#8a8a85]">
                +{XP.copo} XP por copo · +{XP.metaAgua} ao bater a meta
              </p>
            </div>
            {/* copos em pixel */}
            <div className="mt-3 flex flex-wrap gap-1.5" aria-hidden>
              {[...Array(Math.ceil(cfg.metaMl / cfg.copoMl))].map((_, i) => {
                const cheio = (i + 1) * cfg.copoMl <= aguaHoje;
                return (
                  <span key={i} className={cn("relative h-9 w-7 rounded-b-[4px] border-2 border-[#000] shadow-[2px_2px_0_#000]", cheio ? "bg-[#ff4fa3]" : "bg-[#1e1e1e]")}>
                    {cheio && <i className="absolute left-1 top-1 h-1 w-1 bg-white/80" />}
                  </span>
                );
              })}
            </div>
            <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-[#1e1e1e]">
              <i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pctAgua}%`, background: GRADIENTE }} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[cfg.copoMl, 500].map((ml) => (
                <button key={ml} onClick={() => beber(ml)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-extrabold text-[#000]" style={{ background: GRADIENTE }}>
                  <Plus className="h-4 w-4" /> {ml} ml
                </button>
              ))}
              <button onClick={desfazerGole} disabled={!aguaHoje} className="inline-flex items-center gap-1.5 rounded-full border border-[#333] px-3 py-2 text-sm font-bold text-[#c9c9c4] hover:text-white disabled:opacity-40">
                <Undo2 className="h-4 w-4" /> Desfazer
              </button>
            </div>
          </section>

          {/* treino */}
          <section className={card} aria-label="Treino">
            <p className="bn-label flex items-center gap-1.5 text-[#ff9ccf]">
              <Swords className="h-3.5 w-3.5" /> Treino concluído
            </p>
            <p className="mt-1 text-[13px] text-[#8a8a85]">+{XP.treino} XP por treino</p>
            <div className="mt-3 grid gap-2">
              {(["jiujitsu", "academia"] as TreinoTipo[]).map((tp) => (
                <button key={tp} onClick={() => treinar(tp, Number(min) || undefined)} className="flex items-center gap-2 rounded-[6px] border-2 border-[#000] bg-[#ff4fa3] px-3 py-2.5 text-left text-sm font-black text-[#000] shadow-[3px_3px_0_#000] transition-transform active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">
                  {tp === "jiujitsu" ? <Swords className="h-4 w-4" /> : <Dumbbell className="h-4 w-4" />} {TREINO_LABEL[tp]}
                  <span className="ml-auto font-mono text-xs">+{XP.treino}</span>
                </button>
              ))}
              <label className="flex items-center gap-2 text-xs text-[#8a8a85]">
                Minutos (opcional)
                <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="h-8 w-16 rounded-full border border-[#333] bg-[#121212] px-3 text-sm text-white" />
              </label>
            </div>
            {treinosHoje.length > 0 && <p className="mt-2 text-xs font-bold text-[#ff9ccf]">Hoje: {treinosHoje.map((t) => TREINO_LABEL[t.tipo]).join(", ")}</p>}
          </section>

          {/* sequências */}
          <section className={cn(card, "flex flex-col justify-between")} aria-label="Sequências">
            <p className="bn-label text-[#ff9ccf]">Sequências</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <p className="bn-title text-[44px] leading-none" style={{ color: ROSA }}>
                  {seqAgua}
                </p>
                <p className="text-xs font-semibold text-[#8a8a85]">dias batendo a meta de água</p>
              </div>
              <div>
                <p className="bn-title text-[44px] leading-none text-[#f4f4f0]">{seqTreino}</p>
                <p className="text-xs font-semibold text-[#8a8a85]">dias seguidos com treino</p>
              </div>
            </div>
            <p className="mt-3 text-xs font-bold text-[#c9c9c4]">{semana} treino(s) nos últimos 7 dias</p>
          </section>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 md:gap-3.5">
        {/* equipamentos */}
        <section className={card} aria-label="Equipamentos">
          <BentoTitle color={ROSA}>Equipamentos</BentoTitle>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {EQUIP.map((e) => {
              const ok = eq.has(e.id);
              return (
                <li key={e.id} className={cn("rounded-[6px] border-2 px-3 py-2 shadow-[3px_3px_0_#000]", ok ? "border-[#000] bg-[#ff9ccf] text-[#000]" : "border-[#262626] bg-[#121212] text-[#5c5c58]")}>
                  <p className="font-mono text-[10px] font-black uppercase tracking-[0.12em]">Nv. {e.nivel}</p>
                  <p className="flex items-center gap-1 text-sm font-extrabold">
                    {!ok && <Lock className="h-3 w-3" />} {e.nome}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-[#8a8a85]">
            {XP_POR_NIVEL} XP por nível. Água: {xp.agua + xp.bonus} XP · Treinos: {xp.treino} XP.
          </p>
        </section>

        {/* últimos 7 dias */}
        <section className={card} aria-label="Últimos 7 dias">
          <BentoTitle color={ROSA}>Últimos 7 dias</BentoTitle>
          <div className="mt-4 flex h-[170px] gap-2">
            {dias7.map((d) => (
              <div key={d.k} className="flex h-full flex-1 flex-col items-center gap-1">
                <span className="font-mono text-[10px] text-[#8a8a85]">{d.ml ? `${(d.ml / 1000).toFixed(1)}L` : ""}</span>
                <div className="relative w-full flex-1">
                  <i className="absolute inset-x-0 bottom-0 rounded-t-[3px] border-2 border-[#000]" style={{ height: `${Math.max(d.ml ? 6 : 2, Math.min(100, (d.ml / cfg.metaMl) * 100))}%`, background: d.ml >= cfg.metaMl ? ROSA : d.ml ? ROSA2 : "#1e1e1e" }} />
                  <i className="absolute inset-x-0 border-t border-dashed border-[#ff4fa3]/50" style={{ bottom: "100%" }} />
                </div>
                <span className="text-[11px] font-bold text-[#c9c9c4]">{d.d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span>
                <span className="flex h-3 items-center gap-0.5" title={d.treinos ? `${d.treinos} treino(s)` : undefined}>
                  {[...Array(Math.min(3, d.treinos))].map((_, i) => (
                    <i key={i} className="h-2 w-2 border border-[#000] bg-[#ff4fa3]" />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {[...treinos].reverse().slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center gap-2 rounded-xl bg-[#1a1a1a] px-3 py-2 text-sm">
                <span className="font-bold text-[#f4f4f0]">{TREINO_LABEL[t.tipo]}</span>
                <span className="text-xs text-[#8a8a85]">
                  {new Date(t.date + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                  {t.min ? ` · ${t.min} min` : ""}
                </span>
                <span className="ml-auto font-mono text-xs font-black text-[#ff4fa3]">+{XP.treino}</span>
                <button aria-label={`Apagar treino de ${t.date}`} onClick={() => window.confirm("Apagar este treino? O XP dele sai do total.") && removerTreino(t.id)} className="text-[#5c5c58] hover:text-white">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {!treinos.length && <li className="text-sm text-[#8a8a85]">Nenhum treino registrado ainda.</li>}
          </ul>
        </section>
      </div>

      {/* lembrete e metas */}
      <section className={card} aria-label="Lembrete de água">
        <BentoTitle color={ROSA}>Lembrete e metas</BentoTitle>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-[#c9c9c4]">
          <button onClick={() => setCfg({ ...cfg, lembrete: !cfg.lembrete })} className={cn("inline-flex items-center gap-2 rounded-full px-4 py-2 font-extrabold", cfg.lembrete ? "bg-[#ff4fa3] text-[#000]" : "border border-[#333] text-[#c9c9c4]")}>
            {cfg.lembrete ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />} Lembrete {cfg.lembrete ? "ligado" : "desligado"}
          </button>
          <Stepper label="A cada" value={cfg.intervaloMin} unit="min" step={15} min={15} max={240} onChange={(v) => setCfg({ ...cfg, intervaloMin: v })} />
          <Stepper label="Das" value={cfg.de} unit="h" step={1} min={0} max={cfg.ate - 1} onChange={(v) => setCfg({ ...cfg, de: v })} />
          <Stepper label="Até" value={cfg.ate} unit="h" step={1} min={cfg.de + 1} max={24} onChange={(v) => setCfg({ ...cfg, ate: v })} />
          <Stepper label="Meta" value={cfg.metaMl} unit="ml" step={250} min={500} max={6000} onChange={(v) => setCfg({ ...cfg, metaMl: v })} />
          <Stepper label="Copo" value={cfg.copoMl} unit="ml" step={50} min={100} max={1000} onChange={(v) => setCfg({ ...cfg, copoMl: v })} />
          {notif === "default" && (
            <button onClick={() => Notification.requestPermission().then(setNotif)} className="rounded-full border border-[#ff4fa3] px-4 py-2 font-bold text-[#ff9ccf]">
              Permitir notificações
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-[#8a8a85]">
          O lembrete aparece em qualquer tela do Olimpo enquanto ele estiver aberto (e vira notificação do sistema se a aba estiver em segundo plano e você permitir). Com o Olimpo fechado, o navegador não deixa avisar.
        </p>
      </section>
    </div>
  );
}

function Stepper({ label, value, unit, step, min, max, onChange }: { label: string; value: number; unit: string; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-xs font-semibold text-[#8a8a85]">{label}</span>
      <button aria-label={`Diminuir ${label}`} onClick={() => onChange(Math.max(min, value - step))} className="grid h-7 w-7 place-items-center rounded-full border border-[#333] hover:text-white">
        <Minus className="h-3 w-3" />
      </button>
      <span className="min-w-[56px] text-center font-mono text-sm font-black text-[#f4f4f0]">
        {value} {unit}
      </span>
      <button aria-label={`Aumentar ${label}`} onClick={() => onChange(Math.min(max, value + step))} className="grid h-7 w-7 place-items-center rounded-full border border-[#333] hover:text-white">
        <Plus className="h-3 w-3" />
      </button>
    </span>
  );
}
