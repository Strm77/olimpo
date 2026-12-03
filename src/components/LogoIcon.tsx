import { useId } from "react";

/**
 * Logo em PNG branco sem fundo, usado como máscara: o desenho assume a cor do texto
 * (branco no trilho escuro, preto quando o botão está verde-limão).
 */
export function LogoIcon({ src, className, name }: { src: string; className?: string; name: string }) {
  const id = `${name}-logo-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true" fill="none">
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
        <image href={src} width="128" height="128" />
      </mask>
      <rect width="128" height="128" fill="currentColor" mask={`url(#${id})`} />
    </svg>
  );
}
