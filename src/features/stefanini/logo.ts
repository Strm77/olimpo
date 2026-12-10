/**
 * Logo do cliente: reduz a imagem enviada (para caber nos dados sincronizados)
 * e tira dela as cores que representam a marca.
 */

const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não consegui abrir essa imagem."));
    };
    img.src = url;
  });
}

function draw(img: HTMLImageElement, max: number) {
  const w = img.naturalWidth || 256;
  const h = img.naturalHeight || 256;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return { c, ctx };
}

/** cores mais representativas do logo, da mais forte para a mais fraca */
export function extractPalette(ctx: CanvasRenderingContext2D, w: number, h: number): string[] {
  const data = ctx.getImageData(0, 0, w, h).data;
  type Bucket = { r: number; g: number; b: number; n: number; score: number };
  const buckets = new Map<number, Bucket>();
  const neutral = new Map<number, Bucket>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 160) continue; // transparente
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    // fundo branco / quase branco não conta como cor da marca
    const target = min > 232 ? null : sat < 0.18 || max < 28 ? neutral : buckets;
    if (!target) continue;
    const bk = target.get(key) ?? { r: 0, g: 0, b: 0, n: 0, score: 0 };
    bk.r += r;
    bk.g += g;
    bk.b += b;
    bk.n += 1;
    bk.score += 0.35 + sat; // cores vivas pesam mais que tons apagados
    target.set(key, bk);
  }
  const pick = (m: Map<number, Bucket>) =>
    [...m.values()].sort((a, b) => b.score - a.score).map((x) => ({ r: x.r / x.n, g: x.g / x.n, b: x.b / x.n }));
  const ranked = [...pick(buckets), ...pick(neutral)];
  const out: { r: number; g: number; b: number }[] = [];
  for (const c of ranked) {
    if (out.every((o) => Math.hypot(o.r - c.r, o.g - c.g, o.b - c.b) > 70)) out.push(c);
    if (out.length >= 6) break;
  }
  return out.map((c) => toHex(c.r, c.g, c.b));
}

export async function readLogo(file: File): Promise<{ dataUrl: string; palette: string[] }> {
  if (!file.type.startsWith("image/")) throw new Error("Envie uma imagem (PNG, JPG, SVG ou WebP).");
  if (file.size > 8 * 1024 * 1024) throw new Error("Imagem muito grande (máximo 8 MB).");
  const img = await loadImage(file);
  // amostra pequena para as cores
  const sample = draw(img, 96);
  const palette = extractPalette(sample.ctx, sample.c.width, sample.c.height);
  // versão guardada: até 200px, WebP (cai para PNG se o navegador não gerar WebP)
  const stored = draw(img, 200);
  let dataUrl = stored.c.toDataURL("image/webp", 0.86);
  if (!dataUrl.startsWith("data:image/webp")) dataUrl = stored.c.toDataURL("image/png");
  return { dataUrl, palette };
}
