import type { Metadata } from "next";
import Link from "next/link";
import { Cabecalho } from "@/components/Cabecalho";
import { Selo } from "@/components/Status";
import { SITUACOES, TIPOS_PEDIDO } from "@/lib/pedidos";
import { LIMITE_PEDIDOS, LISTAS, listarPedidos, type Lista } from "@/lib/pedidos-servidor";
import { formatarData, hojeEmPortoAlegre } from "@/lib/regras";
import { exigirEquipe } from "@/lib/sessao";
import { ReabrirPedido, Responder } from "./Formularios";

export const metadata: Metadata = { title: "Pedidos dos aprendizes" };

const AVISOS: Record<string, string> = {
  pronto: "Resposta enviada. O pedido está em Concluídos.",
  recusado: "Resposta enviada. O pedido está em Concluídos.",
  andamento: "O aprendiz já vê que o pedido está em andamento.",
  reaberto: "Pedido reaberto. Escreva a nova resposta abaixo.",
};
const dia = (d: Date) => formatarData(hojeEmPortoAlegre(new Date(d)));

export default async function Pedidos({ searchParams }: { searchParams: Promise<{ ver?: string; ok?: string }> }) {
  await exigirEquipe();
  const { ver, ok } = await searchParams;
  const lista: Lista = typeof ver === "string" && Object.hasOwn(LISTAS, ver) ? (ver as Lista) : "novos";
  const aviso = typeof ok === "string" && Object.hasOwn(AVISOS, ok) ? AVISOS[ok] : null;
  const { pedidos, totais } = await listarPedidos(lista);
  return (
    <main>
      <Cabecalho titulo="Pedidos" descricao="O que os aprendizes pediram à secretaria. A resposta aparece no celular de quem pediu." />
      <div className="mx-auto mt-5 max-w-3xl">
        <nav aria-label="Situação dos pedidos" className="flex flex-wrap justify-center gap-2">
          {(Object.keys(LISTAS) as Lista[]).map((l) => (
            <Link key={l} href={`/equipe/pedidos?ver=${l}`} aria-current={l === lista ? "page" : undefined} className={l === lista ? "chip-ativo" : "chip"}>
              {LISTAS[l].rotulo} <span className="tabular-nums">{totais[l]}</span>
            </Link>
          ))}
        </nav>
        {aviso && <p role="status" className="mt-4 rounded-xl bg-ok-fundo px-4 py-3 text-center font-bold text-ok">{aviso}</p>}
        {pedidos.length === 0 ? <p className="mt-6 cartao p-8 text-center text-suave">{LISTAS[lista].vazio}</p> : (
          <ul className="mt-5 space-y-4">
            {pedidos.map((p) => {
              const { rotulo } = TIPOS_PEDIDO[p.tipo];
              const pendente = p.situacao === "aberto" || p.situacao === "andamento";
              return (
                <li key={p.id} className="cartao p-5">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <h2 className="text-lg font-bold">{rotulo}</h2>
                    <Selo tom={SITUACOES[p.situacao].tom}>{p.situacao === "aberto" ? "Novo" : SITUACOES[p.situacao].rotulo}</Selo>
                  </div>
                  <p className="text-suave">
                    <Link href={`/equipe/cadastros/aprendizes/${p.aprendiz_id}`} className="font-bold text-azul underline underline-offset-2">{p.nome}</Link>
                    {" · "}{p.turma ?? "sem turma"} · pedido em {dia(p.criado_em)}
                  </p>
                  {p.detalhe && <p className="mt-3 whitespace-pre-line break-words">{p.detalhe}</p>}
                  {pendente && p.tipo === "comparecimento" && (
                    <p className="mt-3 rounded-xl bg-azul-claro px-4 py-3 text-sm">
                      Esta o sistema faz: <Link href={`/equipe/cadastros/aprendizes/${p.aprendiz_id}#declaracoes`} className="font-bold text-marinho underline underline-offset-2">emitir na ficha</Link>.
                      Depois volte aqui e avise que está pronta.
                    </p>
                  )}
                  {!pendente && p.resposta && <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-azul-claro px-4 py-3">{p.resposta}</p>}
                  {!pendente && p.anexo_nome && <p className="mt-2">Documento: <a href={`/api/pedidos/${p.id}/anexo`} className="break-words font-bold text-azul underline underline-offset-2">{p.anexo_nome}</a></p>}
                  {p.respondido_em && p.por && <p className="mt-2 text-sm text-suave">Respondido por {p.por}, {dia(p.respondido_em)}{!pendente && !p.novo && ". O aprendiz já viu"}.</p>}
                  {pendente ? <Responder key={String(p.respondido_em)} anexo={p.anexo_nome} id={p.id} de={p.situacao as "aberto" | "andamento"} resposta={p.resposta} nome={p.nome} /> : p.situacao !== "cancelado" && <ReabrirPedido id={p.id} rotulo={`${rotulo}, ${p.nome}`} />}
                </li>
              );
            })}
          </ul>
        )}
        {totais[lista] > LIMITE_PEDIDOS && <p className="mt-4 text-center text-sm text-suave">Mostrando {LIMITE_PEDIDOS} de {totais[lista]}.</p>}
      </div>
    </main>
  );
}
