/*
 * Logo em vetor (public/brand/marca.svg), nítida em qualquer tela e pintada nas cores do tema (--logo-a e --logo-b).
 * Nas cores da Fundação são as originais; sobre a área de cor forte, fica de uma cor só. Proporção 289 × 174.
 * Relatórios, e-mails e o cartaz usam sempre a versão original.
 */
export function Logo({ largura = 120, className = "" }: { largura?: number; className?: string }) {
  return (
    <svg role="img" aria-label="Fundação Pão dos Pobres" viewBox="0 0 289 174" width={largura} height={Math.round((largura * 174) / 289)} className={`logo ${className}`}>
      <use href="/brand/marca.svg#logo" />
    </svg>
  );
}

/** Só o coração da logo, bem de leve, como marca-d'água. O pai precisa de "relative" e cortar o que sobra. */
export function Coracao({ className = "" }: { className?: string }) {
  return <svg aria-hidden focusable="false" viewBox="0 0 124 112" className={`pointer-events-none absolute ${className}`}><use href="/brand/marca.svg#coracao" /></svg>;
}
