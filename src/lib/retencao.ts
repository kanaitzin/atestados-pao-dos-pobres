import "server-only";
import { query, transacao } from "./db";
import { armazenamento } from "./storage";
import { registrar } from "./auditoria";
import { hojeEmPortoAlegre, subtrairMeses } from "./regras";

/**
 * Retenção (LGPD, art. 15 e 16): depois de RETENCAO_MESES contados do fim do afastamento,
 * o arquivo do atestado (dado de saúde) é apagado. Fica só o registro mínimo do envio:
 * protocolo, aprendiz, turma, tipo, datas, situação e histórico, que a secretaria
 * precisa para justificar a falta. Sem RETENCAO_MESES, nada é apagado.
 */
export function mesesDeRetencao(): number | null {
  const n = Number(process.env.RETENCAO_MESES);
  return Number.isInteger(n) && n >= 1 && n <= 120 ? n : null;
}
export const expurgoAutomatico = () => process.env.RETENCAO_AUTOMATICA === "true" && mesesDeRetencao() !== null;

/** Data de corte: envios com fim do afastamento ANTES dela podem ser expurgados. */
export function dataDeCorte(meses: number, hoje = hojeEmPortoAlegre()) {
  return subtrairMeses(hoje, meses);
}

// Envios que ainda esperam triagem nunca são expurgados: alguém precisa olhar antes.
const ELEGIVEIS = `from envios e where e.expurgado_em is null and e.status <> 'enviado' and e.data_fim < $1::date`;

export async function previaExpurgo(meses: number) {
  const corte = dataDeCorte(meses);
  const [r] = await query<{ envios: number; arquivos: number; bytes: string | null; mais_antigo: string | null }>(
    `select count(*)::int as envios,
            (select count(*)::int from arquivos a where a.envio_id in (select e.id ${ELEGIVEIS})) as arquivos,
            (select sum(a.tamanho)::text from arquivos a where a.envio_id in (select e.id ${ELEGIVEIS})) as bytes,
            min(e.data_fim)::text as mais_antigo
       ${ELEGIVEIS}`, [corte]);
  return { corte, envios: r.envios, arquivos: r.arquivos, megabytes: Math.round(Number(r.bytes ?? 0) / 1024 / 102.4) / 10, maisAntigo: r.mais_antigo };
}

/** Expurga em lotes. Devolve quantos envios e arquivos foram apagados. */
export async function expurgar(meses: number, usuarioId: string | null, lote = 200) {
  const corte = dataDeCorte(meses);
  let totalEnvios = 0;
  let totalArquivos = 0;
  for (let rodada = 0; rodada < 50; rodada++) {
    const envios = await query<{ id: string }>(`select e.id ${ELEGIVEIS} order by e.data_fim limit ${lote}`, [corte]);
    if (!envios.length) break;
    const ids = envios.map((e) => e.id);
    const arquivos = await query<{ id: string; storage_path: string }>("select id, storage_path from arquivos where envio_id = any($1::uuid[])", [ids]);
    // Primeiro o armazenamento: se falhar, o banco continua apontando para os arquivos e a próxima rodada tenta de novo.
    if (arquivos.length) await armazenamento.apagar(arquivos.map((a) => a.storage_path));
    await transacao(async (q) => {
      await q("delete from arquivos where envio_id = any($1::uuid[])", [ids]);
      // O registro do upload guarda o nome original do arquivo, que pode dizer do que se trata.
      await q("delete from uploads where storage_path = any($1::text[])", [arquivos.map((a) => a.storage_path)]);
      await q(
        `update envios set expurgado_em = now(), observacao = null, motivo_status = null, descricao_outros = null
          where id = any($1::uuid[])`, [ids]);
      // Motivos de correção/recusa podem citar o conteúdo do atestado.
      await q("update eventos set motivo = null where envio_id = any($1::uuid[])", [ids]);
    });
    totalEnvios += ids.length;
    totalArquivos += arquivos.length;
    if (ids.length < lote) break;
  }
  // Documentos anexados às respostas: mesmo prazo, e primeiro o armazenamento, como acima
  const anexos = await query<{ anexo_path: string }>(
    `select anexo_path from pedidos where anexo_path is not null and situacao in ('pronto', 'recusado', 'cancelado') and coalesce(respondido_em, criado_em) < $1::date limit 500`, [corte]);
  if (anexos.length) {
    const caminhos = anexos.map((a) => a.anexo_path);
    await armazenamento.apagar(caminhos);
    await transacao(async (q) => {
      await q("update pedidos set anexo_path = null, anexo_nome = null, anexo_mime = null where anexo_path = any($1::text[])", [caminhos]);
      await q("delete from uploads where storage_path = any($1::text[])", [caminhos]);
    });
  }
  // Pedidos concluídos: o texto livre sai no mesmo prazo; ficam o tipo, as datas e a situação.
  await query(
    `update pedidos set detalhe = null, resposta = null
      where situacao in ('pronto', 'recusado', 'cancelado') and coalesce(respondido_em, criado_em) < $1::date and (detalhe is not null or resposta is not null)`, [corte]);
  if (totalEnvios) {
    await registrar({ usuarioId, entidade: "expurgo", acao: "expurgar", depois: { meses, ate: corte, envios: totalEnvios, arquivos: totalArquivos } });
  }
  return { envios: totalEnvios, arquivos: totalArquivos, corte };
}
