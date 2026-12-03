/**
 * Armazenamento local do navegador (localStorage), com proteção:
 * em aba anônima, com dados bloqueados ou sem espaço, as funções
 * simplesmente não gravam/retornam o valor padrão, sem quebrar o app.
 */
const PREFIX = "olimpo:";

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
  } catch {
    /* sem espaço ou bloqueado: segue só na memória */
  }
}

export function remove(key: string) {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* nada a fazer */
  }
}
