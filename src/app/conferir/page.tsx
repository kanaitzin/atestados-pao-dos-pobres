import type { Metadata } from "next";
import Link from "next/link";
import { Aparencia } from "@/components/Aparencia";
import { Capa } from "@/components/Capa";
import { Logo } from "@/components/Logo";
import { conferirCodigo } from "@/lib/declaracao-servidor";
import { quandoAssinou } from "@/lib/declaracao";
import { formatarData } from "@/lib/regras";

export const metadata: Metadata = { title: "Conferir declaração" };

/** Página pública para a escola ou a empresa que recebeu uma declaração. Mostra só o que já está no papel, sem o CPF. */
export default async function Conferir({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const { codigo } = await searchParams;
  const digitado = typeof codigo === "string" ? codigo.slice(0, 40) : "";
  const d = digitado ? await conferirCodigo(digitado) : null;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-12 sm:pt-16">
      <Capa className="h-80 sm:h-[22rem]" />
      <Aparencia curto="celular" noForte className="absolute right-4 top-3.5 z-20" />
      <Link href="/" aria-label="Voltar para o início" className="na-cor-forte mx-auto rounded-lg focus-visible:outline-lat"><Logo largura={140} /></Link>
      <div className="mt-8 rounded-2xl border border-linha bg-superficie p-6 shadow-folha sm:p-8">
        <h1 className="text-center text-3xl font-extrabold">Conferir declaração</h1>
        {d?.anulada ? (
          <p role="alert" className="mt-5 rounded-xl bg-erro-fundo px-4 py-3 text-erro"><strong>Declaração anulada.</strong> A secretaria anulou a folha com o código <span className="whitespace-nowrap">{d.codigo}</span>. Ela não vale mais.</p>
        ) : d ? (
          <div role="status">
            <p className="mt-5 rounded-xl bg-ok-fundo px-4 py-3 text-center font-bold text-ok">Declaração verdadeira</p>
            <p className="mt-4 text-suave"><strong className="text-marinho">{d.folha.titulo}</strong>, emitida pela Fundação Pão dos Pobres em {formatarData(d.emitidaEm)}. Os dados do papel precisam ser iguais a estes:</p>
            <dl className="mt-4 divide-y divide-linha">
              {[["Nome", d.nome], ...d.folha.linhas].map(([rotulo, texto]) => (
                <div key={rotulo} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
                  <dt className="text-suave">{rotulo}</dt>
                  <dd className="break-words font-bold text-marinho">{texto}</dd>
                </div>
              ))}
            </dl>
            {d.folha.tabela && (
              <>
                <table className="mt-4 w-full text-left text-sm">
                  <thead className="bg-azul-claro text-marinho"><tr>{d.folha.tabela.colunas.map((c) => <th key={c} className="px-2 py-2">{c}</th>)}</tr></thead>
                  <tbody className="divide-y divide-linha">
                    {d.folha.tabela.linhas.map((l) => <tr key={l.join()}>{l.map((c, i) => <td key={i} className="px-2 py-2">{c}</td>)}</tr>)}
                  </tbody>
                </table>
                <p className="mt-3 text-sm text-suave">{d.folha.tabela.nota}</p>
              </>
            )}
            <p className="mt-4 rounded-xl bg-azul-claro px-4 py-3 text-marinho">
              {d.assinatura ? <>Assinada eletronicamente por <strong>{d.assinatura.nome}</strong>, {d.assinatura.cargo}, em {quandoAssinou(d.assinatura.em)}.</> : "Sem assinatura eletrônica."}
            </p>
            <p className="mt-4 text-sm text-suave">Vale para a data em que foi emitida. Código <span className="whitespace-nowrap">{d.codigo}</span>.</p>
          </div>
        ) : (
          <p className="mt-2 text-center text-suave">Digite o código que está no pé da folha.</p>
        )}
        {digitado && !d && (
          <p role="alert" className="mt-4 rounded-xl bg-erro-fundo px-4 py-3 text-erro">Não encontramos este código. Confira as letras e os números. Se estiver igual ao papel, fale com a secretaria do programa.</p>
        )}
        <form action="/conferir" className={d ? "mt-6 border-t border-linha pt-5" : "mt-6"}>
          <label htmlFor="codigo" className="rotulo">{d ? "Conferir outro código" : "Código"}</label>
          <input id="codigo" name="codigo" required maxLength={20} defaultValue={d ? "" : digitado} placeholder="ABCDE-FGHJK" autoComplete="off" autoCapitalize="characters" className="campo uppercase" />
          <button className={`${d ? "botao-secundario" : "botao-primario"} mt-4 w-full`}>Conferir</button>
        </form>
      </div>
      <Link href="/privacidade" className="mt-6 text-center text-sm text-suave underline underline-offset-2 hover:text-marinho">Como cuidamos dos dados</Link>
    </main>
  );
}
