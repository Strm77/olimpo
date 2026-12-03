/**
 * Armazenamento local do navegador (localStorage), com proteção:
 * em aba anônima, com dados bloqueados ou sem espaço, as funções não
 * quebram o app (só deixam de gravar) e avisam pelo evento STORAGE_FULL.
 */
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

const PREFIX = "olimpo:";
/** disparado em window quando o navegador recusa gravar (sem espaço) */
export const STORAGE_FULL = "olimpo:storage-full";

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (e) {
    // QuotaExceededError: avisa a tela; outros casos (bloqueado) seguem só na memória
    if (e instanceof DOMException && /quota/i.test(e.name)) window.dispatchEvent(new Event(STORAGE_FULL));
    return false;
  }
}

export function remove(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* nada a fazer */
  }
}

/** useState que fica gravado no navegador e volta ao recarregar a página */
export function usePersisted<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => load<T>(key, typeof initial === "function" ? (initial as () => T)() : initial));
  useEffect(() => {
    save(key, value);
  }, [key, value]);
  return [value, setValue];
}
