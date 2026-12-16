"use client";

import { useId, useState } from "react";

/**
 * No celular, os filtros ocupavam a tela inteira antes da lista. Ali ficam recolhidos atrás de
 * "Mais filtros"; a busca e o botão Filtrar continuam sempre à vista. No computador (sm+) tudo aparece.
 * "contents" mantém os campos como itens da grade do formulário.
 */
export function FiltrosRecolhiveis({ ativos, busca, campos, acoes, periodo }: {
  ativos: number;
  busca: React.ReactNode;
  campos: React.ReactNode;
  acoes: React.ReactNode;
  periodo: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        {busca}
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={`${id}-campos ${id}-periodo`}
          onClick={() => setAberto((a) => !a)}
          className="botao-secundario min-h-10 text-sm sm:hidden"
        >
          {aberto ? "Menos filtros" : "Mais filtros"}
          {ativos > 0 && <span className="rounded-full bg-azul px-2 text-xs text-white">{ativos}</span>}
        </button>
        <div id={`${id}-campos`} className={`${aberto ? "contents" : "hidden"} sm:contents`}>{campos}</div>
        {acoes}
      </div>
      <div id={`${id}-periodo`} className={`${aberto ? "flex" : "hidden"} mt-3 flex-wrap items-center gap-2 text-sm sm:flex`}>
        {periodo}
      </div>
    </>
  );
}
