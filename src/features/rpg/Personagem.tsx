/**
 * Personagem RPG 16-bit: mesma fonte de XP em Metas, Jornada e Home.
 * Nv. 1–4: recruta sem classe. Nv. 5: escolhe a classe (pode trocar depois sem perder XP).
 * Estágios nos níveis 5, 10 e 20 usam o sprite completo; entre estágios os itens do próximo
 * estágio vão sendo liberados peça a peça (mostrados como inventário, porque as peças vêm em
 * tamanho de ícone, não na grade do sprite).
 */
import { useEffect, useState, type ReactNode } from "react";
import { Eye, Lock, Settings2, Sparkles, X } from "lucide-react";
import { BN, GRADIENTE } from "@/components/bento";
import { cn } from "@/lib/utils";
import {
  CLASSES,
  DEFAULT_PERSONAGEM,
  ESTAGIOS,
  NIVEL_CLASSE,
  RECRUTA_SPRITE,
  SLOT_NOME,
  classeById,
  img,
  itensDe,

  progressoItens,
  xpParaNivel,
  type Classe,
  type Personagem,
  type XpOlimpo,
} from "./data";

const PIXEL = { imageRendering: "pixelated" as const };
const RARIDADE: Record<string, string> = { Treino: "#8a8a85", Inicial: BN.verde, Veterano: BN.lilas, Lendário: BN.rosa };

export function PixelImg({ src, alt, size, className }: { src: string; alt: string; size: number; className?: string }) {
  return <img src={img(src)} alt={alt} width={size} height={size} loading="lazy" decoding="async" draggable={false} style={PIXEL} className={cn("select-none object-contain", className)} />;
}

