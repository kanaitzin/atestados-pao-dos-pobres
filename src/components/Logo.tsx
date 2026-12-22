/* Logo em vetor (public/brand/logo-pao-dos-pobres.svg): nítida em qualquer tela. Proporção 289 × 174. */
export function Logo({ largura = 120, className = "" }: { largura?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo-pao-dos-pobres.svg" alt="Fundação Pão dos Pobres" width={largura} height={Math.round((largura * 174) / 289)} className={`logo ${className}`} />
  );
}
