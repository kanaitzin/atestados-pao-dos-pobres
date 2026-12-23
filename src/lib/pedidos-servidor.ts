import "server-only";
import { query, transacao } from "./db";
import { MAX_ABERTOS, type Situacao, type TipoPedido } from "./pedidos";

export type Pedido = { id: string; tipo: TipoPedido; detalhe: string | null; situacao: Situacao; resposta: string | null; respondido_em: Date | null; criado_em: Date; novo: boolean; /** Documento que veio com a resposta */ anexo_nome: string | null };

/** Resposta que o aprendiz ainda não abriu. */
const NOVA = "(p.respondido_em is not null and (p.visto_em is null or p.visto_em < p.respondido_em))";

/** O aprendiz só recebe o documento com o pedido concluído: se a secretaria anexou o arquivo errado, reabrir já o esconde. */
export const ANEXO_LIBERADO = "p.situacao in ('pronto', 'recusado')";

export const pedidosDe = (aprendizId: string) => query<Pedido>(
  `select p.id, p.tipo, p.detalhe, p.situacao, p.resposta, p.respondido_em, p.criado_em, case when ${ANEXO_LIBERADO} then p.anexo_nome end as anexo_nome, ${NOVA} as novo
     from pedidos p where p.aprendiz_id = $1 order by novo desc, p.criado_em desc limit 50`, [aprendizId]);

export async function respostasNovas(aprendizId: string) {
  const [r] = await query<{ n: number }>(`select count(*)::int as n from pedidos p where p.aprendiz_id = $1 and ${NOVA}`, [aprendizId]);
  return r.n;
}

/** Só as respostas que estavam na tela: a que chegar enquanto a página abre continua como nova. */
export const marcarVistos = (ids: string[]) => query("update pedidos set visto_em = respondido_em where id = any($1::uuid[])", [ids]);

export async function criarPedido(aprendizId: string, tipo: TipoPedido, detalhe: string | null): Promise<string | null> {
  return transacao(async (q) => {
    // Tranca a pessoa: dois toques no botão, ou dois aparelhos, não passam do limite nem repetem o pedido
    await q("select 1 from aprendizes where id = $1 for update", [aprendizId]);
    const abertos = await q<{ tipo: string; detalhe: string | null }>("select tipo, detalhe from pedidos where aprendiz_id = $1 and situacao in ('aberto', 'andamento')", [aprendizId]);
    if (abertos.some((p) => p.tipo === tipo && p.detalhe === detalhe)) return "Você já fez esse pedido. Ele está na lista abaixo, esperando a secretaria.";
    if (abertos.length >= MAX_ABERTOS) return `Você já tem ${MAX_ABERTOS} pedidos esperando. Aguarde a secretaria responder ou cancele um deles.`;
    await q("insert into pedidos (aprendiz_id, tipo, detalhe) values ($1, $2, $3)", [aprendizId, tipo, detalhe]);
    return null;
  });
}

/** Cancelar só enquanto a secretaria não começou. */
export async function cancelarPedido(aprendizId: string, id: string) {
  return (await query("update pedidos set situacao = 'cancelado' where id = $1 and aprendiz_id = $2 and situacao = 'aberto' returning id", [id, aprendizId])).length > 0;
}

// ---------- Equipe ----------
export const LISTAS = {
  novos: { rotulo: "Novos", onde: "p.situacao = 'aberto'", ordem: "p.criado_em", vazio: "Nenhum pedido novo. Quando um aprendiz pedir algo, aparece aqui." },
  andamento: { rotulo: "Em andamento", onde: "p.situacao = 'andamento'", ordem: "p.criado_em", vazio: "Nenhum pedido em andamento." },
  concluidos: { rotulo: "Concluídos", onde: "p.situacao in ('pronto', 'recusado', 'cancelado')", ordem: "coalesce(p.respondido_em, p.criado_em) desc", vazio: "Nenhum pedido concluído ainda." },
} as const;
export type Lista = keyof typeof LISTAS;
export const LIMITE_PEDIDOS = 100;

export type PedidoDaEquipe = Pedido & { aprendiz_id: string; nome: string; turma: string | null; por: string | null };

export async function listarPedidos(lista: Lista) {
  const { onde, ordem } = LISTAS[lista];
  const [pedidos, [totais]] = await Promise.all([
    query<PedidoDaEquipe>(
      `select p.id, p.tipo, p.detalhe, p.situacao, p.resposta, p.respondido_em, p.criado_em, p.anexo_nome, ${NOVA} as novo,
              p.aprendiz_id, coalesce(a.nome_social, a.nome_completo) as nome, t.nome as turma, u.nome as por
         from pedidos p join aprendizes a on a.id = p.aprendiz_id
         left join vinculos_atuais v on v.aprendiz_id = a.id left join turmas t on t.id = v.turma_id
         left join usuarios_equipe u on u.id = p.respondido_por
        where ${onde} order by ${ordem} limit ${LIMITE_PEDIDOS}`),
    query<Record<Lista, number>>(`select ${(Object.keys(LISTAS) as Lista[]).map((l) => `count(*) filter (where ${LISTAS[l].onde})::int as ${l}`).join(", ")} from pedidos p`),
  ]);
  return { pedidos, totais };
}
