import { takeIntent } from "@/lib/intent";
import { LogoIcon } from "@/components/LogoIcon";
/**
 * Shark — quadro de artes, clientes (com banner e método de controle próprio),
 * pagamentos (viram receita no Cofrinho) e histórico. Dados/estado em ./shark/data.
 */
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  ImagePlus,
  Mail,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Star,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CLIENT_COLORS,
  CONTROL_LABEL,
  STAGES,
  STAGE_CHIP,
  artName,
  brl,
  clientNumbers,
  controlSummary,
  daysUntil,
  doneIn,
  fullDate,
  initials,
  isDone,
  monthOf,
  parseBRL,
  shortDate,
  stageLabel,
  todayIso,
  type Art,
  type Control,
  type SharkClient,
  type SharkStore,
  type SharkTab,
  type Stage,
} from "@/features/shark/data";
export { STAGES, daysUntil, shortDate, useSharkStore, artName, stageLabel, isDone } from "@/features/shark/data";
export type { SharkStore, Stage, Art, SharkClient } from "@/features/shark/data";

/* ---------- logo: tubarãozinho ---------- */
const SHARK_LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAQuElEQVR42u2deZAcdRXHPz09mxAEOQVRRBQqcgkUCYoJXhCDqAQkCCieWFahiKAWilfhXSh4FIVHqYiiqBjwABTwRA4lkSiiQYGIEhAPIEgIkmR3pv3jvVfz9sfM7OxO90x3T/+qujaZne2Z/r3vu49flCQJ1Zr2qgGRXgBNvdJadffvRO+dCaHqFS2nTfCJDsTeTvdzDrAbsAuwpRIu6nDfJvBP4A7g3/raWmC8zXsjIHZgSAUQUSUBuhK91oG7dwb21GshsDXwLCV+PEPG2qhEvRP4E/Ag8GPgPuD3wIbg/bEDUVIBIJ0VOaInAcEXAAcCi4GnANt0uc+EXnY/f/9OQOu27gJWA9cAvwBuBf5bSYD0RXzDvbYvsAg4Qrl78+BvGk5He0KHRO6mAvx7Qp3vARn+/T+A64GLgZ8C6/U9SZkBEAWGV7tNnK5ujIMN3xF4GfBqFe1jgb5utjEA2xHxUmCFSotFPYKg2/J6Pw7utRT4nqqdibIAwCO/6TZhugZbJws6Dl6fD5yom7lDGy6v9UDAht73w8CZ7vVlwDHu92ks++7jwF7A35zqKjQATB+2Q/KWal13MrA2ALcDmzpwejsR+yLg7cCLHYEbPUgbOoj5/wF7qGU/W7/TUhXVEyl6XSaJbgX2C9RRId3AWiBmx4AD9FqkLtX2wK5T3Od2YJ1azb8H/gCsAh4K3vdC4AwV0Z6DazPkUpNUs9RgvFvv0wCekMF+GQCucMCamMmNhi0BaoF43ws4QQ2vZ3bR893uFa77gF8CVwN/Bd4BLAlEaY3+dLQnynWqTlar8bhMvYakB2ufaUgc9P43zVT8DxsAsRNdC4BTgaOUi7w7FQV2QS+60Tap3mUDmynq5FAVrAfWAHP1OyQpACyUVDcAz5+mfZQrFdBQkf5x4JXB66Z/6zOUKCGnNAICxBkQ36uCLVSakTLx/eecp59V7wcAw5AAEbAZcDJwttukTfowMcVfiSN8msRv6v3uVBW5gT5DwrUhEN982R3UX16lr892xJ8g3eTKMN3YLFTMR4BH06BfHtzAzdR1Ohw4Wn3yUB3UqJZx/x3q+m2cqeuXJyMwauO+7K9AeJ26fxUQJgealgCXB0Z0oSVA5IjbcIjeCgnJvsUZVGkGU4pI/F8Ch6RF/LwAoJ1d4qOBs4HjgQ+q15A44IzCMpd1E5KNXNWP3z9sI7BXXWf+f6y67utqG5znJEZzxLj/o0r8OM1nL0I20IBgEmEp8Dkkc5dmgiXPxL8WOJQMysOKlg42IDwNiYPvRSsEW0arH+ABlX5r0hT9eVYB3XShGYF/QzJ5K0uqDiyQVAPepMSPs3jOInLOBJItvBfJ9pUNAIkT/acAP1TQN7L4sCKWhJkL9GLgypKpACN+XY2+D9BHqreMADBCbw7c4tzCPAOg0cVoiwKvxgxaqyqKybAngAIGVaxw8xNqCIZeQBIYUO3+ftBgiafxvvXAacD5tAJj2W5ogSSAif75wI0BkeOcSQFfInYFUro1gaSJZzkxvyewN/A4tWdOcb5+YxBftEgSwJB6Fu3z+fb7/6jV/AASRPof8HcFyFZIEcWeZJOn95LG9vdJ+vnfA5Z3oMG2+r3JWucXVQIYRxwBXKZu4INIk8RDSC3gLUrw+1SU2mbupy7jYao2dmF4YeS7gC8AX1GAhpyeup9fFgBYHcHeSEfOctr3z4EUYb4EKcU+CCkmHXZAx1K5sQPCx4AvD4vwRXYD223YHkiadDGSMHl8G9eqU0PHMMBgqvcy4G2qssjS2i+DBIgDl8q6eF4BvADJGvpgUVZVOWnZM+NqEP5UgTsww69IRqDv2bMw8CKkiHQJ0pXr/W37myIYt5bX+Mgwv0Q9x5vjO3h2QvoFXsvkfgHP6UXKClo4+71IH8FQuD+PKiBsFJmHNFkc64w506MxxSwKGVfifx14/TCJnycAhIR/AdLB81L3uwl666XPO+fXge+rGrPq52RUARD25S8E3q3+vtftNYpdAuaTPJcAr1JJEA2T+MMGQNyF8Fm1bg2L+Jaw+gJS5JqbsrbaED+zATwd+BJS8nSE45SoJMT35exnKvFDdccoSYC604OnAu9DIntl4vhQ368D3oDkAjJP7+YVAD5yt6+KwgXBRpVleTDfDLwGmfo10CRPnlRA7DbkvcCvlfgTdG/hLrLIj5E4/8F5Jv4gJIA9+NOBC4DnuY0qWzm3STJf1BFKv5EBgG/1Ogy4EOkGnihwAKfTajpCr0CqeG/Jo74flAqInG//LmTa5Q7ODy4T8S1GUQPOAZ6txB+jey1gaQHg/dtzkdq9qIQWvi/d/hcSsTwdie59SoM8hYhYpqkCIrc5X1XXZ7yEXN90QL8MyVU8AHxWXVuQUPavGHKcf5ASwOfeL1DiW8arjCK/AbwHOBKpS1ipxB9XgJxNazjUSKgA25RzkQxXJ9/eRKddE12uvOlQM2DvVPfuLKSKdwUyz9AAnyBVSYcXQfWloQLM1TsN+IxyQRxYyEW2/H1g50pkVsEmJJ17bBu31qTEb4DnBvtQOgCYj3sIMojR2rQ6BXfWIjXyj7p/3wM8ErxvZ6SgcwFSDMKQAOT1/dnq1RwIfBfpSuqUqbR9WIgEvnJrC9RTIP52wEXBvdYide6/0J/XIeNT19E6GaOXdQ1SVz+MwJF95kZkXtHFwEmq5sboHsI2ALxGAVBKFWDNGcuQ4syrkemVK5EY+L+6ACfqwtXmNj4OKZ/emmybOLoR/7/IQIrrgE+qmrPgTjyF5Kghc/33oI95/nmVABbo2Qqpbnkz0q7dDiT24AmT6/y63XuqHr+sxX6MlGofqWBerJ6NN3i7dSWbdHyyqoGrGVCv36C8gMSJ+q8p8U33e4Ov4Sz6XsOi9rdbM7nUe1DEN85drMQfA36CdBS9GRkCHfPYqWbt7pWodByWDZO5Gxi5zWim7L7VBxxNM4PvIeX82/Q7WAfSOuCLyBzDU5D2tJjHHjUTqrqDnBEYlQ0AiePuLPTwoHSmV1HHqR0TpnBtePUjyLSy/YH3Aw/TSvw020iyucg8g6SMEiArYqAG2IYB6/0zVV+3y9/bjCKTeuuQ/r55wDd57HxDs2W2UNcxl/ud54TFxIC4xoh/EzKWZSqfPaxbvEPdvaORLuW6M3YtTvCUvNoBec9YDWrDGkiTZiiFelF/1pX0feX0s2nlRkwabJ/XDc6rCqghgx2WZ+wOGgGvQ0K3M3HVmi5usA6JFr5EjcTN9Pf79AisyKmSuM1VI+UeiVqOgZkgkzV65ch+1pfov3W84QzFK5HikG/rs+zShdh1R9zEGZONNleTlKuM8l6QeaP63lFGkiZG8hI3kM6BzGYoxsikklcBf0bqA+z3fuJpGBjbgVbuY1skzN5QY/hhdVETpP7gfjoPyehdx+Z0PoDFFeYCfySbugIT28uB55B+p44vkNlRARGqs12RRNrBwDOA3Zl8cGWndTnwaaTopC8JmVcJYEGZ1cj0rAPJLiHUIJtcQ+L22CfAdkZKx47SWMLmHf4uCfYiRs5C/BhSZ/lo2VWAicnLFQBZiaqs7ht6AgcgyaSXqnj37m7kJJ9PlFkh7ThyXsI5LjaSSnIpzyNiTA3sjjRXzErZNWw4rnoW6UYefSzhmcgppccxuWhkquNpLd18O/BG5LRwSLm2IM9xAAvQrAauykBH27PvAzyV9EbO2mDnOciZiDepMehnHMVTuHNG/J+rfXA9reLaBhlsQt7XORnEAmwzx9Rl69cNNIJOqNW/AikcnRUQfqrPsErq7yB1hfcFXgOjBAAL1FyPHJiUVWnViX26gbEz1j6k33UfR7ReayKtsPQSNRTHybiOoAhj4ixAcoDGBdIe/2aSZT6S/5/uhlvi6InAN5ApZskMVIqJ/WVK/CSl2EThVYDZAiuRrpu0pYAVgZwxA3fQiD8PCSUvYvLksulIujrwMySx1MzYQymUBPAu1RhSKPrslOMCJr4XIYWsvYBsTEX0EiQdvCUzm3Vgz/E7ZKbxWgbYUVzEcfF7I9G7zVO03A0Af1VuXh+oh06cfyzwLffd4hlKn3s11nEvAy4hL9LINdvgVciJolGKOtL0/u5IX2Ozi51hxH8tUipeY2YdQPa91yOVxwMnftEA4HXlD5C6vDR78I2wS5FSr4k2RLV+gBOQzqDGDPcxcSA7UY3bOsOoGk6SpIhXXX++I5HV0CuNNa4/T9fPGEuSJEqSJNb/v9x9ZrPPz3hn8DwDv4o6Lt5z7EnI0ClSMgx9L+AZyIwDE83PVUt9rA/7wwzFzwMnM+T5QUUGQCi2v4qcE5DG1DEPgs8jSZzt1RXdqQ+g2Xe7ila/wEiPik0TBPsjR7HMY/LcnjQMz5VIedfezPycQrvXzci5RQ+Tg2mhZQCAdxFnI/P3T3eb3m/U0HP7TOsG7B5rlPh/JyfTw8oCAIINPQQZ4HBgSkDoR6L4gtHnqwTITbt4mQBgEUPLnI0hpd5vR5o0TQcPcuS8EX890mv4G3I2NLJsAAhVAkj1zUkaN3hiYHhlOYbeDL61yCDsX5PDiaFlBYBJA5/Z21GDLq9DCjA9l3ow9AsIfzLYHUi4+GZyOi62zADoBIQ5wKFKmMUKjJBze0k5N4LPSJz0ARkjczJSvp3bETGjAIBOQAA5ZHK+xhEORnIBcRsiT0dV3Iq0h32tjXFaASBHQAi5eDbSh3C4BmkOQMbUeNFuKuJ+4FIFjyWk7kKSQ5chU8RqDKCgowJAOmCI2ujnnZAS7qMVFB4wETL6/hM9GKFUACiWC7lQQXEbrblHuyH5hhe5mEKCHH7xZ/f/iIIMiaaPwEZZ3UaQwNE1SFXQbXpdgvQNHIUUfMa0ijVPcPrd5iEViqMqALRWovGCJjIbcAu1CZYiVT9/BH6LZANn6fsPIcfzfyoV0LvoT5Bs31+Y3LblK3OtYONmJOEEEt7dBenajYrG/ZUEmCz+T6DVjh0x+UziOq308DxH6PGiGHsVADovc++OdxKh0175AQ4gncuPFJX7KwBMbkCdH0iEbm6jEXsVU4+NrQCQ8+ePgGOYXqze9u0HzlaoAFDAZT77kdPYD1MZtyPDpVLv2K0AMLhnT5CJHXtOof9DdzFCDoYcL/oejjIAjNgHIcWkvfjyvpPny+TkBPAKAP0B4IX0nrQx8X+W+v5xkfX/KAPA9HaMVBP3Ughi778VmSuYy/n/FQB6XwnS0bvfNPYiAt6NhIprRef+UQaAPfe+SL3/VOXexv1X6BWT09PAKwBMT//Ppbfp4BES8TuZAkf9KgA8dm3To+FXU8NvDTkv8aoA0Lv+Nxewm//vR9V9hlY7OhUAygGAnXp831tpHW6ZVAAoHxC6GX4/Qo6RKUydXwWA9AzFJnKOUFTWhxxVAJgen9PBBrAewguR1vBaGbm/kgCd1UKsOv/DZXP7KgBMfu4NbWwBSwpdgJz7Uyq3rwLA1EZgDUnzfrHs3F8BoL3lX0NO5FhFCdK9FQA6W/ioiG/3+nkdjMMKACUDwHKnCizkuxq4dhS4v1IB0uVLQGzr7i18sUcFgKnjADeqwRc7EPywi4FYAaBk1v/dSAMotA57vCkASQWAkgLA+gCuda9fj5xZHFcSYHSkwKWO21eN2r6MMgCM6DcgB0Ukzi1MKgCMjhrYCFykRuCKUdL/lRvYqvM/X3V/Y9Q2oAKA7ME9SOz/8aO2AdWEkFZUcI6CYT0jkASqAFAtAP4P2Gfkh7ZJSRQAAAAASUVORK5CYII=";

