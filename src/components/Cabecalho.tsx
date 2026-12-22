import { Coracao } from "./Logo";

/**
 * Alto de cada tela da equipe: título e descrição no centro, com a ação da tela à direita.
 * Em telas menores, a ação vai para baixo do título, também no centro.
 */
export function Cabecalho({ sobre, titulo, descricao, children }: { sobre?: string; titulo: string; descricao?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="relative isolate grid items-center justify-items-center gap-4 rounded-3xl py-6 pl-6 pr-(--fita-espaco) [background:var(--banner)] xl:grid-cols-[1fr_minmax(0,auto)_1fr]">
      {/* Enfeite cortado na borda, à parte: o menu "Baixar" precisa passar para fora do cabeçalho */}
      <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-3xl">
        <Coracao className="-left-5 -top-3 w-44 opacity-[.06] xl:opacity-15" />
        <span className="absolute inset-y-0 right-0 w-20 [background:var(--fita)]" />
      </div>
      <div className="text-center xl:col-start-2">
        {sobre && <p className="text-sm font-bold text-suave">{sobre}</p>}
        <h1 className="text-balance text-3xl font-extrabold sm:text-4xl">{titulo}</h1>
        {descricao && <p className="mx-auto mt-1.5 max-w-2xl text-pretty text-suave">{descricao}</p>}
      </div>
      {children && <div className="whitespace-nowrap xl:col-start-3 xl:justify-self-end">{children}</div>}
    </header>
  );
}
