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
let cloud: { userId: string; cache: Map<string, unknown>; pending: Map<string, unknown>; timer?: number } | null = null;

/** gavetas de dados dos menus (o que existia só no navegador antes da nuvem) */
const DATA_PREFIXES = ["cofrinho:", "shark:", "stefanini:", "fechamento:", "tarefas"];

/** entra no modo nuvem: baixa todos os dados do usuário logado */
export async function startCloud() {
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id ?? "";
  const { data, error } = await supabase.from(TABLE).select("key,value,updated_at");
  if (error) throw error;
  cloud = { userId, cache: new Map(data.map((r) => [r.key as string, r.value])), pending: new Map() };
  // mudanças feitas logo antes de fechar/atualizar a página que talvez não tenham chegado
  // (só vale se for mais nova do que o que está no servidor — outro aparelho pode ter mudado depois)
  const left = localLoad<{ userId: string; at: string; items: [string, unknown][] } | null>("pendente", null);
  localRemove("pendente");
  const serverAt = new Map(data.map((r) => [r.key as string, String(r.updated_at ?? "")]));
  if (left && left.userId === userId && left.items.length) {
    for (const [k, v] of left.items) {
      if ((serverAt.get(k) ?? "") >= left.at) continue;
      cloud.cache.set(k, v);
      cloud.pending.set(k, v);
    }
    await flush();
  }
  // primeira vez na nuvem: leva junto o que já estava gravado neste navegador
  if (cloud.cache.size === 0) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const full = window.localStorage.key(i) ?? "";
        const key = full.slice(PREFIX.length);
        if (!full.startsWith(PREFIX) || !DATA_PREFIXES.some((p) => key.startsWith(p))) continue;
        const value = localLoad<unknown>(key, null);
        if (value !== null) {
          cloud.cache.set(key, value);
          cloud.pending.set(key, value);
        }
      }
      if (cloud.pending.size) await flush();
    } catch {
      /* sem acesso ao navegador: segue com a nuvem vazia */
    }
  }
}

/** envia ao servidor o que mudou */
export async function flush() {
  if (!cloud || cloud.pending.size === 0) return;
  window.clearTimeout(cloud.timer);
  const batch = [...cloud.pending.entries()];
  cloud.pending.clear();
  const now = new Date().toISOString();
  const { error } = await supabase.from(TABLE).upsert(
    batch.map(([key, value]) => ({ key, value, updated_at: now })),
    { onConflict: "user_id,key" }
  );
  if (error) {
    // devolve para a fila e tenta de novo daqui a pouco
    for (const [k, v] of batch) if (!cloud?.pending.has(k)) cloud?.pending.set(k, v);
    problem("Não consegui salvar no servidor agora. Vou tentar de novo sozinho; não feche a página ainda.");
    if (cloud) cloud.timer = window.setTimeout(flush, 5000);
  } else {
    localRemove("pendente"); // o servidor já está em dia: a cópia de segurança ficou velha
    problem("");
  }
}

/** sai do modo nuvem (logout): envia o que falta e limpa a memória */
export async function stopCloud() {
  try {
    await flush();
  } finally {
    cloud = null;
  }
}

export const isCloud = () => cloud !== null;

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
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false; // não regrava o valor que acabou de ser carregado
      return;
    }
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
  if (!cloud || cloud.pending.size === 0) return;
  // cópia de segurança no navegador: se o envio não chegar, vai na próxima entrada
  localSave("pendente", { userId: cloud.userId, at: new Date().toISOString(), items: [...cloud.pending.entries()] });
  const now = new Date().toISOString();
  const body = JSON.stringify([...cloud.pending.entries()].map(([key, value]) => ({ key, value, updated_at: now })));
  if (accessToken && body.length < 60_000) {
    try {
      fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?on_conflict=user_id,key`, {
        method: "POST",
        keepalive: true,
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body,
      });
      cloud.pending.clear();
      window.clearTimeout(cloud.timer);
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
