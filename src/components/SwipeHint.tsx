import { MoveHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/** celular: avisa que a tabela logo abaixo desliza para o lado (a primeira coluna fica parada) */
export function SwipeHint({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-center gap-1.5 text-xs text-neutral-500 md:hidden", className)}>
      <MoveHorizontal className="h-3.5 w-3.5" aria-hidden /> Deslize para o lado para ver todas as colunas
    </p>
  );
}
