/**
 * Pedido de "abrir um formulário" vindo de outra tela (ex.: ações rápidas da Home).
 * A tela de destino lê o pedido ao montar e abre o seu próprio formulário — nenhum formulário novo é criado.
 * Vale por alguns segundos e é limpo logo depois (o StrictMode pode montar a tela duas vezes).
 */
export type IntentName = "nova-tarefa" | "novo-lembrete" | "novo-compromisso" | "novo-cliente-stefanini" | "novo-projeto-shark";

let pending: { name: IntentName; at: number } | null = null;

export function setIntent(name: IntentName) {
  pending = { name, at: Date.now() };
}

export function takeIntent(...names: IntentName[]): boolean {
  if (!pending || !names.includes(pending.name) || Date.now() - pending.at > 5000) return false;
  const mine = pending;
  window.setTimeout(() => {
    if (pending === mine) pending = null;
  }, 400);
  return true;
}