function Palco({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative grid place-items-center overflow-hidden rounded-[22px]", className)} style={{ backgroundImage: "radial-gradient(circle at 50% 70%, rgba(255,79,163,0.28), transparent 60%), linear-gradient(#170d22 50%, #0b0710 50%)", backgroundSize: "100% 100%, 100% 8px" }}>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[18%] bg-[#0b0710]" style={{ boxShadow: "inset 0 2px 0 #2a1a3a" }} />
      {children}
    </div>
  );
}

/** o que mostrar para um nível e uma classe (também usado pela prévia) */
function visual(classe: Classe | undefined, nivel: number) {
  if (!classe || nivel < NIVEL_CLASSE) return { sprite: RECRUTA_SPRITE, titulo: "Recruta", raridade: "Treino", mascote: null as Classe["mascote"] | null };
  const est = [...classe.estagios].reverse().find((e) => e.nivel <= nivel) ?? classe.estagios[0];
  return { sprite: est.sprite, titulo: est.titulo, raridade: est.raridade, mascote: classe.mascote };
}

/* ======================= card grande (Metas) ======================= */
export function PersonagemPainel({ xp }: { xp: XpOlimpo }) {
  const { lv, classe, personagem: p, setPersonagem } = xp;
  const [escolher, setEscolher] = useState(false);
  const [config, setConfig] = useState(false);
  const [previa, setPrevia] = useState<{ classeId: string; nivel: number } | null>(null);
  const precisaEscolher = lv.n >= NIVEL_CLASSE && !classe;
  /* ao chegar no nível 5 sem classe, a escolha abre uma vez por visita */
  useEffect(() => {
    if (precisaEscolher && !sessionStorage.getItem("olimpo:rpg:escolha-vista")) {
      sessionStorage.setItem("olimpo:rpg:escolha-vista", "1");
      setEscolher(true);
    }
  }, [precisaEscolher]);

  const v = visual(classe, lv.n);
  const prog = progressoItens(classe, xp.total, p.fator);
  const proxEstagio = ESTAGIOS.find((e) => e > lv.n);
  const xpProxEstagio = proxEstagio ? xpParaNivel(proxEstagio, p.fator) - xp.total : 0;
  const atuais = prog ? itensDe(prog.atual) : [];

  return (
    <section className="space-y-3" aria-label="Personagem" data-testid="personagem">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="bn-card flex flex-col p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#ff9ccf]">{classe ? classe.nome : "Sem classe"}</p>
              <p className="bn-title mt-1 text-[clamp(40px,5vw,64px)] leading-none text-[#f4f4f0]">
                Nv. <span style={{ color: BN.rosa }}>{lv.n}</span>
              </p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setPrevia({ classeId: classe?.id ?? CLASSES[0].id, nivel: 5 })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#262626] px-3 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#c9c9c4] hover:text-[#f4f4f0]">
                <Eye size={14} /> Prévia
              </button>
              <button type="button" onClick={() => setConfig(true)} aria-label="Configurações do personagem" className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#262626] text-[#c9c9c4] hover:text-[#f4f4f0]">
                <Settings2 size={15} />
              </button>
            </div>
          </div>
          <Palco className="my-3 min-h-[280px] flex-1">
            <div className="relative z-10 flex items-end gap-1 pb-3">
              <PixelImg src={v.sprite} alt={`${classe?.nome ?? "Recruta"} nível ${lv.n}`} size={256} className="h-[230px] w-[230px] sm:h-[256px] sm:w-[256px]" />
              {v.mascote && <PixelImg src={v.mascote.sprite} alt={v.mascote.nome} size={128} className="-ml-10 h-[104px] w-[104px] animate-[bounce_2.4s_ease-in-out_infinite] sm:h-[128px] sm:w-[128px]" />}
            </div>
          </Palco>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#000]" style={{ background: RARIDADE[v.raridade] ?? BN.rosa }}>
              {v.raridade}
            </span>
            <span className="text-lg font-black text-[#f4f4f0]">{v.titulo}</span>
            {v.mascote && <span className="text-xs font-bold text-[#8a8a85]">· com {v.mascote.nome}</span>}
          </div>
          <div className="relative mt-3 h-9 overflow-hidden rounded-full bg-[#1e1e1e]" role="img" aria-label={`${lv.atual} de ${lv.passo} XP para o nível ${lv.n + 1}`}>
            <i className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(4, lv.pct)}%`, background: GRADIENTE }} />
            <span className="absolute inset-0 grid place-items-center text-xs font-black text-[#fff]">
              {lv.atual}/{lv.passo} XP · faltam {lv.falta}
            </span>
          </div>
          <p className="mt-2 text-[13px] font-semibold text-[#8a8a85]">
            {precisaEscolher ? (
              <button type="button" onClick={() => setEscolher(true)} className="font-extrabold text-[#ff9ccf] underline">
                Nível 5 alcançado: escolha sua classe
              </button>
            ) : lv.n < NIVEL_CLASSE ? (
              <>A escolha de classe abre no <b className="text-[#ff9ccf]">nível 5</b> (faltam {xpParaNivel(NIVEL_CLASSE, p.fator) - xp.total} XP).</>
            ) : proxEstagio ? (
              <>Próxima evolução no <b className="text-[#ff9ccf]">nível {proxEstagio}</b> (faltam {xpProxEstagio} XP).</>
            ) : (
              "Estágio lendário alcançado."
            )}
          </p>
        </div>

        <div className="grid content-start gap-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["XP total", xp.total],
              ["Jornada", xp.partes.jornada],
              ["Hábitos", xp.partes.habitos],
              ["Check-ins", xp.partes.checkins],
              ["Ações", xp.partes.acoes],
              ["Experiências", xp.partes.experiencias],
              ["Provas", xp.partes.provas],
              ["Plano do mês", xp.partes.plano],
            ].map(([l, n], i) => (
              <div key={l} className={cn("rounded-2xl p-3", i === 0 ? "text-[#000]" : "border border-[#262626] bg-[#0d0d0d]")} style={i === 0 ? { background: GRADIENTE } : undefined}>
                <p className={cn("text-[10px] font-extrabold uppercase tracking-[0.12em]", i === 0 ? "text-[#000]/70" : "text-[#8a8a85]")}>{l}</p>
                <p className="bn-title mt-1 text-[24px]">{n}</p>
              </div>
            ))}
          </div>

          <div className="bn-card p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">{classe ? `Equipamento · ${v.titulo}` : "Equipamento"}</p>
            {!classe ? (
              <p className="mt-2 text-sm font-semibold text-[#8a8a85]">O recruta treina com o básico. Os itens de cada classe aparecem aqui depois da escolha no nível 5.</p>
            ) : (
              <>
                <Inventario itens={atuais.map((x) => ({ ...x, ok: true }))} />
                {prog?.prox && (
                  <>
                    <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">
                      Rumo a {prog.prox.titulo} (nível {prog.prox.nivel}) · {prog.liberados.length}/{prog.liberados.length + prog.travados.length} peças
                    </p>
                    <Inventario itens={[...prog.liberados.map((x) => ({ ...x, ok: true })), ...prog.travados.map((x) => ({ ...x, ok: false }))]} />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {escolher && <EscolhaClasse atual={p.classeId} onClose={() => setEscolher(false)} onEscolher={(id) => { setPersonagem((x) => ({ ...x, classeId: id })); setEscolher(false); }} />}
      {config && <Config p={p} xp={xp} onClose={() => setConfig(false)} onTrocar={() => { setConfig(false); setEscolher(true); }} set={setPersonagem} />}
      {previa && <Previa estado={previa} set={setPrevia} />}
    </section>
  );
}

function Inventario({ itens }: { itens: { slot: keyof typeof SLOT_NOME; src: string; ok: boolean }[] }) {
  return (
    <ul className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7">
      {itens.map((it) => (
        <li key={it.src} className={cn("flex flex-col items-center gap-1 rounded-2xl border p-2", it.ok ? "border-[#3a2440] bg-[#1d0c1a]" : "border-[#262626] bg-[#0d0d0d]")} title={SLOT_NOME[it.slot]}>
          <span className="relative grid h-12 w-12 place-items-center">
            <PixelImg src={it.src} alt={SLOT_NOME[it.slot]} size={48} className={cn("h-12 w-12", !it.ok && "opacity-25 brightness-0 invert-[.2]")} />
            {!it.ok && <Lock className="absolute h-4 w-4 text-[#8a8a85]" />}
          </span>
          <span className={cn("text-[9px] font-extrabold uppercase tracking-[0.08em]", it.ok ? "text-[#ffd1ea]" : "text-[#5a5a56]")}>{SLOT_NOME[it.slot]}</span>
        </li>
      ))}
    </ul>
  );
}

/* ======================= escolha de classe ======================= */
function Modal({ titulo, onClose, children, wide }: { titulo: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#000]/75 p-3" role="dialog" aria-modal="true" aria-label={titulo} onClick={onClose}>
      <div className={cn("max-h-[92dvh] w-full overflow-y-auto rounded-[28px] border border-[#262626] bg-[#0f0f0f] p-4 sm:p-6", wide ? "max-w-5xl" : "max-w-lg")} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="bn-title text-[clamp(26px,3.4vw,40px)] text-[#f4f4f0]">{titulo}</h3>
          <button type="button" onClick={onClose} aria-label="Fechar" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#262626] text-[#c9c9c4]">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EscolhaClasse({ atual, onClose, onEscolher }: { atual: string | null; onClose: () => void; onEscolher: (id: string) => void }) {
  return (
    <Modal titulo="Escolha sua classe" onClose={onClose} wide>
      <p className="mb-4 text-sm font-semibold text-[#8a8a85]">Seu XP e nível continuam iguais. Dá para trocar depois nas configurações do personagem.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {CLASSES.map((c) => {
          const e5 = c.estagios.find((e) => e.nivel === 5) ?? c.estagios[1];
          const on = c.id === atual;
          return (
            <button key={c.id} type="button" onClick={() => onEscolher(c.id)} className={cn("group flex flex-col items-center rounded-[22px] border p-2 pb-3 text-center transition-transform hover:-translate-y-0.5", on ? "border-[#ff4fa3] bg-[#1d0c1a]" : "border-[#262626] bg-[#121212] hover:border-[#ff9ccf]")} aria-pressed={on} aria-label={`Classe ${c.nome}`}>
              <Palco className="h-[120px] w-full">
                <div className="relative z-10 flex items-end">
                  <PixelImg src={e5.sprite} alt={c.nome} size={112} className="h-[112px] w-[112px]" />
                  <PixelImg src={c.mascote.sprite} alt={c.mascote.nome} size={56} className="-ml-6 h-14 w-14" />
                </div>
              </Palco>
              <span className="mt-2 text-sm font-black text-[#f4f4f0]">{c.nome}</span>
              <span className="text-[11px] font-bold text-[#ff9ccf]">{e5.titulo}</span>
              <span className="text-[10px] font-semibold text-[#8a8a85]">{c.mascote.nome}</span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/* ======================= configurações ======================= */
function Config({ p, xp, onClose, onTrocar, set }: { p: Personagem; xp: XpOlimpo; onClose: () => void; onTrocar: () => void; set: (fn: (x: Personagem) => Personagem) => void }) {
  const num = (label: string, value: number, on: (n: number) => void, step = 1) => (
    <label className="flex items-center justify-between gap-3 text-sm font-bold text-[#c9c9c4]">
      {label}
      <input type="number" step={step} value={value} onChange={(e) => on(Number(e.target.value) || 0)} className="h-9 w-24 rounded-xl border border-[#262626] bg-[#0d0d0d] px-2 text-right text-sm font-bold text-[#f4f4f0]" aria-label={label} />
    </label>
  );
  const val = (k: keyof Personagem["valores"]) => (n: number) => set((x) => ({ ...x, valores: { ...x.valores, [k]: Math.max(0, n) } }));
  return (
    <Modal titulo="Personagem" onClose={onClose}>
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Classe</p>
          <div className="flex items-center justify-between gap-3">
            <span className="text-base font-black text-[#f4f4f0]">{classeById(p.classeId)?.nome ?? "Nenhuma"}</span>
            <button type="button" disabled={xp.lv.n < NIVEL_CLASSE} onClick={onTrocar} className="rounded-full px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#000] disabled:opacity-40" style={{ background: GRADIENTE }}>
              {p.classeId ? "Trocar classe" : "Escolher classe"}
            </button>
          </div>
          {xp.lv.n < NIVEL_CLASSE && <p className="text-xs font-semibold text-[#8a8a85]">Libera no nível 5.</p>}
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">XP por fonte</p>
          {num("Dia de hábito marcado", p.valores.habito, val("habito"))}
          {num("Check-in", p.valores.checkin, val("checkin"))}
          {num("Ação concluída", p.valores.acao, val("acao"))}
          {num("Experiência feita", p.valores.experiencia, val("experiencia"))}
          {num("Prova feita", p.valores.prova, val("prova"))}
          {num("Item do plano do mês", p.valores.planoItem, val("planoItem"))}
          <p className="text-xs font-semibold text-[#8a8a85]">Água e treino seguem os valores da Jornada (treino +10, copo +2, meta de água +10).</p>
        </div>
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#8a8a85]">Ajustes</p>
          {num("Ajuste manual de XP", p.ajuste, (n) => set((x) => ({ ...x, ajuste: n })), 10)}
          {num("Curva (XP do nível L = fator × L × (L−1))", p.fator, (n) => set((x) => ({ ...x, fator: Math.max(5, n) })), 5)}
          <p className="text-xs font-semibold text-[#8a8a85]">
            Com fator {p.fator}: nível 5 = {xpParaNivel(5, p.fator)} XP · nível 10 = {xpParaNivel(10, p.fator)} XP · nível 20 = {xpParaNivel(20, p.fator)} XP.
          </p>
          <button type="button" onClick={() => set((x) => ({ ...DEFAULT_PERSONAGEM, classeId: x.classeId }))} className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#8a8a85] underline hover:text-[#f4f4f0]">
            Voltar valores padrão (mantém a classe)
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ======================= prévia (não altera o XP real) ======================= */
function Previa({ estado, set }: { estado: { classeId: string; nivel: number }; set: (v: { classeId: string; nivel: number } | null) => void }) {
  const c = classeById(estado.classeId) ?? CLASSES[0];
  const v = visual(c, estado.nivel);
  const est = [...c.estagios].reverse().find((e) => e.nivel <= estado.nivel) ?? c.estagios[0];
  return (
    <Modal titulo="Prévia das classes" onClose={() => set(null)} wide>
      <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#1d0c1a] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#ff9ccf]">
        <Sparkles size={12} /> Só visualização: não muda seu XP, nível nem classe
      </p>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Classe da prévia">
        {CLASSES.map((x) => (
          <button key={x.id} type="button" aria-pressed={x.id === c.id} onClick={() => set({ ...estado, classeId: x.id })} className={cn("rounded-full px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em]", x.id === c.id ? "bg-[#f4f4f0] text-[#000]" : "border border-[#262626] text-[#c9c9c4]")}>
            {x.nome}
          </button>
        ))}
      </div>
      <div className="mb-4 flex gap-1.5" role="group" aria-label="Estágio da prévia">
        {ESTAGIOS.map((n) => (
          <button key={n} type="button" aria-pressed={n === est.nivel} onClick={() => set({ ...estado, nivel: n })} className={cn("rounded-full px-3 py-1.5 text-[11px] font-extrabold", n === est.nivel ? "text-[#000]" : "border border-[#262626] text-[#c9c9c4]")} style={n === est.nivel ? { background: GRADIENTE } : undefined}>
            Nv. {n}
          </button>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Palco className="min-h-[300px]">
          <div className="relative z-10 flex items-end pb-3">
            <PixelImg src={est.nivel === 1 ? est.sprite : v.sprite} alt={`${c.nome} ${est.titulo}`} size={256} className="h-[256px] w-[256px]" />
            <PixelImg src={c.mascote.sprite} alt={c.mascote.nome} size={128} className="-ml-10 h-[112px] w-[112px]" />
          </div>
        </Palco>
        <div className="space-y-2">
          <p className="text-2xl font-black text-[#f4f4f0]">{est.titulo}</p>
          <p className="text-sm font-bold" style={{ color: RARIDADE[est.raridade] ?? BN.rosa }}>
            {est.raridade} · nível {est.nivel} · mascote {c.mascote.nome}
          </p>
          <Inventario itens={itensDe(est).map((x) => ({ ...x, ok: true }))} />
          <p className="pt-2 text-xs font-semibold text-[#8a8a85]">No nível 1 todas as classes treinam como recruta; a classe aparece a partir do nível 5.</p>
        </div>
      </div>
    </Modal>
  );
}

/* ======================= resumo compacto (Home, Jornada) ======================= */
export function PersonagemMini({ xp, onAbrir, className }: { xp: XpOlimpo; onAbrir?: () => void; className?: string }) {
  const { lv, classe } = xp;
  const v = visual(classe, lv.n);
  const precisa = lv.n >= NIVEL_CLASSE && !classe;
  return (
    <button type="button" onClick={onAbrir} disabled={!onAbrir} className={cn("bn-card flex w-full items-center gap-3 p-3 text-left transition-transform enabled:hover:-translate-y-0.5", className)} aria-label={`Personagem nível ${lv.n}${classe ? `, ${classe.nome}` : ""}`} data-testid="personagem-mini">
      <Palco className="h-[84px] w-[84px] shrink-0 rounded-2xl">
        <div className="relative z-10 flex items-end">
          <PixelImg src={v.sprite} alt="" size={80} className="h-20 w-20" />
          {v.mascote && <PixelImg src={v.mascote.sprite} alt="" size={36} className="-ml-5 h-9 w-9" />}
        </div>
      </Palco>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#ff9ccf]">{classe ? `${classe.nome} · ${v.titulo}` : "Recruta"}</span>
        <span className="bn-title block text-[28px] leading-none text-[#f4f4f0]">
          Nv. <span style={{ color: BN.rosa }}>{lv.n}</span>
        </span>
        <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[#1e1e1e]">
          <i className="block h-full rounded-full" style={{ width: `${Math.max(4, lv.pct)}%`, background: GRADIENTE }} />
        </span>
        <span className="mt-1 block truncate text-[11px] font-bold text-[#8a8a85]">{precisa ? "Escolha sua classe nas Metas" : `${lv.atual}/${lv.passo} XP · ${xp.total} no total`}</span>
      </span>
    </button>
  );
}

