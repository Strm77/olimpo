/**
 * Perfil humano dos contatos: mascote (uma chama com rosto, cor própria para
 * cada pessoa), termômetro do relacionamento e nível de proximidade.
 */
import { useId } from "react";
import { cn } from "@/lib/utils";
import { fromIso, type Activity, type Contact, type Opportunity, type TimelineEvent, isOpen } from "./data";

/* ---------- cor de cada pessoa (estável pelo nome) ---------- */
const PALETTE: { light: string; base: string; deep: string }[] = [
  { light: "#9fe0ff", base: "#1e9bff", deep: "#0b3fbf" }, // azul elétrico
  { light: "#ffd08a", base: "#ff8a1e", deep: "#c2410c" }, // laranja
  { light: "#e6ff8a", base: "#a3e635", deep: "#3f7a12" }, // lima
  { light: "#ffb3d1", base: "#ff4f9a", deep: "#a3155a" }, // rosa
  { light: "#d8c2ff", base: "#8b5cf6", deep: "#4c1d95" }, // violeta
  { light: "#a8fff0", base: "#14d6b4", deep: "#0f6e60" }, // turquesa
  { light: "#fff3a0", base: "#facc15", deep: "#a16207" }, // amarelo
  { light: "#ffb4a8", base: "#ff5a3c", deep: "#9f1d0a" }, // vermelho
  { light: "#b9f7c9", base: "#22c55e", deep: "#14532d" }, // verde
  { light: "#c7d2ff", base: "#6366f1", deep: "#312e81" }, // índigo
  { light: "#ffe0b8", base: "#f59e0b", deep: "#7c3d06" }, // âmbar
  { light: "#bff1ff", base: "#06b6d4", deep: "#155e75" }, // ciano
];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const personColor = (c: Pick<Contact, "id" | "name">) => PALETTE[hash(`${c.name}#${c.id}`) % PALETTE.length];

/* ---------- termômetro e nível ---------- */
export const LEVELS = [
  { n: 1, label: "Conhecido", hint: "trocamos poucas palavras" },
  { n: 2, label: "Contato", hint: "falamos quando precisa" },
  { n: 3, label: "Próximo", hint: "conversa fácil, confia em mim" },
  { n: 4, label: "Aliado", hint: "me ajuda por dentro" },
  { n: 5, label: "Parceiro", hint: "defende a gente na casa" },
] as const;

export function tempInfo(t: number) {
  if (t >= 75) return { label: "Fervendo", color: "#ff3b1f", soft: "bg-red-100 text-red-700" };
  if (t >= 50) return { label: "Quente", color: "#ff8a1e", soft: "bg-orange-100 text-orange-700" };
  if (t >= 25) return { label: "Morno", color: "#facc15", soft: "bg-amber-100 text-amber-800" };
  return { label: "Frio", color: "#38bdf8", soft: "bg-sky-100 text-sky-700" };
}

export interface Insight {
  /** 0–100: a temperatura usada (manual, se definida; senão automática) */
  temp: number;
  auto: number;
  manual: boolean;
  level: number;
  talks: number;
  opps: number;
  openActs: number;
  last?: string;
  daysSince?: number;
}

/**
 * Temperatura automática: quanto mais recente e mais frequente a conversa,
 * mais quente. Conta o histórico com essa pessoa e as atividades ligadas a ela.
 */
