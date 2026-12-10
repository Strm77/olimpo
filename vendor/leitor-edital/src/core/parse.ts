/** Extrai o objeto JSON da resposta do agente (tolera cercas ``` e texto antes/depois). */
export function extrairJSON<T = unknown>(texto: string): T {
  const s = String(texto || "").replace(/```json|```/g, "");
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("A resposta do agente não contém JSON");
  return JSON.parse(s.slice(a, b + 1)) as T;
}
