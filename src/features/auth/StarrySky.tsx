import { useEffect, useRef } from "react";

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  twinkleSpeed: number;
  phase: number;
  color: string;
  depth: number; // 0..1 — usado no efeito parallax
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gold: boolean;
}

const STAR_COLORS = ["#ffffff", "#ffffff", "#ffffff", "#f4ffd6", "#e6fb9c", "#d6f35b"];

/** Céu estrelado animado em <canvas>: estrelas cintilantes, parallax e estrelas cadentes. */
export function StarrySky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    const shooting: ShootingStar[] = [];
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;

    const createStars = () => {
      const count = Math.floor((width * height) / 2600);
      stars = Array.from({ length: count }, () => {
        const depth = Math.random();
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: 0.3 + depth * 1.4,
          baseAlpha: 0.35 + Math.random() * 0.65,
          twinkleSpeed: 0.6 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
          depth,
        };
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createStars();
    };

    const spawnShootingStar = () => {
      const angle = (Math.PI / 180) * (20 + Math.random() * 25);
      const speed = 9 + Math.random() * 7;
      shooting.push({
        x: Math.random() * width * 0.8,
        y: Math.random() * height * 0.4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 50 + Math.random() * 40,
        gold: Math.random() > 0.5,
      });
    };

    const onMouseMove = (e: MouseEvent) => {
      mouse.tx = (e.clientX / width - 0.5) * 30;
      mouse.ty = (e.clientY / height - 0.5) * 30;
    };

    const draw = (t: number) => {
      const time = t / 1000;
      ctx.clearRect(0, 0, width, height);

      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;

      for (const s of stars) {
        const twinkle = reduceMotion ? 1 : 0.55 + 0.45 * Math.sin(time * s.twinkleSpeed + s.phase);
        const alpha = s.baseAlpha * twinkle;
        const px = s.x - mouse.x * s.depth;
        const py = s.y - mouse.y * s.depth;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();

        // brilho em cruz nas estrelas maiores
        if (s.r > 1.35) {
          ctx.globalAlpha = alpha * 0.35;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.6;
          const len = s.r * 4 * twinkle;
          ctx.beginPath();
          ctx.moveTo(px - len, py);
          ctx.lineTo(px + len, py);
          ctx.moveTo(px, py - len);
          ctx.lineTo(px, py + len);
          ctx.stroke();
        }
      }

      if (!reduceMotion && Math.random() < 0.008 && shooting.length < 3) spawnShootingStar();

      for (let i = shooting.length - 1; i >= 0; i--) {
        const s = shooting[i];
        s.life++;
        s.x += s.vx;
        s.y += s.vy;
        const progress = s.life / s.maxLife;
        const fade = progress < 0.2 ? progress / 0.2 : 1 - (progress - 0.2) / 0.8;
        const tail = 14;
        const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * tail, s.y - s.vy * tail);
        const head = s.gold ? "214,243,91" : "255,255,255";
        grad.addColorStop(0, `rgba(${head},${fade})`);
        grad.addColorStop(1, `rgba(${head},0)`);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * tail, s.y - s.vy * tail);
        ctx.stroke();
        if (s.life >= s.maxLife) shooting.splice(i, 1);
      }

      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouseMove);
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050505]">
      {/* nebulosas suaves em verde-limão */}
      <div className="absolute -left-40 -top-40 h-[40rem] w-[40rem] rounded-full bg-acid/[0.07] blur-[120px] animate-glow" />
      <div className="absolute -right-32 top-[18%] h-[28rem] w-[28rem] rounded-full bg-acid/[0.06] blur-[120px] animate-glow [animation-delay:2s]" />
      <div className="absolute left-[25%] top-[6%] h-[16rem] w-[36rem] -rotate-12 rounded-full bg-white/[0.04] blur-[100px]" />

      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* planeta pequeno com anel verde */}
      <div className="absolute right-[9%] top-[12%] h-14 w-14 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff,#b5b5b0_45%,#1f1f1f)] shadow-[0_0_40px_rgba(255,255,255,0.15)] sm:h-20 sm:w-20" />
      <div className="absolute right-[9%] top-[12%] h-14 w-14 rotate-[-14deg] scale-x-[2] scale-y-[0.4] rounded-full border-2 border-acid/70 sm:h-20 sm:w-20" />

      {/* planeta grande no horizonte, com borda de luz verde */}
      <div className="absolute bottom-[-115vmax] left-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_50%_0%,#f4ffc4_0%,#d6f35b_1.2%,#34391c_5%,#141510_14%,#070707_40%)] shadow-[0_0_120px_25px_rgba(214,243,91,0.22),inset_0_18px_50px_rgba(214,243,91,0.25)]" />
      <div className="absolute bottom-[22vmax] left-1/2 h-40 w-[110vmax] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(214,243,91,0.22),transparent_70%)] blur-2xl" />

      {/* vinheta */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.8)_100%)]" />
    </div>
  );
}
