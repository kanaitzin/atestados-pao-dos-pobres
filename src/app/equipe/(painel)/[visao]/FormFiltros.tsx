"use client";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

/**
 * Filtros da lista. No computador, os mais usados ficam numa linha só e o resto atrás de "Mais filtros".
 * No celular, só a busca fica à vista. "contents" mantém os campos como itens da grade.
 * Os campos vazios não vão para o endereço, e a página não recarrega inteira.
 */
export function FormFiltros({ caminho, ativos, ativosExtras, busca, principais, extras, limpar, periodo }: {
  caminho: string;
  ativos: number;
  ativosExtras: number;
  busca: React.ReactNode;
  principais: React.ReactNode;
  extras: React.ReactNode;
  limpar: React.ReactNode;
  periodo: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const [filtrando, iniciar] = useTransition();
  const router = useRouter();
  const id = useId();

  function filtrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (typeof v === "string" && v.trim()) q.set(k, v.trim());
    iniciar(() => router.push(q.size ? `${caminho}?${q}` : caminho));
  }

  const campos = aberto ? "contents" : "hidden";
  return (
    <form method="get" action={caminho} onSubmit={filtrar} role="search" aria-label="Filtrar a lista" className="mt-5 rounded-2xl border border-linha bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-[1.6fr_1fr_1fr_1.2fr_1.2fr_1.4fr_auto]">
        {busca}
        <div id={`${id}-principais`} className={`${campos} sm:contents`}>{principais}</div>
        <div className="flex items-end gap-2">
          <button disabled={filtrando} className="botao-primario min-h-10 flex-1 px-5 text-sm">{filtrando ? "Filtrando…" : "Filtrar"}</button>
          {limpar}
        </div>
        <div id={`${id}-extras`} className={campos}>{extras}</div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" aria-expanded={aberto} aria-controls={`${id}-principais ${id}-extras`} onClick={() => setAberto((a) => !a)}
          className="inline-flex min-h-9 items-center gap-2 rounded-full border border-linha px-3 font-bold text-marinho hover:border-azul">
          {aberto ? "Menos filtros" : "Mais filtros"}
          {ativos > 0 && <span className="rounded-full bg-azul px-2 text-xs text-white sm:hidden">{ativos}</span>}
          {ativosExtras > 0 && <span className="hidden rounded-full bg-azul px-2 text-xs text-white sm:inline">{ativosExtras}</span>}
        </button>
        <div className={`${campos} sm:contents`}>{periodo}</div>
      </div>
    </form>
  );
}