/** logo do Shark em branco, sem fundo */
export function SharkIcon({ className }: { className?: string }) {
  return <LogoIcon src={SHARK_LOGO} name="shark" className={className} />;
}

/* ======================= estilos ======================= */
const whiteCard = "rounded-[26px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-6";
const field =
  "h-11 rounded-full border-transparent bg-[#f2f2ee] px-4 text-ink placeholder:text-neutral-400 focus-visible:border-ink/20 focus-visible:ring-acid";
const selectClass =
  "h-11 w-full rounded-full border border-transparent bg-[#f2f2ee] px-4 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid";
const roundBtn = "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f2f2ee] text-ink transition-colors hover:bg-acid disabled:opacity-40 disabled:hover:bg-[#f2f2ee]";

function StatusChip({ status, className }: { status: Stage; className?: string }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs", STAGE_CHIP[status], className)}>{stageLabel(status)}</span>;
}

function DeadlineChip({ art }: { art: Art }) {
  if (!art.deadline) return null;
  if (isDone(art)) return <span className="text-xs text-neutral-500">Prazo {shortDate(art.deadline)}</span>;
  const d = daysUntil(art.deadline);
  const text = d < 0 ? `Atrasada ${-d}d` : d === 0 ? "Hoje" : d === 1 ? "Amanhã" : shortDate(art.deadline);
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs", d < 0 ? "bg-red-100 text-red-700" : d <= 2 ? "bg-acid text-ink" : "bg-[#f2f2ee] text-neutral-600")}>
      <CalendarDays className="h-3 w-3" /> {text}
    </span>
  );
}

/** detalhes da arte: etapa, piloto, extra */
const artTags = (a: Art) => [a.etapa ? `Etapa ${a.etapa}` : "", a.pilot ?? "", a.extra ? "Extra" : ""].filter(Boolean);

