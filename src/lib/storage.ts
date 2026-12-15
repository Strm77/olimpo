/**
 * Onde os dados do app ficam guardados.
 *
 * - Conta na nuvem (Supabase): os dados vão para a tabela olimpo_data, uma linha por
 *   "gaveta" (cofrinho:contas, shark:artes, tarefas, perfil...). Ao entrar, tudo é
 *   carregado de uma vez para a memória (startCloud); cada mudança é enviada ao servidor
 *   logo depois (com uma pequena espera para juntar várias mudanças seguidas).
 *   Assim o mesmo login mostra os mesmos dados em qualquer computador ou celular.
 * - Conta de teste (Teste / 1234): os dados ficam só neste navegador (localStorage).
 *
 * Problemas (sem espaço, sem internet) são avisados pelo evento STORAGE_PROBLEM.
 */
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { merge3 } from "./merge";
import { SUPABASE_KEY, SUPABASE_URL, supabase, TABLE } from "./supabase";

const PREFIX = "olimpo:";
/** disparado em window com detail = mensagem (ou "" quando voltou a funcionar) */
export const STORAGE_PROBLEM = "olimpo:storage-problem";
const problem = (message: string) => window.dispatchEvent(new CustomEvent(STORAGE_PROBLEM, { detail: message }));

/* ======================= navegador (localStorage) ======================= */
export function localLoad<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}
export function localSave(key: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (e) {
    if (e instanceof DOMException && /quota/i.test(e.name))
      problem("O navegador ficou sem espaço e as últimas mudanças podem não ter sido gravadas. Apague dados que não usa mais.");
    return false;
  }
}
export function localRemove(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* nada a fazer */
  }
}

/* ======================= nuvem (Supabase) ======================= */
type Cloud = {
  userId: string;
  cache: Map<string, unknown>; // o que o app mostra
  base: Map<string, unknown>; // último valor sincronizado com o servidor
  version: Map<string, string>; // updated_at do servidor que o app conhece
  pending: Map<string, unknown>; // mudanças ainda não enviadas
  lastSeen: string; // maior updated_at já visto (para buscar só o que mudou)
  timer?: number;
  flushing?: Promise<void>;
};
let cloud: Cloud | null = null;

/** gavetas de dados dos menus (o que existia só no navegador antes da nuvem) */
const DATA_PREFIXES = ["cofrinho:", "shark:", "stefanini:", "stefanini2:", "stefanini3:", "fechamento:", "tarefas"];
/** avisa os componentes que um dado mudou por causa de outro aparelho */
export const REMOTE_CHANGE = "olimpo:remote-change";
const remoteChanged = (key: string) => window.dispatchEvent(new CustomEvent(REMOTE_CHANGE, { detail: key }));

type Row = { key: string; value: unknown; updated_at: string };
function remember(c: Cloud, r: Row) {
  c.version.set(r.key, r.updated_at);
  c.base.set(r.key, r.value);
  if (r.updated_at > c.lastSeen) c.lastSeen = r.updated_at;
}

