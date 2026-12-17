import { expect, test } from "@playwright/test";
import { blockSize, daysUntil, longDue, normalizeTask, postpone, postponeMonth, relDue, sortByUrgency, areaStats } from "../src/features/tarefas/logic";
import { merge3 } from "../src/lib/merge";
import type { Task } from "../src/features/tarefas/TaskBlocks";

/** Regras puras das tarefas em blocos (sem navegador). Datas fixas, em horário local. */
const HOJE = new Date(2026, 11, 17, 23, 30); // quinta, 17/12/2026, à noite (hoje/amanhã não podem errar)
const t = (id: number, extra: Partial<Task> = {}): Task => ({ id, text: `T${id}`, done: false, group: "stefanini", ...extra });

test("relDue em todas as faixas, com virada de mês e de ano", () => {
  expect(relDue("2026-12-17", HOJE)).toBe("vence hoje");
  expect(relDue("2026-12-18", HOJE)).toBe("vence amanhã");
  expect(relDue("2026-12-16", HOJE)).toBe("atrasada desde ontem");
  expect(relDue("2026-12-10", HOJE)).toBe("atrasada há 7 dias");
  expect(relDue("2026-12-23", HOJE)).toBe("em 6 dias");
  expect(relDue("2026-12-24", HOJE)).toBe("em 1 semana");
  expect(relDue("2026-12-30", HOJE)).toBe("em 1 semana");
  expect(relDue("2026-12-31", HOJE)).toBe("em 2 semanas");
  expect(relDue("2027-01-01", HOJE)).toBe("em 2 semanas"); // virada de ano
  expect(relDue("2027-02-14", HOJE)).toBe("em 8 semanas");
  expect(relDue("2027-02-15", HOJE)).toBe("em 2 meses"); // 60 dias
  expect(relDue(undefined, HOJE)).toBe("sem prazo definido");
  expect(relDue("lixo", HOJE)).toBe("sem prazo definido");
  // virada de mês: 30/11 -> 01/12
  expect(relDue("2026-12-01", new Date(2026, 10, 30, 22))).toBe("vence amanhã");
  // virada de ano: 31/12 -> 01/01
  expect(relDue("2027-01-01", new Date(2026, 11, 31, 23, 59))).toBe("vence amanhã");
  expect(relDue("2026-12-31", new Date(2027, 0, 1, 0, 5))).toBe("atrasada desde ontem");
  expect(daysUntil("2026-12-17", HOJE)).toBe(0);
  expect(longDue("2026-12-18")).toBe("vence sex, 18/12");
});

test("blockSize pela urgência e prioridade", () => {
  expect(blockSize(t(1, { due: "2026-12-16", prio: "baixa" }), HOJE)).toBe("xl"); // atrasada
  expect(blockSize(t(1, { due: "2026-12-18", prio: "alta" }), HOJE)).toBe("xl"); // alta, n <= 1
  expect(blockSize(t(1, { due: "2027-01-30", prio: "alta" }), HOJE)).toBe("l"); // alta
  expect(blockSize(t(1, { due: "2026-12-19", prio: "baixa" }), HOJE)).toBe("l"); // n <= 2
  expect(blockSize(t(1, { due: "2027-01-30", prio: "media" }), HOJE)).toBe("m");
  expect(blockSize(t(1, { due: "2027-01-30", prio: "baixa" }), HOJE)).toBe("s");
  expect(blockSize(t(1), HOJE)).toBe("m"); // antiga: sem prazo, média
});

test("sortByUrgency: atrasadas primeiro, empate por prioridade, sem prazo no fim", () => {
  const L = [t(1), t(2, { due: "2026-12-20", prio: "baixa" }), t(3, { due: "2026-12-20", prio: "alta" }), t(4, { due: "2026-12-10" }), t(5, { prio: "alta" })];
  expect(sortByUrgency(L, "urgencia", HOJE).map((x) => x.id)).toEqual([4, 3, 2, 5, 1]);
  expect(sortByUrgency(L, "prioridade", HOJE).map((x) => x.id)).toEqual([3, 5, 4, 1, 2]);
});

test("normalizeTask preenche só na leitura e não altera a tarefa antiga", () => {
  const antiga = { id: 7, text: "antiga", done: false, group: "pessoal" } as Task;
  const copia = JSON.stringify(antiga);
  const n = normalizeTask(antiga);
  expect(n.prio).toBe("media");
  expect(n.due).toBeUndefined();
  expect(JSON.stringify(antiga)).toBe(copia);
  expect(normalizeTask({ ...antiga, prio: "alta" }).prio).toBe("alta");
});

test("adiar conta de hoje quando atrasada e do prazo quando não", () => {
  expect(postpone("2026-12-10", 1, HOJE)).toBe("2026-12-18");
  expect(postpone("2026-12-20", 3, HOJE)).toBe("2026-12-23");
  expect(postpone("2026-12-30", 7, HOJE)).toBe("2027-01-06");
  expect(postponeMonth("2027-01-31", HOJE)).toBe("2027-02-28");
});

test("areaStats: concluídas fora das ativas e progresso por área", () => {
  const L = [...Array.from({ length: 40 }, (_, i) => t(i + 1, { done: true })), ...Array.from({ length: 10 }, (_, i) => t(100 + i, { due: i === 0 ? "2026-12-10" : "2027-01-10" })), t(999, { group: "shark" })];
  const s = areaStats(L, "stefanini", HOJE);
  expect(s).toMatchObject({ total: 50, feitas: 40, ativas: 10, atrasadas: 1, pct: 80 });
  expect(s.proxima?.id).toBe(100);
});

test("compatibilidade: merge3 junta tarefas antigas e novas pelo id", () => {
  const base: Task[] = [t(1), t(2)];
  const local: Task[] = [{ ...t(1), done: true, doneAt: "2026-12-17T10:00:00.000Z" }, t(2), t(3, { due: "2026-12-20", prio: "alta" })];
  const remote: Task[] = [t(1), { ...t(2), text: "editada no celular" }, t(4)];
  const out = merge3(base, local, remote) as Task[];
  expect(out.map((x) => x.id).sort()).toEqual([1, 2, 3, 4]);
  expect(out.find((x) => x.id === 1)).toMatchObject({ done: true, doneAt: "2026-12-17T10:00:00.000Z" });
  expect(out.find((x) => x.id === 2)?.text).toBe("editada no celular");
  expect(out.find((x) => x.id === 3)).toMatchObject({ due: "2026-12-20", prio: "alta" });
});