/** banner do cliente (imagem enviada ou cor) */
function Banner({ client, className, big }: { client: SharkClient; className?: string; big?: boolean }) {
  return (
    <div className={cn("relative aspect-[3/1] w-full overflow-hidden", big && "max-h-[340px]", className)} style={client.banner ? undefined : { background: `linear-gradient(120deg, ${client.color}, ${client.color}cc 55%, #0d0d0d)` }}>
      {client.banner ? (
        <img src={client.banner} alt={`Banner de ${client.name}`} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-end p-4 text-white">
          <span className={cn("font-medium tracking-tight drop-shadow", big ? "text-4xl sm:text-5xl" : "text-2xl")}>{client.name}</span>
          <span className="ml-auto flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-1 text-[11px] text-white/85">
            <ImagePlus className="h-3 w-3" /> sem banner
          </span>
        </div>
      )}
    </div>
  );
}

function Progress({ pct, dark }: { pct: number; dark?: boolean }) {
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-[#efefea]")}>
      <div className="h-full rounded-full bg-acid transition-all" style={{ width: `${Math.round(Math.min(1, pct) * 100)}%` }} />
    </div>
  );
}

/* ======================= Shark ======================= */
export function Shark({ store, tasksPanel, taskCount = 0 }: { store: SharkStore; tasksPanel?: ReactNode; taskCount?: number }) {
  const { clients, arts, payments, tab, setTab, openClient, setOpenClient } = store;
  const month = monthOf(todayIso());
  const received = payments.reduce((s, p) => s + p.amount, 0);
  const receivedMonth = payments.filter((p) => monthOf(p.date) === month).reduce((s, p) => s + p.amount, 0);
  const toReceive = clients.reduce((s, c) => s + (clientNumbers(c, arts, payments).toReceive ?? 0), 0);
  const open = arts.filter((a) => !isDone(a));
  const doneMonth = arts.filter((a) => isDone(a) && a.doneAt && monthOf(a.doneAt) === month).length;
  const inReview = open.filter((a) => a.status === "revisao").length;

  const TABS: { id: SharkTab; label: string; count: number }[] = [
    { id: "quadro", label: "Quadro", count: open.length },
    { id: "clientes", label: "Clientes", count: clients.length },
    { id: "controle", label: "Controle", count: payments.length },
    { id: "tarefas", label: "Atividades", count: open.length + taskCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-white p-1 [scrollbar-width:none]" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => {
                setTab(t.id);
                if (t.id === "clientes") setOpenClient(null);
              }}
              className={cn("shrink-0 rounded-full px-4 py-2 text-sm transition-colors sm:px-5", tab === t.id ? "bg-ink text-white" : "text-neutral-600 hover:text-ink")}
            >
              {t.label} <span className={cn("ml-1 text-xs", tab === t.id ? "text-acid" : "text-neutral-400")}>{t.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ---------- resumo ---------- */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4">
        <div className="col-span-2 rounded-[26px] bg-ink p-5 text-white sm:p-6 xl:col-span-1" data-testid="shark-recebido">
          <div className="flex items-start justify-between">
            <p className="text-sm text-white/60">Recebido</p>
            <SharkIcon className="h-7 w-7 text-acid" />
          </div>
          <p className="mt-2 whitespace-nowrap text-4xl font-light tracking-tight xl:text-[clamp(1.6rem,2.3vw,2.25rem)]">{brl.format(received)}</p>
          <p className="mt-1 text-xs text-white/55">
            {brl.format(receivedMonth)} neste mês · entra no Cofrinho
          </p>
        </div>
        <div className={cn(whiteCard, "p-4")}>
          <p className="text-sm text-neutral-500">A receber</p>
          <p className="mt-2 whitespace-nowrap text-2xl font-light sm:text-3xl">{brl.format(toReceive)}</p>
          <p className="mt-1 text-xs text-neutral-500">artes feitas − pagamentos</p>
        </div>
        <div className={cn(whiteCard, "p-4")}>
          <p className="text-sm text-neutral-500">Em andamento</p>
          <p className="mt-2 text-4xl font-light">{open.length}</p>
          <p className="mt-1 text-xs text-neutral-500">{inReview} em revisão</p>
        </div>
        <div className="col-span-2 rounded-[26px] bg-acid p-5 text-ink sm:p-6 xl:col-span-1">
          <p className="text-sm text-ink/60">Artes feitas no mês</p>
          <p className="mt-2 text-4xl font-light">{doneMonth}</p>
          <p className="mt-1 text-xs text-ink/70">{arts.filter(isDone).length} no total</p>
        </div>
      </div>

      {tab === "quadro" && <Board store={store} />}
      {tab === "clientes" && (openClient != null && clients.some((c) => c.id === openClient) ? <ClientPage store={store} id={openClient} /> : <ClientsGrid store={store} />)}
      {tab === "controle" && <Controle store={store} />}
      {tab === "tarefas" && (
        <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
          <ArtActivities store={store} />
          {tasksPanel}
        </div>
      )}
    </div>
  );
}