export function contactInsight(c: Contact, events: TimelineEvent[], opps: Opportunity[], activities: Activity[]): Insight {
  const evs = events.filter((e) => e.contactId === c.id);
  const acts = activities.filter((a) => a.contactId === c.id);
  const dates = [...evs.map((e) => e.date), ...acts.filter((a) => a.doneAt).map((a) => a.doneAt!)].sort();
  const last = dates[dates.length - 1];
  const daysSince = last ? Math.max(0, Math.round((Date.now() - +fromIso(last)) / 86_400_000)) : undefined;
  const recent = evs.filter((e) => Date.now() - +fromIso(e.date) < 90 * 86_400_000).length;
  let auto = daysSince === undefined ? 18 : daysSince <= 7 ? 82 : daysSince <= 30 ? 62 : daysSince <= 90 ? 40 : 18;
  auto += Math.min(14, recent * 3) + (c.primary ? 6 : 0);
  auto = Math.max(4, Math.min(100, auto));
  const manual = typeof c.temp === "number";
  const level = c.level ?? (auto >= 75 ? 3 : auto >= 45 ? 2 : 1);
  return {
    temp: manual ? c.temp! : auto,
    auto,
    manual,
    level,
    talks: evs.length,
    opps: opps.filter((o) => o.contactId === c.id && isOpen(o)).length,
    openActs: acts.filter((a) => a.status !== "feita").length,
    last,
    daysSince,
  };
}

/* ---------- mascote: chama com rosto ---------- */
const FLAMES = [
  "M50 6C57 20 70 24 73 42C79 37 80 29 78 22C90 34 93 55 85 70C77 86 63 93 50 93C36 93 22 86 15 70C8 54 14 37 25 29C25 39 29 45 34 48C31 31 39 17 50 6Z",
  "M47 5C52 16 63 17 66 33C70 28 70 20 68 14C84 26 93 48 86 68C79 86 64 93 50 93C35 93 20 85 14 69C7 51 15 33 29 25C28 36 33 42 37 43C33 26 37 14 47 5Z",
  "M52 4C61 17 58 26 66 34C70 29 72 22 70 16C87 30 92 53 85 70C78 86 63 93 50 93C36 93 22 86 15 70C9 55 13 42 21 33C23 41 27 45 31 46C27 30 40 22 52 4Z",
];

function Eyes({ kind, mood }: { kind: number; mood: number }) {
  const pupil = "#0d0d0d";
  if (kind === 0)
    // olhar bravo/determinado
    return (
      <g>
        <path d="M30 53L46 58L45 67C39 68 32 63 30 53Z" fill="#fff" />
        <path d="M70 53L54 58L55 67C61 68 68 63 70 53Z" fill="#fff" />
        <circle cx="42" cy="62.5" r="2.8" fill={pupil} />
        <circle cx="58" cy="62.5" r="2.8" fill={pupil} />
      </g>
    );
  if (kind === 1)
    // olhos redondos, curiosos
    return (
      <g>
        <ellipse cx="40" cy="60" rx="6" ry="7.5" fill="#fff" />
        <ellipse cx="60" cy="60" rx="6" ry="7.5" fill="#fff" />
        <circle cx="41.5" cy="62" r="3.2" fill={pupil} />
        <circle cx="61.5" cy="62" r="3.2" fill={pupil} />
        <circle cx="42.6" cy="60.6" r="1" fill="#fff" />
        <circle cx="62.6" cy="60.6" r="1" fill="#fff" />
      </g>
    );
  // olhos de meia-lua (felizes) ou sonolentos, conforme o humor
  return mood >= 50 ? (
    <g stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M33 63Q40 54 47 63" />
      <path d="M53 63Q60 54 67 63" />
    </g>
  ) : (
    <g stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M33 60Q40 66 47 60" />
      <path d="M53 60Q60 66 67 60" />
    </g>
  );
}

function Mouth({ mood }: { mood: number }) {
  if (mood >= 75) return <path d="M42 73Q50 82 58 73Z" fill="#0d0d0d" />;
  if (mood >= 50) return <path d="M43 74Q50 79 57 74" stroke="#0d0d0d" strokeWidth="3" strokeLinecap="round" fill="none" />;
  if (mood >= 25) return <path d="M44 76H56" stroke="#0d0d0d" strokeWidth="3" strokeLinecap="round" />;
  return <path d="M44 78Q50 73 56 78" stroke="#0d0d0d" strokeWidth="3" strokeLinecap="round" fill="none" />;
}

