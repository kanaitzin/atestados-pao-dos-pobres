import type { Metadata } from "next";
import Link from "next/link";
import { BaixarDeclaracao, FormFaltas } from "@/components/BaixarDeclaracao";
import { FormAcao } from "@/components/FormAcao";
import { SeloAssinatura } from "@/components/SeloAssinatura";
import { FALTA, TITULOS, linhasDaDeclaracao } from "@/lib/declaracao";
import { declaracaoDe, emitidas } from "@/lib/declaracao-servidor";
import { formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { exigirAprendiz } from "@/lib/sessao";
import { pedirAssinaturaDaMinha } from "./actions";

export const metadata: Metadata = { title: "Minhas declarações" };

export default async function Declaracoes() {
  const a = await exigirAprendiz();
  const [r, todas] = await Promise.all([declaracaoDe(a.id), emitidas(a.id)]);
  const folhas = todas.filter((d) => !d.anulada);
  return (
    <main>
      <Link href="/aprendiz" className="text-sm text-suave underline underline-offset-2">Voltar para meus envios</Link>
      <h1 className="mt-3 text-3xl font-extrabold">Minhas declarações</h1>
      <p className="mt-2 text-suave">Para a escola, a empresa ou quem mais pedir. Cada folha tem um código para quem receber conferir se ela é verdadeira.</p>

      <section aria-labelledby="matricula" className="mt-6 cartao p-5">
        <h2 id="matricula" className="text-xl font-extrabold">Matrícula</h2>
        <p className="mt-1 text-suave">Mostra que você está no programa.</p>
        {"falta" in r ? (
          <p className="mt-4 rounded-xl bg-aviso-fundo px-4 py-3 text-aviso">{FALTA.aprendiz[r.falta]}</p>
        ) : (
          <>
            <dl className="mt-3 divide-y divide-linha">
              {[["Nome", r.dados.nome], ...linhasDaDeclaracao(r.dados)].map(([rotulo, texto]) => (
                <div key={rotulo} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5">
                  <dt className="text-suave">{rotulo}</dt>
                  <dd className="font-bold text-marinho">{texto}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 mb-4 text-sm text-suave">Algum dado errado? <Link href="/aprendiz/pedidos?tipo=cadastro" className="underline underline-offset-2">Peça a correção</Link> antes de baixar.</p>
            <BaixarDeclaracao href="/api/declaracao" className="botao-primario w-full" />
          </>
        )}
      </section>

      <section aria-labelledby="faltas" className="mt-5 cartao p-5">
        <h2 id="faltas" className="text-xl font-extrabold">Faltas justificadas</h2>
        <p className="mt-1 mb-4 text-suave">Lista os dias dos documentos que a secretaria aceitou. O motivo não aparece.</p>
        <FormFaltas hoje={hojeEmPortoAlegre()} />
      </section>

      <section aria-labelledby="comparecimento" className="mt-5 cartao p-5">
        <h2 id="comparecimento" className="text-xl font-extrabold">Comparecimento</h2>
        <p className="mt-1 text-suave">Precisa provar que esteve na aula, numa reunião ou numa entrevista? A secretaria faz, e a folha aparece na lista abaixo.</p>
        <Link href="/aprendiz/pedidos?tipo=comparecimento" className="botao-secundario mt-4 w-full">Pedir comparecimento</Link>
      </section>

      {folhas.length > 0 && (
        <section aria-labelledby="folhas" className="mt-5 cartao p-5">
          <h2 id="folhas" className="text-xl font-extrabold">Folhas já feitas</h2>
          <p className="mt-1 text-suave">Pediram a assinatura da coordenação? Toque em “Pedir assinatura” e baixe de novo quando aparecer “Assinada”.</p>
          <ul className="mt-2 divide-y divide-linha">
            {folhas.map((d) => {
              const qual = `${TITULOS[d.tipo]}, ${d.resumo}`;
              return (
                <li key={d.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <h3 className="font-bold">{TITULOS[d.tipo]}</h3>
                    <SeloAssinatura d={d} />
                  </div>
                  <p className="text-sm text-suave">{d.resumo}</p>
                  <p className="mb-3 text-sm text-suave">Feita {d.por ? "pela secretaria " : ""}em {formatarData(d.emitida_em)}</p>
                  <div className="flex flex-wrap gap-2">
                    <div><BaixarDeclaracao href={`/api/declaracao?id=${d.id}`} rotulo="Baixar (PDF)" nome={`Baixar ${qual}`} className="botao-secundario min-h-11 px-4" /></div>
                    {!d.pedida && (
                      <FormAcao acao={pedirAssinaturaDaMinha}>
                        <input type="hidden" name="id" value={d.id} />
                        <button aria-label={`Pedir assinatura: ${qual}`} className="botao-secundario min-h-11 px-4">Pedir assinatura</button>
                      </FormAcao>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-6 text-sm text-suave">Precisa de outro documento? <Link href="/aprendiz/pedidos" className="underline underline-offset-2">Faça um pedido à secretaria</Link>.</p>
    </main>
  );
}
