/**
 * Alto de cada tela da equipe: título e descrição no centro, com a ação da tela à direita.
 * Em telas menores, a ação vai para baixo do título, também no centro.
 */
export function Cabecalho({ sobre, titulo, descricao, children }: { sobre?: string; titulo: string; descricao?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="grid items-center justify-items-center gap-4 xl:grid-cols-[1fr_minmax(0,auto)_1fr]">
      <div className="text-center xl:col-start-2">
        {sobre && <p className="text-sm font-bold text-azul">{sobre}</p>}
        <h1 className="text-balance text-3xl font-extrabold sm:text-4xl">{titulo}</h1>
        {descricao && <p className="mx-auto mt-1.5 max-w-2xl text-pretty text-suave">{descricao}</p>}
      </div>
      {children && <div className="whitespace-nowrap xl:col-start-3 xl:justify-self-end">{children}</div>}
    </header>
  );
}