/** entra no modo nuvem: baixa todos os dados do usuário logado */
export async function startCloud() {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id ?? "";
  const { data, error } = await supabase.from(TABLE).select("key,value,updated_at");
  if (error) throw error;
  const c: Cloud = { userId, cache: new Map(), base: new Map(), version: new Map(), pending: new Map(), lastSeen: "" };
  for (const r of data as Row[]) {
    c.cache.set(r.key, r.value);
    remember(c, r);
  }
  cloud = c;
  // mudanças feitas logo antes de fechar/atualizar a página que talvez não tenham chegado:
  // voltam para a fila com a versão em que foram feitas (o servidor recusa se ficou velha, e aí junta)
  const left = localLoad<{ userId: string; items: [string, unknown, unknown, string | null][] } | null>("pendente", null);
  localRemove("pendente");
  if (left && left.userId === userId && Array.isArray(left.items)) {
    for (const [k, value, base] of left.items) {
      const merged = merge3(base, value, c.base.get(k));
      if (JSON.stringify(merged) === JSON.stringify(c.base.get(k))) continue;
      c.cache.set(k, merged);
      c.pending.set(k, merged);
    }
  }
  // primeira vez na nuvem: leva junto o que já estava gravado neste navegador
  if (c.version.size === 0 && c.pending.size === 0) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const full = window.localStorage.key(i) ?? "";
        const key = full.slice(PREFIX.length);
        if (!full.startsWith(PREFIX) || !DATA_PREFIXES.some((p) => key.startsWith(p))) continue;
        const value = localLoad<unknown>(key, null);
        if (value !== null) {
          c.cache.set(key, value);
          c.pending.set(key, value);
        }
      }
    } catch {
      /* sem acesso ao navegador: segue com a nuvem vazia */
    }
  }
  if (c.pending.size) await flush();
  startWatching();
}

/** busca o que outros aparelhos mudaram e atualiza a tela (sem recarregar a página) */
export async function pull() {
  const c = cloud;
  if (!c) return;
  let q = supabase.from(TABLE).select("key,value,updated_at");
  if (c.lastSeen) q = q.gt("updated_at", c.lastSeen);
  const { data, error } = await q;
  if (error || cloud !== c) return;
  for (const r of data as Row[]) {
    if (c.version.get(r.key) === r.updated_at) continue;
    if (c.pending.has(r.key)) {
      // este aparelho também mudou: junta agora e manda a versão juntada
      const merged = merge3(c.base.get(r.key), c.pending.get(r.key), r.value);
      remember(c, r);
      c.cache.set(r.key, merged);
      c.pending.set(r.key, merged);
    } else {
      remember(c, r);
      c.cache.set(r.key, r.value);
    }
    remoteChanged(r.key);
  }
}

/** envia ao servidor o que mudou; se outro aparelho mexeu no mesmo dado, junta as duas versões */
export async function flush(): Promise<void> {
  const c = cloud;
  if (!c) return;
  if (c.flushing) {
    await c.flushing;
    if (c.pending.size) return flush();
    return;
  }
  if (c.pending.size === 0) return;
  window.clearTimeout(c.timer);
  c.flushing = (async () => {
    const batch = [...c.pending.entries()];
    c.pending.clear();
    const items = batch.map(([key, value]) => ({ key, value, expected: c.version.get(key) ?? null }));
    const { data, error } = await supabase.rpc("olimpo_save", { items });
    if (error) {
      for (const [k, v] of batch) if (!c.pending.has(k)) c.pending.set(k, v);
      problem("Não consegui salvar no servidor agora. Vou tentar de novo sozinho; não feche a página ainda.");
      c.timer = window.setTimeout(() => void flush(), 5000);
      return;
    }
    const res = data as { saved: Record<string, string>; conflicts: string[] };
    for (const [k, v] of batch) {
      const at = res.saved?.[k];
      if (at) remember(c, { key: k, value: v, updated_at: at });
    }
    if (res.conflicts?.length) {
      // outro aparelho gravou antes: pega a versão dele e junta com a daqui
      const { data: rows } = await supabase.from(TABLE).select("key,value,updated_at").in("key", res.conflicts);
      const byKey = new Map((rows as Row[] | null ?? []).map((r) => [r.key, r]));
      for (const k of res.conflicts) {
        const mine = c.pending.get(k) ?? batch.find(([bk]) => bk === k)?.[1];
        const r = byKey.get(k);
        const merged = merge3(c.base.get(k), mine, r?.value);
        if (r) remember(c, r);
        else {
          c.version.delete(k);
          c.base.delete(k);
        }
        c.cache.set(k, merged);
        c.pending.set(k, merged);
        remoteChanged(k);
      }
    }
    localRemove("pendente"); // o servidor já está em dia: a cópia de segurança ficou velha
    problem("");
  })();
  try {
    await c.flushing;
  } finally {
    c.flushing = undefined;
  }
  if (c.pending.size && cloud === c) {
    window.clearTimeout(c.timer);
    c.timer = window.setTimeout(() => void flush(), 300);
  }
}

