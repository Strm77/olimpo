/**
 * Arquivos do Shark: usa o mesmo guarda-arquivos do CRM (nuvem privada da conta, ou este aparelho na conta de teste).
 * Imagens ganham uma miniatura pequena (~320px) gravada junto com a arte, para o quadro mostrar a peça sem baixar nada.
 */
import { MAX_FILE, uploadFile } from "@/features/stefanini2/crm/files";
import { todayIso, uid, type SharkFile } from "./data";

export { openFile, fmtSize, MAX_FILE } from "@/features/stefanini2/crm/files";

export async function makeThumb(file: File, max = 320): Promise<string | undefined> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return undefined;
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = fail;
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const out = c.toDataURL("image/webp", 0.72);
    return out.startsWith("data:image/webp") ? out : c.toDataURL("image/jpeg", 0.72);
  } catch {
    return undefined;
  }
}

/** guarda o arquivo e devolve o registro (com miniatura quando for imagem) */
export async function storeSharkFile(scope: string, file: File, kind?: string): Promise<SharkFile> {
  if (file.size > MAX_FILE) throw new Error(`${file.name} passa de 50 MB.`);
  const id = uid();
  const [stored, thumb] = await Promise.all([uploadFile(`shark-${scope}`, Date.now(), file), makeThumb(file)]);
  return { id, name: file.name, at: todayIso(), file: stored, thumb, kind };
}
