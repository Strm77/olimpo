import { useCallback, useEffect, useRef, useState } from "react";
import { GESTURE_MS, Robot3D, type RobotMode, type RobotTint } from "@/features/lola/Robot3D";

/** mensagem do balão; com tema, a Lola muda de cor (e no Shark dá uma cambalhota) */
export type RobotMessage = { text: string; theme?: "shark" | "stefanini" };

/** gorro de Natal: de 1º até 26 de dezembro */
export const isChristmasSeason = (d: Date) => d.getMonth() === 11 && d.getDate() <= 26;

/* brilho sob a base em cada cor */
const GLOW: Record<RobotTint, string> = {
  default: "rgba(214,243,91,0.55),rgba(214,243,91,0.12)",
  stefanini: "rgba(107,147,255,0.5),rgba(107,147,255,0.12)",
  shark: "rgba(169,139,245,0.5),rgba(169,139,245,0.12)",
};

const RATIO = 0.85; // altura / largura do canvas do robô
const MESSAGE_MS = 5500;

/** Sequência de gestos: sempre volta ao "parado" entre um gesto e outro */
const GESTURES: RobotMode[] = ["wave", "spin", "nod", "dance", "flip", "look"];
const TRICKS: RobotMode[] = ["spin", "flip", "dance"];
/** com "Reduzir movimento" ligado no aparelho: só gestos suaves sozinha (acrobacias só no toque) */
const GENTLE: RobotMode[] = ["wave", "nod", "look"];
const prefersReducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** cor dos balões da Home */
export const HOME_ORANGE = "#ff3d0a";

export function RobotStage({ messages, christmas = false, variant = "classic", stageClassName, onMessage }: { messages: RobotMessage[]; christmas?: boolean; variant?: "classic" | "home"; stageClassName?: string; onMessage?: (text: string) => void }) {
  const [mode, setMode] = useState<RobotMode>("wave");
  const [msgIndex, setMsgIndex] = useState(0);
  const [headTop, setHeadTop] = useState(70);
  const [hover, setHover] = useState(false);
  const [size, setSize] = useState({ w: 300, h: 300 * RATIO });
  const stageRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const lastGesture = useRef<RobotMode>("wave");

  /* o robô acompanha o tamanho do palco */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = Math.round(variant === "home" ? Math.min(640, el.clientWidth * (el.clientWidth < 640 ? 0.96 : 0.72), el.clientHeight / RATIO) : Math.min(380, el.clientWidth - 24, (el.clientHeight - 150) / RATIO));
      setSize((s) => (Math.abs(s.w - w) > 8 ? { w, h: Math.round(w * RATIO) } : s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* troca as mensagens do balão */
  useEffect(() => {
    const id = setInterval(() => setMsgIndex((i) => i + 1), MESSAGE_MS);
    return () => clearInterval(id);
  }, []);

  /* agenda o próximo gesto quando o atual termina */
  const play = useCallback((next: RobotMode) => {
    clearTimeout(timer.current);
    setMode(next);
    timer.current = setTimeout(() => {
      if (next !== "idle") {
        play("idle");
        return;
      }
      const options = (prefersReducedMotion() ? GENTLE : GESTURES).filter((g) => g !== lastGesture.current);
      const g = options[Math.floor(Math.random() * options.length)];
      lastGesture.current = g;
      play(g);
    }, GESTURE_MS[next]);
  }, []);

  useEffect(() => {
    play("wave");
    return () => clearTimeout(timer.current);
  }, [play]);

  const current = messages.length ? messages[msgIndex % messages.length] : undefined;
  const message = current?.text ?? "";
  const tint: RobotTint = current?.theme ?? "default";
  useEffect(() => onMessage?.(message), [message, onMessage]);

  /* falou do Shark: cambalhota (e fica roxa); da Stefanini: fica azul */
  const lastIdx = useRef(msgIndex);
  useEffect(() => {
    if (lastIdx.current === msgIndex) return;
    lastIdx.current = msgIndex;
    if (current?.theme === "shark" && !prefersReducedMotion()) {
      lastGesture.current = "flip";
      play("flip");
    }
  }, [msgIndex, current?.theme, play]);

  if (variant === "home") {
    return (
      <div ref={stageRef} className={stageClassName ?? "relative aspect-[1/0.85] w-full md:aspect-auto md:h-[clamp(380px,calc(100svh-19rem),540px)]"}>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2" style={{ width: size.w, height: size.h }}>
          <button
            type="button"
            aria-label="Robô Lola: clique para uma acrobacia"
            onClick={() => {
              const options = TRICKS.filter((g) => g !== mode);
              play(options[Math.floor(Math.random() * options.length)]);
              setMsgIndex((i) => i + 1);
            }}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
            onPointerLeave={() => setHover(false)}
            className="robot relative z-0 block h-full w-full cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff3d0a]"
          >
            <Robot3D mode={mode} tint={tint} christmas={christmas} width={size.w} height={size.h} onHeadTop={setHeadTop} hover={hover} />
          </button>
        </div>
        {/* sem balões: a mensagem segue disponível para leitores de tela */}
        <p className="sr-only" role="status">
          {message}
        </p>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="relative h-[clamp(460px,calc(100svh-14rem),600px)]">
      {/* brilho verde suave sob a base, sem bordas, integrado ao fundo */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute bottom-0 left-1/2 h-40 w-[min(560px,100%)] -translate-x-1/2 rounded-[50%] blur-2xl transition-[background] duration-700" style={{ background: `radial-gradient(ellipse at center,${GLOW[tint].split("),")[0]}),${GLOW[tint].split("),")[1]} 45%,transparent 70%)` }} data-tint={tint} />
      </div>

      <p className="absolute left-4 right-4 top-3 text-center text-xs text-neutral-500 sm:text-left">
        Clique na Lola para ela fazer uma acrobacia
      </p>

      {/* robô sobre a base, fixo no centro */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2" style={{ width: size.w, height: size.h }}>
        <button
          type="button"
          aria-label="Robô Lola: clique para uma acrobacia"
          onClick={() => {
            const options = TRICKS.filter((g) => g !== mode);
            play(options[Math.floor(Math.random() * options.length)]);
            setMsgIndex((i) => i + 1);
          }}
          className="robot relative z-0 block h-full w-full cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid"
        >
          <Robot3D mode={mode} tint={tint} christmas={christmas} width={size.w} height={size.h} onHeadTop={setHeadTop} />
        </button>
        {/* balão de pensamento saindo da cabeça */}
        <div
          className="pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center will-change-transform [transform:translate3d(-50%,0,0)]"
          style={{ bottom: size.h - headTop + 4, width: "min(290px, calc(100vw - 64px))" }}
        >
          <div
            key={msgIndex}
            role="status"
            className="robot-bubble rounded-[20px] bg-ink px-4 py-3 text-center text-sm leading-snug text-white shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)]"
          >
            {message}
          </div>
          <span key={`a${msgIndex}`} className="robot-dot mt-1.5 h-3 w-3 rounded-full bg-ink" />
          <span key={`b${msgIndex}`} className="robot-dot robot-dot-2 mt-1 h-2 w-2 rounded-full bg-acid ring-1 ring-ink" />
        </div>

      </div>
    </div>
  );
}