/** sai do modo nuvem (logout): envia o que falta e limpa a memória */
export async function stopCloud() {
  try {
    await flush();
  } finally {
    stopWatching();
    cloud = null;
  }
}

export const isCloud = () => cloud !== null;

/* busca mudanças de outros aparelhos: ao voltar para a aba e a cada 15 s */
let watchTimer: number | undefined;
const onVisible = () => document.visibilityState === "visible" && void pull();
function startWatching() {
  stopWatching();
  watchTimer = window.setInterval(() => document.visibilityState === "visible" && void pull(), 15_000);
  window.addEventListener("focus", onVisible);
  document.addEventListener("visibilitychange", onVisible);
}
function stopWatching() {
  window.clearInterval(watchTimer);
  window.removeEventListener("focus", onVisible);
  document.removeEventListener("visibilitychange", onVisible);
}

/* ======================= API usada pelo app ======================= */
export function load<T>(key: string, fallback: T): T {
  if (cloud) return cloud.cache.has(key) ? (cloud.cache.get(key) as T) : fallback;
  return localLoad(key, fallback);
}

export function save(key: string, value: unknown) {
  if (!cloud) return localSave(key, value);
  cloud.cache.set(key, value);
  cloud.pending.set(key, value);
  window.clearTimeout(cloud.timer);
  cloud.timer = window.setTimeout(flush, 600);
  return true;
}

/** useState que fica gravado (nuvem ou navegador) e volta ao recarregar a página */
export function usePersisted<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => load<T>(key, typeof initial === "function" ? (initial as () => T)() : initial));
  // valor que veio do servidor (carregado ou de outro aparelho): não precisa ser regravado
  const fromServer = useRef<unknown>(value);
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== key || !cloud?.cache.has(key)) return;
      const next = cloud.cache.get(key) as T;
      fromServer.current = next;
      setValue(next);
    };
    window.addEventListener(REMOTE_CHANGE, on);
    return () => window.removeEventListener(REMOTE_CHANGE, on);
  }, [key]);
  useEffect(() => {
    if (value === fromServer.current) return;
    fromServer.current = undefined;
    save(key, value);
  }, [key, value]);
  return [value, setValue];
}

/* token atual da sessão (para o envio de emergência ao fechar/atualizar a página) */
let accessToken: string | null = null;
supabase.auth.onAuthStateChange((_event, session) => {
  accessToken = session?.access_token ?? null;
});

/**
 * Ao fechar ou atualizar a aba, o envio normal pode ser cortado no meio.
 * Aqui os dados pendentes vão com fetch "keepalive", que o navegador termina de enviar
 * mesmo depois que a página saiu (limite de ~64 KB; acima disso tenta o envio normal).
 */
function sendOnExit() {
  const c = cloud;
  if (!c || c.pending.size === 0) return;
  // cópia de segurança no navegador (com a versão em que cada mudança foi feita)
  const items = [...c.pending.entries()];
  localSave("pendente", { userId: c.userId, items: items.map(([k, v]) => [k, v, c.base.get(k), c.version.get(k) ?? null]) });
  const body = JSON.stringify({ items: items.map(([key, value]) => ({ key, value, expected: c.version.get(key) ?? null })) });
  if (accessToken && body.length < 60_000) {
    try {
      // mesma gravação com checagem de versão: se ficou velha, o servidor recusa e a cópia acima resolve depois
      fetch(`${SUPABASE_URL}/rest/v1/rpc/olimpo_save`, {
        method: "POST",
        keepalive: true,
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body,
      });
      return;
    } catch {
      /* cai no envio normal */
    }
  }
  void flush();
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", sendOnExit);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && sendOnExit());
}
