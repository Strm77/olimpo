/**
 * Chave dia/noite do fundo da página (a barra lateral não muda).
 * Noite: paisagem roxa com lua e estrelas, bolinha à esquerda.
 * Dia: paisagem rosa com dunas e nuvens, bolinha à direita.
 */
export type Fundo = "escuro" | "claro";

export function BgSwitch({ value, onChange, className = "" }: { value: Fundo; onChange: (v: Fundo) => void; className?: string }) {
  const dia = value === "claro";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dia}
      aria-label={dia ? "Fundo claro (trocar para escuro)" : "Fundo escuro (trocar para claro)"}
      title={dia ? "Fundo claro" : "Fundo escuro"}
      onClick={() => onChange(dia ? "escuro" : "claro")}
      className={`relative h-10 w-[96px] shrink-0 rounded-full p-[3px] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-white/10 transition-transform active:scale-95 md:h-8 md:w-[76px] md:p-[2px] ${className}`}
      style={{ background: "#16171b" }}
    >
      <span className="relative block h-full w-full overflow-hidden rounded-full">
        <svg viewBox="0 0 80 38" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="bgsw-noite" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#8b78d8" />
              <stop offset=".55" stopColor="#5a4bb8" />
              <stop offset="1" stopColor="#3a2f8c" />
            </linearGradient>
            <linearGradient id="bgsw-dia" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#ff8fa3" />
              <stop offset=".6" stopColor="#f6a6b2" />
              <stop offset="1" stopColor="#ffd3c9" />
            </linearGradient>
          </defs>
          {/* noite */}
          <g style={{ opacity: dia ? 0 : 1, transition: "opacity .45s ease" }}>
            <rect width="80" height="38" fill="url(#bgsw-noite)" />
            <circle cx="18" cy="19" r="24" fill="#fff" opacity=".07" />
            <circle cx="18" cy="19" r="18" fill="#fff" opacity=".07" />
            <path d="M30 38 L58 20 L80 30 L80 38 Z" fill="#3b2f93" />
            <path d="M44 38 C54 32 60 31 80 33 L80 38 Z" fill="#2c2378" />
            <circle cx="66" cy="9" r="3.2" fill="#fff" />
            <circle cx="67.6" cy="8" r="2.8" fill="#6e5fc6" />
            {[[46, 7], [56, 14], [74, 18], [40, 15], [60, 5]].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r=".7" fill="#fff" opacity=".8" />
            ))}
          </g>
          {/* dia */}
          <g style={{ opacity: dia ? 1 : 0, transition: "opacity .45s ease" }}>
            <rect width="80" height="38" fill="url(#bgsw-dia)" />
            <circle cx="62" cy="19" r="24" fill="#fff" opacity=".12" />
            <circle cx="62" cy="19" r="18" fill="#fff" opacity=".12" />
            <ellipse cx="16" cy="8" rx="6" ry="2.6" fill="#fff" opacity=".55" />
            <ellipse cx="24" cy="6.5" rx="4" ry="2.4" fill="#fff" opacity=".55" />
            <path d="M0 30 L22 16 L46 28 L46 38 L0 38 Z" fill="#c8325a" />
            <path d="M0 38 C10 31 22 30 46 33 L46 38 Z" fill="#e45a7a" />
            <circle cx="8" cy="14" r=".7" fill="#fff" opacity=".8" />
          </g>
        </svg>
        {/* bolinha */}
        <span
          className="absolute top-0 h-full rounded-full ring-2 ring-white/25"
          style={{
            aspectRatio: "1",
            left: dia ? "100%" : 0,
            transform: dia ? "translateX(-100%)" : "none",
            background: "radial-gradient(circle at 35% 30%, #2d2f36, #1c1d22 70%)",
            boxShadow: "0 2px 6px rgba(0,0,0,.6), inset 0 1px 1px rgba(255,255,255,.08)",
            transition: "left .45s cubic-bezier(.2,.8,.2,1), transform .45s cubic-bezier(.2,.8,.2,1)",
          }}
        />
      </span>
    </button>
  );
}
