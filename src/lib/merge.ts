/**
 * Junta duas versões do mesmo dado que mudaram ao mesmo tempo (merge de três vias).
 * base   = a versão que o app conhecia quando começou a mexer
 * local  = o que este aparelho tem agora
 * remote = o que outro aparelho gravou no servidor nesse meio-tempo
 *
 * - Listas de itens com "id" (clientes, contas, tarefas...): junta item por item.
 *   Quem foi criado em qualquer lado fica; quem foi apagado aqui sai; o que foi
 *   editado aqui vale a edição daqui, o resto vem do servidor.
 * - Objetos: campo por campo (o que mudou aqui vale o daqui; o resto, o do servidor).
 * - Outros valores: se mudou aqui, vale o daqui; senão, o do servidor.
 */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
type WithId = { id: string | number } & Record<string, unknown>;
const isIdList = (v: unknown): v is WithId[] =>
  Array.isArray(v) && v.every((x) => isObj(x) && (typeof x.id === "string" || typeof x.id === "number"));

export function merge3(base: unknown, local: unknown, remote: unknown): unknown {
  if (same(local, base)) return remote; // nada mudou aqui
  if (same(remote, base) || same(remote, local)) return local; // nada mudou lá
  if (isIdList(local) && isIdList(remote) && (base === undefined || base === null || isIdList(base))) {
    const b = new Map((base ?? []).map((x) => [x.id, x]));
    const l = new Map(local.map((x) => [x.id, x]));
    const out: WithId[] = [];
    for (const r of remote) {
      const mine = l.get(r.id);
      if (!mine) {
        if (b.has(r.id)) continue; // apagado aqui
        out.push(r); // criado lá
      } else out.push(merge3(b.get(r.id), mine, r) as WithId);
    }
    const inRemote = new Set(remote.map((x) => x.id));
    for (const x of local) if (!inRemote.has(x.id) && !b.has(x.id)) out.push(x); // criado aqui
    return out;
  }
  if (isObj(local) && isObj(remote) && (base === undefined || base === null || isObj(base))) {
    const bo = (base ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = merge3(bo[k], local[k], remote[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return local;
}
