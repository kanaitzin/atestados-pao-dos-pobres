import "server-only";
import { VISOES } from "./consultas";
import { query } from "./db";
import { TITULOS, type TipoDeclaracao } from "./declaracao";
import { TIPOS_PEDIDO, type TipoPedido } from "./pedidos";
import { HOJE_SQL } from "./regras";

/** A partir de quantos dias de espera a tela chama atenção (dias corridos: sexta para segunda são 3). */
export const DIAS_ATENCAO = 3;
const MOSTRAR = 3;

export type Fila = "triagem" | "retirada" | "pedidos" | "assinaturas" | "correcoes";
export type Item = { id: string; nome: string; assunto: string; dias: number; sem_email: boolean };
export type Resumo = { total: number; itens: Item[] };

const NOME = "coalesce(a.nome_social, a.nome_completo)";
const envios = (fila: Fila, onde: string, desde: string) => `
  select '${fila}' as fila, e.id, ${NOME} as nome, td.nome as assunto, ${desde} as desde, coalesce(a.email, '') = '' as sem_email
    from envios e join aprendizes a on a.id = e.aprendiz_id join tipos_documento td on td.id = e.tipo_id where ${onde}`;

/** O que espera a secretaria, com os três mais antigos de cada fila. Uma consulta só: na Vercel, cada cópia do site tem uma conexão. */
export async function filasDeHoje(): Promise<Record<Fila, Resumo>> {
  const linhas = await query<Item & { fila: Fila; total: number }>(`
    with tudo as (
      ${envios("triagem", VISOES.triagem.where, "coalesce((select max(ev.em) from eventos ev where ev.envio_id = e.id and ev.tipo in ('enviado', 'reenviado')), e.criado_em)")}
      union all ${envios("retirada", VISOES.retirada.where, "coalesce(e.triado_em, e.criado_em)")}
      union all ${envios("correcoes", `e.status = 'correcao' and a.ativo and (e.triado_em at time zone 'America/Sao_Paulo')::date <= ${HOJE_SQL} - ${DIAS_ATENCAO}`, "e.triado_em")}
      union all select 'pedidos', p.id, ${NOME}, p.tipo, p.criado_em, false from pedidos p join aprendizes a on a.id = p.aprendiz_id where p.situacao in ('aberto', 'andamento')
      union all select 'assinaturas', d.id, d.dados->>'nome', d.tipo, d.assinatura_pedida_em, false from declaracoes d
        where d.assinatura_pedida_em is not null and d.assinada_em is null and d.anulada_em is null
    ), ordem as (
      select *, row_number() over (partition by fila order by desde, id) as n, count(*) over (partition by fila)::int as total from tudo
    )
    select fila, id, nome, assunto, sem_email, total, (${HOJE_SQL} - (desde at time zone 'America/Sao_Paulo')::date)::int as dias
      from ordem where n <= ${MOSTRAR} order by fila, n`);
  const vazia = (): Resumo => ({ total: 0, itens: [] });
  const r: Record<Fila, Resumo> = { triagem: vazia(), retirada: vazia(), pedidos: vazia(), assinaturas: vazia(), correcoes: vazia() };
  for (const { fila, total, ...i } of linhas) {
    const assunto = fila === "pedidos" ? TIPOS_PEDIDO[i.assunto as TipoPedido].rotulo : fila === "assinaturas" ? TITULOS[i.assunto as TipoDeclaracao] : i.assunto;
    r[fila].total = total;
    r[fila].itens.push({ ...i, assunto });
  }
  return r;
}

export type Afastado = { id: string; nome: string; turma: string | null; empresa: string | null; ate: string };

/** Quem tem documento aceito que cobre o dia de hoje. Uma linha por pessoa, com a última data. */
export const afastadosHoje = () => query<Afastado>(`
  select * from (
    select distinct on (a.id) e.id, ${NOME} as nome, t.nome as turma, emp.nome as empresa, e.data_fim as ate
      from envios e join aprendizes a on a.id = e.aprendiz_id
      left join turmas t on t.id = e.turma_id left join empresas emp on emp.id = e.empresa_id
     where e.status = 'aceito' and a.ativo and ${HOJE_SQL} between e.data_inicio and e.data_fim
     order by a.id, e.data_fim desc) x
   order by ate, nome limit 50`);

/** "hoje", "há 1 dia", "há 28 dias". */
export const haQuanto = (dias: number) => (dias <= 0 ? "hoje" : dias === 1 ? "há 1 dia" : `há ${dias} dias`);
