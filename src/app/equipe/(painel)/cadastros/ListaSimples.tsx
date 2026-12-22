import { FormAcao } from "@/components/FormAcao";
import { Aviso } from "./Aviso";

/** Lista editável em linha (empresas, cursos): cada linha é um formulário pequeno. */
export function ListaSimples({ itens, acao, comSigla, rotuloNovo, ok, erro }: {
  itens: { id: string; nome: string; sigla?: string; ativo: boolean; uso: number }[];
  acao: (f: FormData) => Promise<void>; comSigla?: boolean; rotuloNovo: string; ok?: string; erro?: string;
}) {
  return (
    <section className="mx-auto max-w-3xl">
      <Aviso ok={ok} erro={erro} />
      <FormAcao acao={acao} novo className="flex flex-wrap items-end gap-2 cartao p-4">
        <div className="min-w-full flex-1 sm:min-w-0">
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
      </FormAcao>
      <ul className="mt-4 divide-y divide-linha/70 cartao">
        {itens.map((i) => (
          <li key={i.id}>
            <FormAcao acao={acao} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
              <input type="hidden" name="id" value={i.id} />
              <input name="nome" defaultValue={i.nome} aria-label="Nome" className="campo min-h-10 min-w-full flex-1 px-3 text-sm sm:min-w-0" />
              {comSigla && <input name="sigla" defaultValue={i.sigla} aria-label="Sigla" maxLength={6} className="campo min-h-10 w-24 px-3 text-sm uppercase" />}
              <span className="mr-auto text-sm text-suave sm:mr-0 sm:w-24 sm:text-right">{i.uso} em uso</span>
              <label className="flex min-h-10 items-center gap-2 px-1 text-sm"><input type="checkbox" name="ativo" defaultChecked={i.ativo} className="size-5 accent-azul" /> Ativo</label>
              <button className="botao-secundario min-h-10 px-3 text-sm">Salvar</button>
            </FormAcao>
          </li>
        ))}
      </ul>
    </section>
  );
}