/** avatar mascote; `mood` (0–100) muda a boca e o brilho */
export function Mascote({ contact, mood = 50, className, ring }: { contact: Pick<Contact, "id" | "name">; mood?: number; className?: string; ring?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const h = hash(`${contact.name}#${contact.id}`);
  const col = personColor(contact);
  const flame = FLAMES[(h >>> 5) % FLAMES.length];
  const eyes = (h >>> 9) % 3;
  const tilt = ((h >>> 13) % 11) - 5;
  return (
    <svg viewBox="0 0 100 100" className={cn("block shrink-0 rounded-full", ring && "ring-4 ring-white", className)} role="img" aria-label={`Avatar de ${contact.name}`}>
      <defs>
        <radialGradient id={`bg${uid}`} cx="50%" cy="62%" r="65%">
          <stop offset="0" stopColor={col.deep} stopOpacity={0.55 + mood / 300} />
          <stop offset="0.6" stopColor="#0d0d0d" />
        </radialGradient>
        <linearGradient id={`fl${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={col.light} />
          <stop offset="0.45" stopColor={col.base} />
          <stop offset="1" stopColor={col.deep} />
        </linearGradient>
        <radialGradient id={`in${uid}`} cx="50%" cy="80%" r="45%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor={col.light} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg${uid})`} />
      <g transform={`rotate(${tilt} 50 60) translate(4 6) scale(0.92)`}>
        <path d={flame} fill={`url(#fl${uid})`} />
        <ellipse cx="50" cy="80" rx="22" ry="12" fill={`url(#in${uid})`} />
        <Eyes kind={eyes} mood={mood} />
        <Mouth mood={mood} />
      </g>
      {/* faíscas */}
      <circle cx={18 + (h % 9)} cy={22 + ((h >>> 3) % 8)} r="2.2" fill={col.light} opacity="0.85" />
      <circle cx={80 - ((h >>> 6) % 8)} cy={16 + ((h >>> 2) % 10)} r="1.6" fill={col.base} opacity="0.9" />
    </svg>
  );
}

/* ---------- termômetro ---------- */
export function Termometro({ value, dark, compact }: { value: number; dark?: boolean; compact?: boolean }) {
  const t = tempInfo(value);
  return (
    <div className="flex items-center gap-2" title={`Temperatura do relacionamento: ${value}°`}>
      <div className={cn("relative flex-1 overflow-hidden rounded-full", compact ? "h-1.5" : "h-2.5", dark ? "bg-white/15" : "bg-[#ecece6]")}>
        <div
          className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700"
          style={{ width: `${Math.max(4, value)}%`, background: "linear-gradient(90deg,#38bdf8,#facc15 45%,#ff8a1e 70%,#ff3b1f)", backgroundSize: `${(100 / Math.max(4, value)) * 100}% 100%` }}
        />
      </div>
      {!compact && (
        <span className="shrink-0 whitespace-nowrap text-right text-xs font-medium tabular-nums" style={{ color: dark ? "#fff" : t.color === "#facc15" ? "#a16207" : t.color }}>
          {value}° {t.label}
        </span>
      )}
    </div>
  );
}

export function NivelDots({ level, dark }: { level: number; dark?: boolean }) {
  const L = LEVELS[Math.min(5, Math.max(1, level)) - 1];
  return (
    <span className="inline-flex items-center gap-1.5" title={`Nível ${L.n}: ${L.label} — ${L.hint}`}>
      <span className="flex gap-0.5">
        {LEVELS.map((x) => (
          <span key={x.n} className={cn("h-2 w-3 rounded-full", x.n <= L.n ? (dark ? "bg-acid" : "bg-ink") : dark ? "bg-white/15" : "bg-[#e5e5df]")} />
        ))}
      </span>
      <span className={cn("text-xs", dark ? "text-white/80" : "text-neutral-600")}>{L.label}</span>
    </span>
  );
}
