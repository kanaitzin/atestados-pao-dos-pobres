import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { BaixarDeclaracao } from "@/components/BaixarDeclaracao";
import { Selo } from "@/components/Status";
import { SITUACOES, TIPOS_PEDIDO, ehTipo } from "@/lib/pedidos";
import { marcarVistos, pedidosDe } from "@/lib/pedidos-servidor";
import { formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { exigirAprendiz } from "@/lib/sessao";
import { Cancelar, FormPedido } from "./Formularios";

export const metadata: Metadata = { title: "Pedidos à secretaria" };

const dia = (d: Date) => formatarData(hojeEmPortoAlegre(new Date(d)));

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const a = await exigirAprendiz();
  const { tipo } = await searchParams;
  const pedidos = await pedidosDe(a.id);
  const novos = pedidos.filter((p) => p.novo).map((p) => p.id);
  if (novos.length) after(() => marcarVistos(novos));
  return (
    <main>
      <Link href="/aprendiz" className="text-sm text-suave underline underline-offset-2">Voltar para meus envios</Link>
      <h1 className="mt-3 text-3xl font-extrabold">Pedidos à secretaria</h1>
      <p className="mt-2 text-suave">
        Peça um documento ou uma correção e acompanhe a resposta aqui. A declaração de matrícula e a de faltas você baixa na hora em{" "}
        <Link href="/aprendiz/declaracao" className="underline underline-offset-2">Minhas declarações</Link>.
      </p>

      <section aria-label="Novo pedido" className="mt-6 cartao p-5"><FormPedido inicial={ehTipo(tipo) ? tipo : ""} /></section>

      <h2 className="mt-8 text-xl font-extrabold">Meus pedidos</h2>
      {pedidos.length === 0 ? <p className="mt-2 text-suave">Você ainda não fez nenhum pedido.</p> : (
        <ul className="mt-3 space-y-3">
          {pedidos.map((p) => {
            const { rotulo } = TIPOS_PEDIDO[p.tipo];
            return (
              <li key={p.id} className="cartao p-5">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <h3 className="font-bold">{rotulo}</h3>
                  <Selo tom={SITUACOES[p.situacao].tom}>{SITUACOES[p.situacao].rotulo}</Selo>
                </div>
                <p className="text-sm text-suave">Pedido em {dia(p.criado_em)}</p>
                {p.detalhe && <p className="mt-2 whitespace-pre-line break-words">{p.detalhe}</p>}
                {p.resposta && (
                  <div className="mt-3 rounded-xl bg-azul-claro px-4 py-3">
                    <p className="text-sm font-bold text-marinho">Resposta da secretaria{p.respondido_em && `, ${dia(p.respondido_em)}`}</p>
                    <p className="whitespace-pre-line break-words text-tinta">{p.resposta}</p>
                  </div>
                )}
                {p.anexo_nome && (
                  <div className="mt-3">
                    <BaixarDeclaracao href={`/api/pedidos/${p.id}/anexo`} rotulo="Baixar documento" nome={`Baixar documento: ${p.anexo_nome}`} className="botao-primario w-full" />
                    <p className="mt-1.5 break-words text-center text-sm text-suave">{p.anexo_nome}</p>
                  </div>
                )}
                {p.situacao === "aberto" && <Cancelar id={p.id} rotulo={rotulo} />}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
