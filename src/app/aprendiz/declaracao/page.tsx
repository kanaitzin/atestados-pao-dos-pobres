import type { Metadata } from "next";
import Link from "next/link";
import { BaixarDeclaracao } from "@/components/BaixarDeclaracao";
import { FALTA, linhasDaDeclaracao } from "@/lib/declaracao";
import { declaracaoDe } from "@/lib/declaracao-servidor";
import { exigirAprendiz } from "@/lib/sessao";

export const metadata: Metadata = { title: "Declaração de matrícula" };

export default async function Declaracao() {
  const a = await exigirAprendiz();
  const r = await declaracaoDe(a.id);
  return (
    <main>
      <Link href="/aprendiz" className="text-sm text-suave underline underline-offset-2">Voltar para meus envios</Link>
      <h1 className="mt-3 text-3xl font-extrabold">Declaração de matrícula</h1>
      <p className="mt-2 text-suave">Mostra que você está no programa, com o curso, o turno, os dias e o horário. Serve para a escola, a empresa ou quem mais pedir.</p>
      {"falta" in r ? (
        <p className="mt-6 rounded-2xl border border-aviso/30 bg-aviso-fundo p-5 text-aviso">{FALTA.aprendiz[r.falta]}</p>
      ) : (
        <>
          <dl className="mt-6 divide-y divide-linha rounded-2xl border border-linha bg-superficie">
            {[["Nome", r.dados.nome], ...linhasDaDeclaracao(r.dados)].map(([rotulo, texto]) => (
              <div key={rotulo} className="grid grid-cols-[7.5rem_1fr] gap-3 px-5 py-3">
                <dt className="text-suave">{rotulo}</dt>
                <dd className="font-bold text-marinho">{texto}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-suave">Algum dado errado? Fale com a secretaria antes de baixar.</p>
          <div className="mt-6"><BaixarDeclaracao href="/api/declaracao" className="botao-primario w-full min-h-14 text-lg" /></div>
          <p className="mt-6 rounded-2xl border border-linha bg-superficie p-4 text-sm text-suave">
            A folha tem um código para quem receber conferir se ela é verdadeira. Se pedirem assinatura, leve impressa para a secretaria assinar.
          </p>
        </>
      )}
    </main>
  );
}