/* ======================= Quadro (kanban) ======================= */
function NewArtForm({ store, onClose, defaultClient }: { store: SharkStore; onClose: () => void; defaultClient?: number }) {
  const { clients, nextNo, addArt } = store;
  const [clientId, setClientId] = useState(defaultClient ?? clients[0]?.id ?? 0);
  const c = clients.find((x) => x.id === clientId);
  const [title, setTitle] = useState("");
  const [etapa, setEtapa] = useState(c?.currentStage ?? 1);
  const [pilot, setPilot] = useState("");
  const [extra, setExtra] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [status, setStatus] = useState<Stage>("briefing");
  const ctl = c?.control;
  const byStage = ctl?.kind === "pilotos" || ctl?.kind === "etapas_extras";

  const pickClient = (id: number) => {
    setClientId(id);
    const nc = clients.find((x) => x.id === id);
    setEtapa(nc?.currentStage ?? 1);
    setPilot(nc?.control.kind === "pilotos" ? nc.control.pilots[0]?.name ?? "" : "");
    setExtra(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!c) return;
    addArt({
      clientId: c.id,
      title: title.trim(),
      status,
      etapa: byStage ? etapa : undefined,
      pilot: ctl?.kind === "pilotos" ? pilot || ctl.pilots[0]?.name : undefined,
      extra: ctl?.kind === "etapas_extras" ? extra : undefined,
      deadline: deadline || undefined,
    });
    setTitle("");
    onClose();
  };

  if (!c)
    return (
      <div className={whiteCard}>
        <p className="text-sm text-neutral-500">Cadastre um cliente primeiro (aba Clientes).</p>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className={cn(whiteCard, "animate-in fade-in slide-in-from-top-2")} aria-label="Nova arte">
      <div className="flex items-center justify-between">
        <p className="text-2xl font-light">
          Nova arte <span className="text-neutral-400">· Arte {nextNo(c.id)}</span>
        </p>
        <Button type="button" variant="ghost" size="icon" className="rounded-full" onClick={onClose} aria-label="Fechar">
          <X />
        </Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="art-cliente">Cliente</Label>
          <select id="art-cliente" value={clientId} onChange={(e) => pickClient(Number(e.target.value))} className={selectClass}>
            {clients.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="art-titulo">Descrição (opcional)</Label>
          <Input id="art-titulo" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: post do grid" className={field} />
        </div>
        {byStage && (
          <div className="space-y-1.5">
            <Label htmlFor="art-etapa">Etapa</Label>
            <select id="art-etapa" value={etapa} onChange={(e) => setEtapa(Number(e.target.value))} className={selectClass}>
              {Array.from({ length: (ctl as { stages: number }).stages }, (_, i) => (
                <option key={i} value={i + 1}>
                  Etapa {i + 1}
                </option>
              ))}
            </select>
          </div>
        )}
        {ctl?.kind === "pilotos" && (
          <div className="space-y-1.5">
            <Label htmlFor="art-piloto">Piloto</Label>
            <select id="art-piloto" value={pilot || ctl.pilots[0]?.name} onChange={(e) => setPilot(e.target.value)} className={selectClass}>
              {ctl.pilots.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </select>
          </div>
        )}
        {ctl?.kind === "etapas_extras" && (
          <label className="flex h-11 items-center gap-2 self-end rounded-full bg-[#f2f2ee] px-4 text-sm">
            <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} className="accent-[rgb(var(--acid))]" /> Arte extra
          </label>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="art-prazo">Prazo (opcional)</Label>
          <Input id="art-prazo" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="art-status">Começa em</Label>
          <select id="art-status" value={status} onChange={(e) => setStatus(e.target.value as Stage)} className={selectClass}>
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="mt-4 flex justify-end">
        <Button type="submit" variant="dark" className="h-11 px-5">
          <Plus /> Criar Arte {nextNo(c.id)}
        </Button>
      </div>
    </form>
  );
}

function Board({ store }: { store: SharkStore }) {
  const { clients, arts, setStatus, removeArt } = store;
  const [filter, setFilter] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [showAllDone, setShowAllDone] = useState(false);
  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients]);

  const q = query.trim().toLowerCase();
  const visible = arts.filter((a) => {
    if (filter !== "all" && a.clientId !== filter) return false;
    if (!q) return true;
    const c = clientById.get(a.clientId);
    return `${artName(a)} ${a.title} ${c?.name ?? ""} ${artTags(a).join(" ")}`.toLowerCase().includes(q);
  });

  const drop = (stage: Stage) => {
    if (dragId != null) setStatus(dragId, stage);
    setDragId(null);
    setOver(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex max-w-full gap-1.5 overflow-x-auto [scrollbar-width:none]">
          <button onClick={() => setFilter("all")} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-sm", filter === "all" ? "bg-ink text-white" : "bg-white text-neutral-600")}>
            Todos
          </button>
          {clients.map((c) => (
            <button key={c.id} onClick={() => setFilter(c.id)} className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm", filter === c.id ? "bg-ink text-white" : "bg-white text-neutral-600")}>
              <i className="h-2 w-2 rounded-full" style={{ background: c.color }} /> {c.name}
            </button>
          ))}
        </div>
        <div className="relative min-w-[160px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <Label htmlFor="shark-busca" className="sr-only">
            Buscar arte
          </Label>
          <Input id="shark-busca" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar arte ou cliente" className={cn(field, "h-10 bg-white pl-10")} />
        </div>
        <Button variant="lime" className="ml-auto h-10 px-4" onClick={() => setShowForm((v) => !v)}>
          <Plus /> Nova arte
        </Button>
      </div>

      {showForm && <NewArtForm store={store} onClose={() => setShowForm(false)} defaultClient={filter === "all" ? undefined : filter} />}

      <p className="hidden px-1 text-xs text-neutral-500 lg:block">
        <GripVertical className="mr-1 inline h-3.5 w-3.5" />
        Clique e arraste as artes entre as colunas.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="kanban">
        {STAGES.map((s, si) => {
          let list = visible.filter((a) => a.status === s.id);
          if (s.id === "entregue") list = [...list].sort((a, b) => ((b.doneAt ?? "") + b.id > (a.doneAt ?? "") + a.id ? 1 : -1));
          const hidden = s.id === "entregue" && !showAllDone ? Math.max(0, list.length - 6) : 0;
          if (hidden) list = list.slice(0, 6);
          return (
            <section
              key={s.id}
              data-stage={s.id}
              aria-label={s.label}
              onDragOver={(e) => {
                if (dragId == null) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== s.id) setOver(s.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((o) => (o === s.id ? null : o));
              }}
              onDrop={(e) => {
                e.preventDefault();
                drop(s.id);
              }}
              className={cn("rounded-[26px] bg-[#f6f6f3] p-3 transition-colors", over === s.id && "bg-acid-soft ring-2 ring-acid")}
            >
              <div className="flex items-center justify-between px-2 pb-3 pt-1">
                <div>
                  <p className="font-medium">{s.label}</p>
                  <p className="text-xs text-neutral-500">{s.hint}</p>
                </div>
                <span className={cn("grid h-7 min-w-7 place-items-center rounded-full px-2 text-xs", s.id === "entregue" ? "bg-ink text-white" : "bg-white")}>{visible.filter((a) => a.status === s.id).length}</span>
              </div>
              <div className="space-y-2.5">
                {list.length === 0 && <p className="rounded-2xl border border-dashed border-neutral-300 px-3 py-6 text-center text-xs text-neutral-400">{over === s.id ? "Solte aqui" : "Nada por aqui"}</p>}
                {list.map((a) => {
                  const c = clientById.get(a.clientId);
                  return (
                    <article
                      key={a.id}
                      draggable
                      data-art={artName(a)}
                      onDragStart={(e) => {
                        setDragId(a.id);
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(a.id));
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOver(null);
                      }}
                      className={cn("group rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] lg:cursor-grab lg:active:cursor-grabbing", dragId === a.id && "opacity-40")}
                    >
                      <div className="flex items-start gap-2">
                        <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c?.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium leading-tight">
                            {artName(a)}
                            {a.title && <span className="font-normal text-neutral-500"> · {a.title}</span>}
                          </p>
                          <button onClick={() => c && store.goClient(c.id)} className="text-xs text-neutral-500 hover:text-ink hover:underline">
                            {c?.name}
                          </button>
                        </div>
                        <GripVertical className="hidden h-4 w-4 shrink-0 text-neutral-300 lg:block" />
                        <button onClick={() => removeArt(a.id)} aria-label={`Excluir ${artName(a)}`} className="rounded-full p-1 text-neutral-300 hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {(artTags(a).length > 0 || a.deadline) && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          {artTags(a).map((t) => (
                            <span key={t} className={cn("rounded-full px-2 py-0.5 text-[11px]", t === "Extra" ? "bg-[#ece4ff] text-[#5b34b8]" : "bg-[#f2f2ee] text-neutral-600")}>
                              {t}
                            </span>
                          ))}
                          <DeadlineChip art={a} />
                        </div>
                      )}
                      {/* setas: só no celular / tablet */}
                      <div className="mt-3 flex items-center justify-between lg:hidden">
                        <button aria-label="Voltar etapa" disabled={si === 0} onClick={() => setStatus(a.id, STAGES[si - 1].id)} className={roundBtn}>
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                        <span className="text-[11px] text-neutral-400">{s.label}</span>
                        <button aria-label="Avançar etapa" disabled={si === STAGES.length - 1} onClick={() => setStatus(a.id, STAGES[si + 1].id)} className={roundBtn}>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
                {hidden > 0 && (
                  <button onClick={() => setShowAllDone(true)} className="w-full rounded-full bg-white py-2 text-xs text-neutral-600 hover:text-ink">
                    + {hidden} entregue(s) — ver todas
                  </button>
                )}
                {s.id === "entregue" && showAllDone && list.length > 6 && (
                  <button onClick={() => setShowAllDone(false)} className="w-full rounded-full bg-white py-2 text-xs text-neutral-600 hover:text-ink">
                    Mostrar só as recentes
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ======================= Clientes ======================= */
const emptyClient = (id: number, color: string): SharkClient => ({
  id,
  name: "Novo cliente",
  color,
  contact: "",
  email: "",
  phone: "",
  location: "",
  notes: "",
  featured: false,
  price: null,
  control: { kind: "contador", target: 100 },
  currentStage: 1,
});

function ClientsGrid({ store }: { store: SharkStore }) {
  const { clients, setClients, arts, payments, setOpenClient } = store;
  const featured = clients.filter((c) => c.featured);
  const others = clients.filter((c) => !c.featured);

  const create = () => {
    const id = Date.now();
    setClients((l) => [...l, emptyClient(id, CLIENT_COLORS[l.length % CLIENT_COLORS.length])]);
    setOpenClient(id);
    setEditingNew(id);
  };
  useEffect(() => {
    if (takeIntent("novo-projeto-shark")) create();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-sm text-neutral-500">
          {featured.length} em destaque{others.length ? ` · ${others.length} outro(s)` : ""}
        </p>
        <Button variant="dark" size="sm" className="h-9 rounded-full px-3.5" onClick={create}>
          <Plus className="h-4 w-4" /> Novo cliente
        </Button>
      </div>

      {featured.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          {featured.map((c) => {
            const n = clientNumbers(c, arts, payments);
            const sum = controlSummary(c, arts);
            return (
              <button key={c.id} onClick={() => setOpenClient(c.id)} className="group overflow-hidden rounded-[26px] bg-white text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-transform hover:-translate-y-0.5" aria-label={`Abrir ${c.name}`}>
                <Banner client={c} className="transition-transform duration-500 group-hover:scale-[1.02]" />
                <div className="p-5">
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-xl font-medium">{c.name}</p>
                    <Star className="h-4 w-4 fill-acid text-acid" aria-label="Destaque" />
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">{CONTROL_LABEL[c.control.kind]}</p>
                  <p className="mt-3 text-sm">{sum.text}</p>
                  {sum.pct != null && (
                    <div className="mt-2">
                      <Progress pct={sum.pct} />
                    </div>
                  )}
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-2xl bg-[#f6f6f3] px-2 py-2">
                      <p className="text-lg font-light">{n.done}</p>
                      <p className="text-[11px] text-neutral-500">feitas</p>
                    </div>
                    <div className="rounded-2xl bg-[#f6f6f3] px-2 py-2">
                      <p className="text-lg font-light">{n.open}</p>
                      <p className="text-[11px] text-neutral-500">em aberto</p>
                    </div>
                    <div className="rounded-2xl bg-[#f6f6f3] px-1 py-2">
                      <p className="truncate text-sm font-medium leading-7">{brl.format(n.received).replace(",00", "")}</p>
                      <p className="text-[11px] text-neutral-500">recebido</p>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {others.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {others.map((c) => {
            const sum = controlSummary(c, arts);
            return (
              <button key={c.id} onClick={() => setOpenClient(c.id)} className="flex items-center gap-3 overflow-hidden rounded-[22px] bg-white p-3 text-left hover:ring-2 hover:ring-acid" aria-label={`Abrir ${c.name}`}>
                {c.banner ? (
                  <img src={c.banner} alt="" className="h-12 w-20 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-sm font-medium text-white" style={{ background: c.color }}>
                    {initials(c.name)}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block truncate text-xs text-neutral-500">{sum.text}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      {clients.length === 0 && <p className={cn(whiteCard, "text-sm text-neutral-500")}>Nenhum cliente ainda.</p>}
    </div>
  );
}

/* abre o editor direto quando o cliente acabou de ser criado */
let editingNewId: number | null = null;
const setEditingNew = (id: number) => {
  editingNewId = id;
};

/** reduz a imagem para no máx. 1800px de largura (o banner fica leve) */
function readBanner(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const w = Math.min(1800, img.width);
        const h = Math.round((img.height * w) / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.88));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ClientPage({ store, id }: { store: SharkStore; id: number }) {
  const { clients, setClients, arts, payments, setOpenClient, setArts, setPayments } = store;
  const c = clients.find((x) => x.id === id)!;
  const [editing, setEditing] = useState(() => editingNewId === id);
  useEffect(() => {
    editingNewId = null;
  }, []);
  const n = clientNumbers(c, arts, payments);
  const update = (patch: Partial<SharkClient>) => setClients((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const remove = () => {
    if (!window.confirm(`Excluir ${c.name}? As artes e pagamentos desse cliente também serão apagados.`)) return;
    setArts((l) => l.filter((a) => a.clientId !== id));
    setPayments((l) => l.filter((p) => p.clientId !== id));
    setClients((l) => l.filter((x) => x.id !== id));
    setOpenClient(null);
  };

  return (
    <div className="space-y-5" data-testid="cliente-detalhe">
      <div className="flex items-center gap-2">
        <Button variant="light" className="h-10 px-4" onClick={() => setOpenClient(null)}>
          <ArrowLeft /> Clientes
        </Button>
        <Button variant={editing ? "dark" : "lime"} className="ml-auto h-10 px-4" onClick={() => setEditing((v) => !v)}>
          {editing ? <X /> : <Pencil />} {editing ? "Fechar edição" : "Editar cliente"}
        </Button>
      </div>

      <div className="overflow-hidden rounded-[26px] bg-white">
        <Banner client={c} big />
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3 p-5 sm:p-6">
          <div className="min-w-0 flex-1">
            <h2 className="text-3xl font-light tracking-tight">{c.name}</h2>
            <p className="mt-1 text-sm text-neutral-500">
              {CONTROL_LABEL[c.control.kind]}
              {c.price ? ` · ${brl.format(c.price)} por arte` : " · valor por arte não definido"}
            </p>
          </div>
          <ul className="space-y-1.5 text-sm text-neutral-600">
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-neutral-400" /> {c.location || <span className="text-neutral-400">Local não informado</span>}
            </li>
            {c.contact && (
              <li className="flex items-center gap-2">
                <User className="h-4 w-4 text-neutral-400" /> {c.contact}
              </li>
            )}
            {c.email && (
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-neutral-400" /> {c.email}
              </li>
            )}
            {c.phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-neutral-400" /> {c.phone}
              </li>
            )}
          </ul>
          {c.notes && <p className="w-full rounded-2xl bg-[#f6f6f3] px-4 py-3 text-sm text-neutral-600">{c.notes}</p>}
        </div>
      </div>

      {editing && <ClientEditor client={c} onSave={(patch) => { update(patch); setEditing(false); }} onCancel={() => setEditing(false)} onDelete={remove} />}

      <div className="grid gap-3 sm:grid-cols-4 sm:gap-5">
        <div className="rounded-[26px] bg-ink p-5 text-white">
          <p className="text-sm text-white/60">Recebido</p>
          <p className="mt-1 whitespace-nowrap text-2xl font-light">{brl.format(n.received)}</p>
          <p className="text-xs text-white/50">{brl.format(n.receivedMonth)} neste mês</p>
        </div>
        <div className={cn(whiteCard, "p-5")}>
          <p className="text-sm text-neutral-500">A receber</p>
          <p className="mt-1 whitespace-nowrap text-2xl font-light">{n.toReceive == null ? "—" : brl.format(n.toReceive)}</p>
          <p className="text-xs text-neutral-500">{n.toReceive == null ? "defina o valor por arte" : `${brl.format(n.produced)} produzido`}</p>
        </div>
        <div className={cn(whiteCard, "p-5")}>
          <p className="text-sm text-neutral-500">Artes feitas</p>
          <p className="mt-1 text-2xl font-light">{n.done}</p>
          <p className="text-xs text-neutral-500">{n.doneMonth} neste mês</p>
        </div>
        <div className={cn(whiteCard, "p-5")}>
          <p className="text-sm text-neutral-500">Em andamento</p>
          <p className="mt-1 text-2xl font-light">{n.open}</p>
          <p className="text-xs text-neutral-500">no quadro</p>
        </div>
      </div>

      <ControlWidget store={store} client={c} update={update} />

      <div className="grid gap-5 xl:grid-cols-2">
        <Payments store={store} clientId={c.id} />
        <ArtHistory store={store} clientId={c.id} />
      </div>
    </div>
  );
}

function ClientEditor({ client, onSave, onCancel, onDelete }: { client: SharkClient; onSave: (p: Partial<SharkClient>) => void; onCancel: () => void; onDelete: () => void }) {
  const [d, setD] = useState<SharkClient>(client);
  const [price, setPrice] = useState(client.price ? String(client.price).replace(".", ",") : "");
  const [err, setErr] = useState("");
  const set = (patch: Partial<SharkClient>) => setD((x) => ({ ...x, ...patch }));
  const ctl = d.control;

  const pickBanner = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setErr("Escolha uma imagem (JPG, PNG ou WEBP).");
    try {
      set({ banner: await readBanner(file) });
      setErr("");
    } catch {
      setErr("Não consegui ler essa imagem.");
    }
  };

  const setKind = (kind: Control["kind"]) => {
    if (kind === ctl.kind) return;
    const next: Control =
      kind === "contador"
        ? { kind, target: 100 }
        : kind === "pilotos"
          ? { kind, stages: 12, pilots: [{ name: "Piloto 1", perStage: 1 }] }
          : kind === "etapas_extras"
            ? { kind, stages: 12, min: 5, max: 6 }
            : { kind: "livre" };
    set({ control: next });
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!d.name.trim()) return setErr("Dê um nome ao cliente.");
    const p = price.trim() ? parseBRL(price) : null;
    if (price.trim() && p == null) return setErr("Valor por arte inválido.");
    if (ctl.kind === "pilotos" && ctl.pilots.some((x) => !x.name.trim())) return setErr("Todo piloto precisa de nome.");
    const stages = ctl.kind === "pilotos" || ctl.kind === "etapas_extras" ? ctl.stages : 1;
    onSave({ ...d, name: d.name.trim(), price: p, currentStage: Math.min(d.currentStage, stages) });
  };

  const num = (v: string, min = 1) => Math.max(min, Math.floor(Number(v) || min));

  return (
    <form onSubmit={save} noValidate className={cn(whiteCard, "animate-in fade-in slide-in-from-top-2 space-y-6")} aria-label="Editar cliente">
      <p className="text-2xl font-light">Editar cliente</p>

      {/* banner */}
      <div className="space-y-2">
        <Label>Banner</Label>
        <div className="overflow-hidden rounded-2xl ring-1 ring-black/5">
          <Banner client={d} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-acid px-4 text-sm font-medium text-ink hover:bg-acid-600">
            <ImagePlus className="h-4 w-4" /> {d.banner ? "Trocar banner" : "Enviar banner"}
            <input type="file" accept="image/*" className="sr-only" aria-label="Arquivo do banner" onChange={(e) => pickBanner(e.target.files?.[0])} />
          </label>
          {d.banner && (
            <Button type="button" variant="light" className="h-10 px-4" onClick={() => set({ banner: undefined })}>
              <Trash2 /> Remover banner
            </Button>
          )}
          <span className="text-xs text-neutral-500">Ideal: 1500 × 500 px (3:1).</span>
        </div>
        {!d.banner && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-neutral-500">Cor enquanto não há banner:</span>
            {CLIENT_COLORS.map((col) => (
              <button type="button" key={col} aria-label={`Cor ${col}`} onClick={() => set({ color: col })} className={cn("h-7 w-7 rounded-full ring-offset-2", d.color === col && "ring-2 ring-ink")} style={{ background: col }} />
            ))}
          </div>
        )}
      </div>

      {/* dados */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="cl-nome">Nome do cliente</Label>
          <Input id="cl-nome" value={d.name} onChange={(e) => set({ name: e.target.value })} className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-contato">Contato</Label>
          <Input id="cl-contato" value={d.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="Nome de quem fala com você" className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-local">Local</Label>
          <Input id="cl-local" value={d.location} onChange={(e) => set({ location: e.target.value })} placeholder="Cidade / UF" className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-email">E-mail</Label>
          <Input id="cl-email" type="email" value={d.email} onChange={(e) => set({ email: e.target.value })} className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-fone">Telefone</Label>
          <Input id="cl-fone" value={d.phone} onChange={(e) => set({ phone: e.target.value })} className={field} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cl-preco">Valor por arte</Label>
          <Input id="cl-preco" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="R$ 0,00" className={field} />
        </div>
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
          <Label htmlFor="cl-notas">Observações</Label>
          <textarea id="cl-notas" value={d.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} className="w-full rounded-2xl bg-[#f2f2ee] px-4 py-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-acid" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={d.featured} onChange={(e) => set({ featured: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--acid))]" /> Cliente em destaque
        </label>
      </div>

      {/* controle */}
      <div className="space-y-3 rounded-2xl bg-[#f6f6f3] p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cl-controle">Método de controle</Label>
            <select id="cl-controle" value={ctl.kind} onChange={(e) => setKind(e.target.value as Control["kind"])} className={cn(selectClass, "bg-white")}>
              {(Object.keys(CONTROL_LABEL) as Control["kind"][]).map((k) => (
                <option key={k} value={k}>
                  {CONTROL_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          {ctl.kind === "contador" && (
            <div className="space-y-1.5">
              <Label htmlFor="cl-meta">Meta de artes</Label>
              <Input id="cl-meta" type="number" min={1} value={ctl.target} onChange={(e) => set({ control: { ...ctl, target: num(e.target.value) } })} className={cn(field, "bg-white")} />
            </div>
          )}
          {(ctl.kind === "pilotos" || ctl.kind === "etapas_extras") && (
            <div className="space-y-1.5">
              <Label htmlFor="cl-etapas">Número de etapas</Label>
              <Input id="cl-etapas" type="number" min={1} value={ctl.stages} onChange={(e) => set({ control: { ...ctl, stages: num(e.target.value) } })} className={cn(field, "bg-white")} />
            </div>
          )}
        </div>
        {ctl.kind === "etapas_extras" && (
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <div className="space-y-1.5">
              <Label htmlFor="cl-min">Artes por etapa (mín.)</Label>
              <Input id="cl-min" type="number" min={1} value={ctl.min} onChange={(e) => { const v = num(e.target.value); set({ control: { ...ctl, min: v, max: Math.max(v, ctl.max) } }); }} className={cn(field, "bg-white")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-max">(máx.)</Label>
              <Input id="cl-max" type="number" min={ctl.min} value={ctl.max} onChange={(e) => set({ control: { ...ctl, max: Math.max(ctl.min, num(e.target.value)) } })} className={cn(field, "bg-white")} />
            </div>
          </div>
        )}
        {ctl.kind === "pilotos" && (
          <div className="space-y-2">
            <p className="text-sm text-neutral-600">Pilotos e artes por etapa</p>
            {ctl.pilots.map((p, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input aria-label={`Nome do piloto ${i + 1}`} value={p.name} onChange={(e) => set({ control: { ...ctl, pilots: ctl.pilots.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) } })} className={cn(field, "bg-white")} />
                <Input aria-label={`Artes por etapa de ${p.name}`} type="number" min={1} value={p.perStage} onChange={(e) => set({ control: { ...ctl, pilots: ctl.pilots.map((x, j) => (j === i ? { ...x, perStage: num(e.target.value) } : x)) } })} className={cn(field, "w-24 bg-white")} />
                <button type="button" aria-label={`Remover ${p.name}`} disabled={ctl.pilots.length === 1} onClick={() => set({ control: { ...ctl, pilots: ctl.pilots.filter((_, j) => j !== i) } })} className={cn(roundBtn, "bg-white")}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <Button type="button" variant="light" size="sm" className="h-9 rounded-full bg-white px-3.5" onClick={() => set({ control: { ...ctl, pilots: [...ctl.pilots, { name: `Piloto ${ctl.pilots.length + 1}`, perStage: 1 }] } })}>
              <Plus className="h-4 w-4" /> Piloto
            </Button>
          </div>
        )}
      </div>

      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" className="h-11 px-4 text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onDelete}>
          <Trash2 /> Excluir cliente
        </Button>
        <Button type="button" variant="light" className="ml-auto h-11 px-5" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" variant="dark" className="h-11 px-5">
          <Check /> Salvar
        </Button>
      </div>
    </form>
  );
}

/* ======================= métodos de controle ======================= */
function ControlWidget({ store, client: c, update }: { store: SharkStore; client: SharkClient; update: (p: Partial<SharkClient>) => void }) {
  const { arts, addArt, removeArt } = store;
  const ctl = c.control;
  const done = arts.filter((a) => a.clientId === c.id && isDone(a));

  /** +1: cria uma arte já entregue · −1: apaga a última entregue que bate com o filtro */
  const plus = (extra: Partial<Art> = {}) => addArt({ clientId: c.id, title: "", status: "entregue", ...extra });
  const minus = (match: (a: Art) => boolean) => {
    const last = [...done].filter(match).sort((a, b) => b.id - a.id)[0];
    if (last) removeArt(last.id);
  };

  const Counter = ({ label, value, of, onPlus, onMinus, hint }: { label: string; value: number; of?: string; onPlus: () => void; onMinus: () => void; hint?: string }) => (
    <div className="flex items-center gap-3 rounded-2xl bg-[#f6f6f3] p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{label}</p>
        {hint && <p className="text-xs text-neutral-500">{hint}</p>}
      </div>
      <button aria-label={`Menos uma arte ${label}`} onClick={onMinus} disabled={value === 0} className={cn(roundBtn, "bg-white")}>
        <Minus className="h-4 w-4" />
      </button>
      <span className="min-w-[3.5rem] text-center text-xl font-light tabular-nums">
        {value}
        {of && <span className="text-sm text-neutral-400">/{of}</span>}
      </span>
      <button aria-label={`Mais uma arte ${label}`} onClick={onPlus} className={cn(roundBtn, "bg-ink text-white hover:bg-ink hover:text-acid")}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );

  const StagePicker = ({ stages }: { stages: number }) => (
    <div className="flex items-center gap-2">
      <button aria-label="Etapa anterior" disabled={c.currentStage <= 1} onClick={() => update({ currentStage: c.currentStage - 1 })} className={roundBtn}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[6.5rem] text-center text-sm font-medium" data-testid="etapa-atual">
        Etapa {c.currentStage} <span className="text-neutral-400">de {stages}</span>
      </span>
      <button aria-label="Próxima etapa" disabled={c.currentStage >= stages} onClick={() => update({ currentStage: c.currentStage + 1 })} className={roundBtn}>
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );

  return (
    <section className={whiteCard} aria-label="Controle de artes" data-testid="controle-cliente">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-light">Controle de artes</p>
          <p className="text-sm text-neutral-500">{CONTROL_LABEL[ctl.kind]} · o + registra uma arte entregue (aparece no histórico e no quadro)</p>
        </div>
        {(ctl.kind === "pilotos" || ctl.kind === "etapas_extras") && <StagePicker stages={ctl.stages} />}
      </div>

      {ctl.kind === "contador" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-end gap-4">
            <p className="text-6xl font-light tabular-nums" data-testid="contador-valor">
              {done.length}
              <span className="text-2xl text-neutral-400">/{ctl.target}</span>
            </p>
            <div className="ml-auto flex gap-2">
              <button aria-label="Menos uma arte" disabled={done.length === 0} onClick={() => minus(() => true)} className={cn(roundBtn, "h-12 w-12")}>
                <Minus className="h-5 w-5" />
              </button>
              <button aria-label="Mais uma arte" onClick={() => plus()} className={cn(roundBtn, "h-12 w-12 bg-ink text-white hover:bg-ink hover:text-acid")}>
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
          <Progress pct={done.length / ctl.target} />
          <div className="grid grid-cols-[repeat(20,minmax(0,1fr))] gap-1" aria-hidden>
            {Array.from({ length: Math.min(ctl.target, 200) }, (_, i) => (
              <i key={i} className={cn("aspect-square rounded-[4px]", i < done.length ? "bg-acid" : "bg-[#efefea]")} />
            ))}
          </div>
          <p className="text-xs text-neutral-500">{done.length >= ctl.target ? "Meta batida! 🎉" : `Faltam ${ctl.target - done.length} arte(s).`}</p>
        </div>
      )}

      {ctl.kind === "pilotos" && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {ctl.pilots.map((p) => {
              const v = doneIn(arts, c.id, c.currentStage, { pilot: p.name });
              return (
                <Counter
                  key={p.name}
                  label={p.name}
                  value={v}
                  of={String(p.perStage)}
                  hint={`${p.perStage} arte(s) por etapa${v >= p.perStage ? " · completo ✓" : ""}`}
                  onPlus={() => plus({ etapa: c.currentStage, pilot: p.name })}
                  onMinus={() => minus((a) => a.etapa === c.currentStage && a.pilot === p.name)}
                />
              );
            })}
          </div>
          <StageTable
            stages={ctl.stages}
            current={c.currentStage}
            onPick={(s) => update({ currentStage: s })}
            cols={ctl.pilots.map((p) => ({ label: p.name, need: `${p.perStage}`, get: (s: number) => doneIn(arts, c.id, s, { pilot: p.name }), ok: (v: number) => v >= p.perStage }))}
          />
        </div>
      )}

      {ctl.kind === "etapas_extras" && (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <Counter
              label="Artes da etapa"
              value={doneIn(arts, c.id, c.currentStage, { extra: false })}
              of={ctl.min === ctl.max ? `${ctl.min}` : `${ctl.min}-${ctl.max}`}
              hint={`de ${ctl.min} a ${ctl.max} por etapa`}
              onPlus={() => plus({ etapa: c.currentStage, extra: false })}
              onMinus={() => minus((a) => a.etapa === c.currentStage && !a.extra)}
            />
            <Counter
              label="Artes extras"
              value={doneIn(arts, c.id, c.currentStage, { extra: true })}
              hint="fora do pacote da etapa"
              onPlus={() => plus({ etapa: c.currentStage, extra: true })}
              onMinus={() => minus((a) => a.etapa === c.currentStage && Boolean(a.extra))}
            />
          </div>
          <StageTable
            stages={ctl.stages}
            current={c.currentStage}
            onPick={(s) => update({ currentStage: s })}
            cols={[
              { label: "Artes", need: ctl.min === ctl.max ? `${ctl.min}` : `${ctl.min}-${ctl.max}`, get: (s: number) => doneIn(arts, c.id, s, { extra: false }), ok: (v: number) => v >= ctl.min },
              { label: "Extras", need: "", get: (s: number) => doneIn(arts, c.id, s, { extra: true }), ok: () => false },
            ]}
          />
        </div>
      )}

      {ctl.kind === "livre" && (
        <div className="mt-5 max-w-md">
          <Counter label="Artes feitas" value={done.length} onPlus={() => plus()} onMinus={() => minus(() => true)} />
        </div>
      )}
    </section>
  );
}

function StageTable({ stages, current, onPick, cols }: { stages: number; current: number; onPick: (s: number) => void; cols: { label: string; need: string; get: (s: number) => number; ok: (v: number) => boolean }[] }) {
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-2xl ring-1 ring-black/5">
      <table className="sticky-first w-full min-w-[420px] text-sm">
        <thead className="bg-[#f6f6f3] text-left text-xs text-neutral-500">
          <tr>
            <th className="px-3 py-2 font-normal">Etapa</th>
            {cols.map((c) => (
              <th key={c.label} className="px-3 py-2 text-center font-normal">
                {c.label}
                {c.need && <span className="text-neutral-400"> ({c.need})</span>}
              </th>
            ))}
            <th className="px-3 py-2 text-right font-normal">Total</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: stages }, (_, i) => i + 1).map((s) => {
            const vals = cols.map((c) => c.get(s));
            return (
              <tr key={s} onClick={() => onPick(s)} className={cn("cursor-pointer border-t border-black/5 hover:bg-[#fafaf7]", s === current && "bg-acid-soft hover:bg-acid-soft")}>
                <td className="px-3 py-1.5">Etapa {s}</td>
                {cols.map((c, j) => (
                  <td key={c.label} className="px-3 py-1.5 text-center tabular-nums">
                    <span className={cn(c.ok(vals[j]) && "font-medium")}>{vals[j]}</span>
                    {c.ok(vals[j]) && <Check className="ml-1 inline h-3.5 w-3.5 text-emerald-600" />}
                  </td>
                ))}
                <td className="px-3 py-1.5 text-right tabular-nums text-neutral-500">{vals.reduce((a, b) => a + b, 0)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ======================= pagamentos e histórico ======================= */
function Payments({ store, clientId }: { store: SharkStore; clientId?: number }) {
  const { clients, payments, setPayments } = store;
  const [pick, setPick] = useState(clientId ?? clients[0]?.id ?? 0);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const cid = clientId ?? pick;
  const list = payments.filter((p) => clientId == null || p.clientId === clientId).sort((a, b) => (a.date === b.date ? b.id - a.id : a.date < b.date ? 1 : -1));
  const name = (id: number) => clients.find((c) => c.id === id)?.name ?? "—";

  const add = (e: FormEvent) => {
    e.preventDefault();
    const v = parseBRL(amount);
    if (!v) return setErr("Informe o valor recebido.");
    if (!clients.some((c) => c.id === cid)) return setErr("Escolha o cliente.");
    setPayments((l) => [...l, { id: Date.now(), clientId: cid, amount: v, date: date || todayIso(), note: note.trim() }]);
    setAmount("");
    setNote("");
    setErr("");
  };

  return (
    <section className={whiteCard} aria-label="Pagamentos">
      <div className="flex items-center gap-2">
        <Wallet className="h-5 w-5" />
        <p className="text-xl font-light">Pagamentos recebidos</p>
        <span className="ml-auto text-sm text-neutral-500">{brl.format(list.reduce((s, p) => s + p.amount, 0))}</span>
      </div>
      <form onSubmit={add} noValidate className="mt-4 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
        {clientId == null && (
          <select aria-label="Cliente do pagamento" value={pick} onChange={(e) => setPick(Number(e.target.value))} className={selectClass}>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <Input aria-label="Valor recebido" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="R$ 0,00" className={field} />
        <Input aria-label="Data do pagamento" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
        <Input aria-label="Observação" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: Etapa 3" className={field} />
        <Button type="submit" variant="dark" className="h-11 px-4">
          <Plus /> Registrar
        </Button>
      </form>
      {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      <p className="mt-2 text-xs text-neutral-500">Cada pagamento entra automaticamente como receita no Cofrinho.</p>
      <ul className="mt-4 max-h-[340px] space-y-1.5 overflow-y-auto" data-testid="lista-pagamentos">
        {list.length === 0 && <li className="rounded-2xl border border-dashed border-neutral-300 px-3 py-5 text-center text-xs text-neutral-400">Nenhum pagamento registrado.</li>}
        {list.map((p) => (
          <li key={p.id} className="group flex items-center gap-3 rounded-xl bg-[#f6f6f3] px-3 py-2 text-sm">
            <span className="w-20 shrink-0 text-xs text-neutral-500">{fullDate(p.date)}</span>
            <span className="min-w-0 flex-1 truncate">
              {clientId == null && <b className="font-medium">{name(p.clientId)} </b>}
              <span className="text-neutral-500">{p.note}</span>
            </span>
            <span className="shrink-0 font-medium">{brl.format(p.amount)}</span>
            <button aria-label="Excluir pagamento" onClick={() => setPayments((l) => l.filter((x) => x.id !== p.id))} className="rounded-full p-1 text-neutral-400 hover:bg-red-50 hover:text-red-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ArtHistory({ store, clientId }: { store: SharkStore; clientId?: number }) {
  const { clients, arts } = store;
  const [onlyDone, setOnlyDone] = useState(true);
  const list = arts
    .filter((a) => (clientId == null || a.clientId === clientId) && (!onlyDone || isDone(a)))
    .sort((a, b) => ((b.doneAt ?? b.createdAt) + String(b.id).padStart(20) > (a.doneAt ?? a.createdAt) + String(a.id).padStart(20) ? 1 : -1));
  const name = (id: number) => clients.find((c) => c.id === id)?.name ?? "—";

  return (
    <section className={whiteCard} aria-label="Histórico de artes">
      <div className="flex flex-wrap items-center gap-2">
        <Receipt className="h-5 w-5" />
        <p className="text-xl font-light">Histórico de artes</p>
        <div className="ml-auto inline-flex rounded-full bg-[#f2f2ee] p-0.5 text-xs">
          {[true, false].map((v) => (
            <button key={String(v)} onClick={() => setOnlyDone(v)} className={cn("rounded-full px-3 py-2 md:py-1", onlyDone === v ? "bg-ink text-white" : "text-neutral-600")}>
              {v ? "Feitas" : "Todas"}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-4 max-h-[400px] space-y-1.5 overflow-y-auto" data-testid="historico-artes">
        {list.length === 0 && <li className="rounded-2xl border border-dashed border-neutral-300 px-3 py-5 text-center text-xs text-neutral-400">Nenhuma arte {onlyDone ? "feita" : "registrada"} ainda.</li>}
        {list.map((a) => (
          <li key={a.id} className="flex items-center gap-3 rounded-xl bg-[#f6f6f3] px-3 py-2 text-sm">
            <span className="w-20 shrink-0 text-xs text-neutral-500">{fullDate(a.doneAt ?? a.createdAt)}</span>
            <span className="min-w-0 flex-1 truncate">
              {clientId == null && <b className="font-medium">{name(a.clientId)} · </b>}
              {artName(a)}
              {a.title && <span className="text-neutral-500"> · {a.title}</span>}
              {artTags(a).length > 0 && <span className="text-neutral-500"> · {artTags(a).join(" · ")}</span>}
            </span>
            <StatusChip status={a.status} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ======================= Controle geral ======================= */
function Controle({ store }: { store: SharkStore }) {
  const { clients, arts, payments, goClient } = store;
  const rows = clients.map((c) => ({ c, n: clientNumbers(c, arts, payments), last: payments.filter((p) => p.clientId === c.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0] }));
  const tot = rows.reduce((s, r) => ({ done: s.done + r.n.done, month: s.month + r.n.doneMonth, rec: s.rec + r.n.received, to: s.to + (r.n.toReceive ?? 0) }), { done: 0, month: 0, rec: 0, to: 0 });

  return (
    <div className="space-y-5">
      <section className={whiteCard} aria-label="Geral por cliente">
        <p className="text-2xl font-light">Geral por cliente</p>
        <p className="text-sm text-neutral-500">Clique num cliente para ver o controle dele.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="table-cards w-full min-w-[640px] text-sm" data-testid="tabela-geral">
            <thead className="text-left text-xs text-neutral-500">
              <tr>
                <th className="py-2 pr-3 font-normal">Cliente</th>
                <th className="px-3 py-2 font-normal">Controle</th>
                <th className="px-3 py-2 text-right font-normal">Feitas</th>
                <th className="px-3 py-2 text-right font-normal">No mês</th>
                <th className="px-3 py-2 text-right font-normal">Recebido</th>
                <th className="px-3 py-2 text-right font-normal">A receber</th>
                <th className="py-2 pl-3 text-right font-normal">Último pagamento</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, n, last }) => (
                <tr key={c.id} onClick={() => goClient(c.id)} className="cursor-pointer border-t border-black/5 hover:bg-[#fafaf7]">
                  <td className="py-2.5 pr-3">
                    <span className="flex items-center gap-2 font-medium">
                      <i className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} /> {c.name}
                    </span>
                  </td>
                  <td data-label="Controle" data-wide className="px-3 py-2.5 text-neutral-600">{controlSummary(c, arts).text}</td>
                  <td data-label="Feitas" className="px-3 py-2.5 text-right tabular-nums">{n.done}</td>
                  <td data-label="No mês" className="px-3 py-2.5 text-right tabular-nums">{n.doneMonth}</td>
                  <td data-label="Recebido" className="px-3 py-2.5 text-right tabular-nums">{brl.format(n.received)}</td>
                  <td data-label="A receber" className="px-3 py-2.5 text-right tabular-nums">{n.toReceive == null ? "—" : brl.format(n.toReceive)}</td>
                  <td data-label="Último pagamento" data-wide className="py-2.5 pl-3 text-right text-neutral-500">{last ? `${shortDate(last.date)} · ${brl.format(last.amount)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-ink/10 font-medium">
                <td className="py-2.5 pr-3">Total</td>
                <td />
                <td data-label="Feitas" className="px-3 py-2.5 text-right tabular-nums">{tot.done}</td>
                <td data-label="No mês" className="px-3 py-2.5 text-right tabular-nums">{tot.month}</td>
                <td data-label="Recebido" className="px-3 py-2.5 text-right tabular-nums">{brl.format(tot.rec)}</td>
                <td data-label="A receber" className="px-3 py-2.5 text-right tabular-nums">{brl.format(tot.to)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-2">
        <Payments store={store} />
        <ArtHistory store={store} />
      </div>
    </div>
  );
}

/* ======================= Atividades: resumo do quadro ======================= */
export function ArtActivities({ store, compact }: { store: SharkStore; compact?: boolean }) {
  const { clients, arts, setStatus, setTab } = store;
  const open = arts
    .filter((a) => !isDone(a))
    .sort((a, b) => STAGES.findIndex((s) => s.id === b.status) - STAGES.findIndex((s) => s.id === a.status) || (a.deadline ?? "9") .localeCompare(b.deadline ?? "9"));
  const name = (id: number) => clients.find((c) => c.id === id)?.name ?? "";

  return (
    <section className={cn(whiteCard, compact && "p-4")} aria-label="Artes em andamento" data-testid="atividades-artes">
      <div className="flex items-center gap-2">
        <p className="text-xl font-light">Artes em andamento</p>
        <span className="text-sm text-neutral-400">{open.length}</span>
        <Button variant="light" size="sm" className="ml-auto h-8 rounded-full px-3 text-xs" onClick={() => setTab("quadro")}>
          Ver quadro <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
      <p className="mt-1 text-xs text-neutral-500">Resumo do quadro: o status muda junto lá.</p>
      <ul className="mt-4 space-y-2">
        {open.length === 0 && <li className="rounded-2xl border border-dashed border-neutral-300 px-3 py-6 text-center text-xs text-neutral-400">Nenhuma arte em andamento. Crie uma no quadro.</li>}
        {open.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-[#f6f6f3] px-3.5 py-2.5">
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: clients.find((c) => c.id === a.clientId)?.color }} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">
                <b className="font-medium">{artName(a)}</b> — {stageLabel(a.status)}
              </p>
              <p className="truncate text-xs text-neutral-500">
                {name(a.clientId)}
                {a.title && ` · ${a.title}`}
                {artTags(a).length > 0 && ` · ${artTags(a).join(" · ")}`}
              </p>
            </div>
            <DeadlineChip art={a} />
            <select aria-label={`Status da ${artName(a)}`} value={a.status} onChange={(e) => setStatus(a.id, e.target.value as Stage)} className={cn("h-8 rounded-full border-0 px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid", STAGE_CHIP[a.status])}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </section>
  );
}
