import { Aviso } from "./Aviso";

/** Lista editável em linha (empresas, cursos): cada linha é um formulário pequeno. */
export function ListaSimples({ itens, acao, comSigla, rotuloNovo, ok, erro }: {
  itens: { id: string; nome: string; sigla?: string; ativo: boolean; uso: number }[];
  acao: (f: FormData) => Promise<void>; comSigla?: boolean; rotuloNovo: string; ok?: string; erro?: string;
}) {
  return (
    <section className="max-w-3xl">
      <Aviso ok={ok} erro={erro} />
      <form action={acao} className="flex flex-wrap items-end gap-2 rounded-2xl border border-linha bg-white p-4">
        <div className="flex-1">
          <label htmlFor="novo-nome" className="mb-1 block text-sm font-bold text-marinho">{rotuloNovo}</label>
          <input id="novo-nome" name="nome" required className="campo min-h-10 px-3 text-sm" />
        </div>
        {comSigla && (
          <div className="w-28">
            <label htmlFor="novo-sigla" className="mb-1 block text-sm font-bold text-marinho">Sigla</label>
            <input id="novo-sigla" name="sigla" required maxLength={6} className="campo min-h-10 px-3 text-sm uppercase" />
          </div>
        )}
        <button className="botao-primario min-h-10 text-sm">Adicionar</button>
      </form>
      <ul className="mt-4 divide-y divide-linha/70 rounded-2xl border border-linha bg-white">
        {itens.map((i) => (
          <li key={i.id}>
            <form action={acao} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
              <input type="hidden" name="id" value={i.id} />
              <input name="nome" defaultValue={i.nome} aria-label="Nome" className="campo min-h-9 flex-1 px-3 text-sm" />
              {comSigla && <input name="sigla" defaultValue={i.sigla} aria-label="Sigla" maxLength={6} className="campo min-h-9 w-24 px-3 text-sm uppercase" />}
              <span className="w-24 text-right text-sm text-suave">{i.uso} em uso</span>
              <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="ativo" defaultChecked={i.ativo} className="size-4 accent-azul" /> Ativo</label>
              <button className="botao-secundario min-h-9 px-3 text-sm">Salvar</button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
