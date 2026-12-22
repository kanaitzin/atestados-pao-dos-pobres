import type { Metadata } from "next";
import Link from "next/link";
import { query } from "@/lib/db";
import { respostasNovas } from "@/lib/pedidos-servidor";
import { exigirAprendiz } from "@/lib/sessao";
import { formatarData } from "@/lib/regras";
import { Status } from "@/components/Status";

export const metadata: Metadata = { title: "Meus envios" };

export default async function MeusEnvios() {
  const a = await exigirAprendiz();
  const envios = await query<{
    id: string; protocolo: string; tipo: string; descricao_outros: string | null; data_inicio: string; data_fim: string;
    status: string; motivo_status: string | null; criado_em: Date; expurgado: boolean;
  }>(
    `select e.id, e.protocolo, td.nome as tipo, e.descricao_outros, e.data_inicio, e.data_fim, e.status, e.motivo_status, e.criado_em, e.expurgado_em is not null as expurgado
       from envios e join tipos_documento td on td.id = e.tipo_id
      where e.aprendiz_id = $1 order by e.criado_em desc limit 50`,
    [a.id],
  );
  const respostas = await respostasNovas(a.id);
  // Correção de envio já expurgado pela retenção não tem mais o que corrigir.
  const pendentes = envios.filter((e) => e.status === "correcao" && !e.expurgado);

  return (
    <main>
      <h1 className="text-3xl font-extrabold">Meus envios</h1>
      <p className="mt-1 text-suave">{a.turma ?? "Sem turma ativa"}{a.empresa ? ` · ${a.empresa}` : ""}</p>

      {pendentes.map((e) => (
        <div key={e.id} role="alert" className="mt-6 rounded-2xl border border-aviso/30 bg-aviso-fundo p-5">
          <p className="font-bold text-aviso">A secretaria pediu uma correção no {e.protocolo}</p>
          {e.motivo_status && <p className="mt-1 text-tinta">“{e.motivo_status}”</p>}
          <Link href={`/aprendiz/enviar?corrigir=${e.id}`} className="botao-primario mt-4 w-full">Mandar o documento de novo</Link>
        </div>
      ))}

      {respostas > 0 && (
        <div role="status" className="mt-6 rounded-2xl border border-ok/30 bg-ok-fundo p-5">
          <p className="font-bold text-ok">A secretaria atualizou {respostas === 1 ? "seu pedido" : `${respostas} pedidos seus`}</p>
          <Link href="/aprendiz/pedidos" className="botao-secundario mt-3 w-full">Ver o que mudou</Link>
        </div>
      )}

      <Link href="/aprendiz/enviar" className="botao-primario mt-6 w-full min-h-14 text-lg">Enviar novo documento</Link>
      <Link href="/aprendiz/declaracao" className="botao-secundario mt-3 w-full">Minhas declarações</Link>
      <Link href="/aprendiz/pedidos" className="botao-secundario mt-3 w-full">Pedidos à secretaria</Link>

      {envios.length === 0 ? (
        <p className="mt-10 rounded-2xl bg-superficie p-6 text-center text-suave">
          Você ainda não enviou nenhum documento. Quando enviar, ele aparece aqui com o status da secretaria.
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-linha rounded-2xl border border-linha bg-superficie">
          {envios.map((e) => (
            <li key={e.id}>
              <Link href={`/aprendiz/comprovante/${e.id}`} className="flex items-start justify-between gap-3 px-5 py-4 hover:bg-azul-claro/40">
                <div className="min-w-0">
                  <p className="font-bold text-marinho">{e.descricao_outros ?? e.tipo}</p>
                  <p className="text-sm text-suave">
                    {e.data_inicio === e.data_fim ? formatarData(e.data_inicio) : `${formatarData(e.data_inicio)} a ${formatarData(e.data_fim)}`}
                  </p>
                  <p className="whitespace-nowrap text-sm text-suave">{e.protocolo}</p>
                </div>
                <Status status={e.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-10 rounded-2xl border border-linha bg-superficie p-4 text-sm text-suave">
        <strong className="text-marinho">Dica:</strong> deixe o atalho na tela do celular. No Android, toque em ⋮ e depois em
        “Adicionar à tela inicial”. No iPhone, toque em Compartilhar e depois em “Adicionar à Tela de Início”.
      </p>
    </main>
  );
}
