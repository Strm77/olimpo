/**
 * Cofre: criptografia de ponta a ponta feita no próprio aparelho (Web Crypto).
 *
 * - A senha vira uma chave AES-256 com PBKDF2-SHA-256 (600 mil rodadas e sal aleatório).
 * - Cada texto é cifrado com AES-GCM e um vetor (iv) novo a cada gravação.
 * - Só o texto cifrado vai para o servidor ou para o navegador. A senha e a chave ficam
 *   apenas na memória enquanto o cofre está aberto. Sem a senha, ninguém lê, nem o servidor.
 * - Não existe recuperação: esquecer a senha significa perder o conteúdo.
 */

export type Sealed = { iv: string; ct: string };
export type VaultMeta = { v: 1; salt: string; iter: number; check: Sealed };

const ITERATIONS = 600_000;
const CHECK_TEXT = "olimpo:diario:ok";
const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const fromB64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

export const cryptoAvailable = () => typeof crypto !== "undefined" && !!crypto.subtle;

async function deriveKey(password: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function seal(key: CryptoKey, data: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(data)));
  return { iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
}

export async function unseal<T>(key: CryptoKey, s: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(s.iv) }, key, fromB64(s.ct));
  return JSON.parse(dec.decode(plain)) as T;
}

/** cria um cofre novo para a senha: devolve os dados públicos (sal + verificação) e a chave */
export async function createVault(password: string): Promise<{ meta: VaultMeta; key: CryptoKey }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt, ITERATIONS);
  return { meta: { v: 1, salt: toB64(salt), iter: ITERATIONS, check: await seal(key, CHECK_TEXT) }, key };
}

/** abre o cofre: devolve a chave, ou null se a senha estiver errada */
export async function openVault(meta: VaultMeta, password: string): Promise<CryptoKey | null> {
  const key = await deriveKey(password, fromB64(meta.salt), meta.iter);
  try {
    return (await unseal<string>(key, meta.check)) === CHECK_TEXT ? key : null;
  } catch {
    return null;
  }
}
