/**
 * Arquivos dos documentos do CRM.
 * Conta na nuvem: bucket privado "crm-documentos" do Supabase (pasta do próprio usuário).
 * Sem nuvem (ou se o envio falhar): fica guardado neste aparelho (IndexedDB).
 * O arquivo original nunca é alterado: uma nova versão é sempre um arquivo novo.
 */
import { isCloud } from "@/lib/storage";
import { supabase } from "@/lib/supabase";
import type { StoredFile } from "./model";

const BUCKET = "crm-documentos";
export const MAX_FILE = 50 * 1024 * 1024;

/* ---------- IndexedDB (aparelho) ---------- */
const DB = "olimpo-crm-arquivos";
function idb(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function idbPut(key: string, blob: Blob) {
  const db = await idb();
  await new Promise<void>((ok, fail) => {
    const t = db.transaction("files", "readwrite");
    t.objectStore("files").put(blob, key);
    t.oncomplete = () => ok();
    t.onerror = () => fail(t.error);
  });
}
async function idbGet(key: string): Promise<Blob | null> {
  const db = await idb();
  return new Promise((ok, fail) => {
    const r = db.transaction("files").objectStore("files").get(key);
    r.onsuccess = () => ok((r.result as Blob) ?? null);
    r.onerror = () => fail(r.error);
  });
}
async function idbDel(key: string) {
  const db = await idb();
  db.transaction("files", "readwrite").objectStore("files").delete(key);
}

const safeName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "_")
    .slice(-120);

/** envia um arquivo; devolve onde ficou guardado */
export async function uploadFile(docId: string, version: number, file: File): Promise<StoredFile> {
  if (file.size > MAX_FILE) throw new Error("O arquivo passa de 50 MB.");
  const base = { name: file.name, size: file.size, mime: file.type || "application/octet-stream" };
  if (isCloud()) {
    const { data } = await supabase.auth.getSession();
    const uidUser = data.session?.user.id;
    if (uidUser) {
      const path = `${uidUser}/${docId}/v${version}-${safeName(file.name)}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: base.mime, upsert: false });
      if (!error) return { ...base, where: "nuvem", path };
      console.warn("CRM: envio para a nuvem falhou, guardando no aparelho", error.message);
    }
  }
  const key = `${docId}/v${version}`;
  await idbPut(key, file);
  return { ...base, where: "aparelho", path: key };
}

/** abre/baixa o arquivo guardado */
export async function openFile(f: StoredFile, download = false) {
  let url: string;
  let revoke = false;
  if (f.where === "nuvem") {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(f.path, 300, download ? { download: f.name } : undefined);
    if (error || !data) throw new Error("Não foi possível abrir o arquivo na nuvem.");
    url = data.signedUrl;
  } else {
    const blob = await idbGet(f.path);
    if (!blob) throw new Error("O arquivo foi guardado em outro aparelho/navegador e não está aqui.");
    url = URL.createObjectURL(blob);
    revoke = true;
  }
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  if (download) a.download = f.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** apaga os arquivos de um documento removido (as versões continuam preservadas enquanto o documento existir) */
export async function deleteFiles(files: StoredFile[]) {
  const cloud = files.filter((f) => f.where === "nuvem").map((f) => f.path);
  if (cloud.length) await supabase.storage.from(BUCKET).remove(cloud).catch(() => undefined);
  for (const f of files) if (f.where === "aparelho") await idbDel(f.path).catch(() => undefined);
}

export const fmtSize = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
