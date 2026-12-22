import "server-only";
import { randomInt } from "node:crypto";
import { query } from "./db";
import {
  LETRAS_DO_CODIGO, montarComparecimento, montarDeclaracao, montarFaltas, montarFolha, normalizarCodigo,
  type Ausencia, type Declaracao, type Matricula, type PedidoComparecimento, type TipoDeclaracao,
} from "./declaracao";
import { hojeEmPortoAlegre } from "./regras";

async function lerMatricula(aprendizId: string) {
  const [m] = await query<Matricula & { ativo: boolean }>(
    `select coalesce(a.nome_social, a.nome_completo) as nome, a.cpf, a.ativo, c.nome as curso, t.turno, t.dias, t.hora_inicio, t.hora_fim,
            (select max(m.data_inicio) from matriculas m where m.aprendiz_id = a.id and m.turma_id = t.id) as inicio
       from aprendizes a
       join vinculos_atuais v on v.aprendiz_id = a.id
       left join turmas t on t.id = v.turma_id and t.ativa
       left join cursos c on c.id = t.curso_id
      where a.id = $1`, [aprendizId]);
  return m;
}
const identificar = (m: Matricula) => ({ nome: m.nome, cpf: m.cpf, curso: m.curso?.normalize("NFC") ?? null });

/** O que a declaração de matrícula diria hoje, ou o que falta para ela sair. */
export async function declaracaoDe(aprendizId: string) {
  const m = await lerMatricula(aprendizId);
  return montarDeclaracao(m?.ativo ? m : undefined, hojeEmPortoAlegre());
}

export async function comparecimentoDe(aprendizId: string, pedido: PedidoComparecimento) {
  const m = await lerMatricula(aprendizId);
  return m ? montarComparecimento(identificar(m), pedido, hojeEmPortoAlegre()) : { erro: "Aprendiz não encontrado." };
}

/** Só os documentos aceitos pela secretaria. */
export async function faltasDe(aprendizId: string, de: string, ate: string) {
  const [m, ausencias] = await Promise.all([
    lerMatricula(aprendizId),
    query<Ausencia>("select protocolo, data_inicio, data_fim from envios where aprendiz_id = $1 and status = 'aceito' and data_inicio <= $3 and data_fim >= $2", [aprendizId, de, ate]),
  ]);
  return m ? montarFaltas(identificar(m), ausencias, de, ate) : { erro: "Aprendiz não encontrado." };
}

const novoCodigo = () => normalizarCodigo(Array.from({ length: 10 }, () => LETRAS_DO_CODIGO[randomInt(LETRAS_DO_CODIGO.length)]).join(""))!;

export type Emissao = { codigo: string; emitidaEm: string };

/** Registra a declaração e devolve o código. Baixar de novo no mesmo dia, com os mesmos dados, repete o código. */
export async function emitir(aprendizId: string, { tipo, dados }: Declaracao, equipeId: string | null): Promise<Emissao> {
  const emitidaEm = hojeEmPortoAlegre();
  const [ja] = await query<{ codigo: string }>(
    `select codigo from declaracoes where aprendiz_id = $1 and emitida_em = $2 and tipo = $3 and dados = $4::text::jsonb and anulada_em is null
      order by criado_em limit 1`, [aprendizId, emitidaEm, tipo, JSON.stringify(dados)]);
  if (ja) return { codigo: ja.codigo, emitidaEm };
  const codigo = novoCodigo();
  await query("insert into declaracoes (codigo, aprendiz_id, emitida_em, emitida_por, tipo, dados) values ($1, $2, $3, $4, $5, $6::text::jsonb)",
    [codigo, aprendizId, emitidaEm, equipeId, tipo, JSON.stringify(dados)]);
  return { codigo, emitidaEm };
}

export type Emitida = { id: string; tipo: TipoDeclaracao; codigo: string; emitida_em: string; anulada: boolean; por: string | null; resumo: string };

/** As últimas declarações de uma pessoa, da mais nova para a mais antiga. */
export async function emitidas(aprendizId: string): Promise<Emitida[]> {
  const linhas = await query<Omit<Emitida, "resumo"> & { dados: never }>(
    `select d.id, d.tipo, d.codigo, d.emitida_em, d.anulada_em is not null as anulada, u.nome as por, d.dados
       from declaracoes d left join usuarios_equipe u on u.id = d.emitida_por
      where d.aprendiz_id = $1 order by d.criado_em desc limit 20`, [aprendizId]);
  return linhas.map(({ dados, ...l }) => {
    const { linhas: campos } = montarFolha({ tipo: l.tipo, dados } as Declaracao);
    const quais = l.tipo === "comparecimento" ? ["Dia", "Horário", "Atividade"] : l.tipo === "faltas" ? ["Período", "Total"] : ["Dias", "Horário"];
    return { ...l, resumo: campos.filter(([r]) => quais.includes(r)).map(([, t]) => t).join(" · ") };
  });
}

/** Uma já emitida, para baixar de novo igual. Anulada não baixa. */
export async function emitidaPorId(id: string) {
  const [d] = await query<{ aprendiz_id: string; codigo: string; emitida_em: string; tipo: TipoDeclaracao; dados: never }>(
    "select aprendiz_id, codigo, emitida_em, tipo, dados from declaracoes where id = $1 and anulada_em is null", [id]);
  return d ? { aprendizId: d.aprendiz_id, emissao: { codigo: d.codigo, emitidaEm: d.emitida_em }, declaracao: { tipo: d.tipo, dados: d.dados } as Declaracao } : null;
}

/** Para quem recebeu o papel: só o que já está nele, e sem o CPF. */
export async function conferirCodigo(digitado: string) {
  const codigo = normalizarCodigo(digitado);
  if (!codigo) return null;
  const [d] = await query<{ emitida_em: string; tipo: TipoDeclaracao; dados: { nome: string }; anulada: boolean }>(
    "select emitida_em, tipo, dados, anulada_em is not null as anulada from declaracoes where codigo = $1", [codigo]);
  if (!d) return null;
  // Anulada: nem o nome aparece
  if (d.anulada) return { codigo, anulada: true as const };
  return { codigo, anulada: false as const, emitidaEm: d.emitida_em, nome: d.dados.nome, folha: montarFolha({ tipo: d.tipo, dados: d.dados } as Declaracao) };
}
