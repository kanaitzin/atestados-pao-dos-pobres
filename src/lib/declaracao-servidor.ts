import "server-only";
import { randomInt } from "node:crypto";
import { query } from "./db";
import {
  LETRAS_DO_CODIGO, montarComparecimento, montarDeclaracao, montarFaltas, montarFolha, normalizarCodigo,
  type Assinatura, type Ausencia, type Declaracao, type Matricula, type PedidoComparecimento, type TipoDeclaracao,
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

export type Emissao = { codigo: string; emitidaEm: string; assinatura: Assinatura | null };
type Colunas = { assinada_em: Date | null; assinante_nome: string | null; assinante_cargo: string | null };
const COLUNAS = "d.assinada_em, d.assinante_nome, d.assinante_cargo";
const lerAssinatura = (d: Colunas): Assinatura | null => (d.assinada_em ? { nome: d.assinante_nome!, cargo: d.assinante_cargo!, em: d.assinada_em } : null);

/** Registra a declaração e devolve o código. Baixar de novo no mesmo dia, com os mesmos dados, repete o código. */
export async function emitir(aprendizId: string, { tipo, dados }: Declaracao, equipeId: string | null): Promise<Emissao> {
  const emitidaEm = hojeEmPortoAlegre();
  const [ja] = await query<{ codigo: string } & Colunas>(
    `select d.codigo, ${COLUNAS} from declaracoes d where d.aprendiz_id = $1 and d.emitida_em = $2 and d.tipo = $3 and d.dados = $4::text::jsonb and d.anulada_em is null
      order by d.assinada_em, d.criado_em limit 1`, [aprendizId, emitidaEm, tipo, JSON.stringify(dados)]);
  if (ja) return { codigo: ja.codigo, emitidaEm, assinatura: lerAssinatura(ja) };
  const codigo = novoCodigo();
  await query("insert into declaracoes (codigo, aprendiz_id, emitida_em, emitida_por, tipo, dados) values ($1, $2, $3, $4, $5, $6::text::jsonb)",
    [codigo, aprendizId, emitidaEm, equipeId, tipo, JSON.stringify(dados)]);
  return { codigo, emitidaEm, assinatura: null };
}

export type Emitida = { id: string; tipo: TipoDeclaracao; codigo: string; emitida_em: string; anulada: boolean; por: string | null; resumo: string; pedida: boolean; assinatura: Assinatura | null };

/** As últimas declarações de uma pessoa, da mais nova para a mais antiga. */
export async function emitidas(aprendizId: string): Promise<Emitida[]> {
  const linhas = await query<Omit<Emitida, "resumo" | "assinatura"> & Colunas & { dados: never }>(
    `select d.id, d.tipo, d.codigo, d.emitida_em, d.anulada_em is not null as anulada, u.nome as por, d.dados, d.assinatura_pedida_em is not null as pedida, ${COLUNAS}
       from declaracoes d left join usuarios_equipe u on u.id = d.emitida_por
      where d.aprendiz_id = $1 order by d.criado_em desc limit 20`, [aprendizId]);
  return linhas.map(({ dados, ...l }) => ({ ...l, assinatura: lerAssinatura(l), resumo: resumir({ tipo: l.tipo, dados } as Declaracao) }));
}

function resumir(d: Declaracao) {
  const quais = d.tipo === "comparecimento" ? ["Dia", "Horário", "Atividade"] : d.tipo === "faltas" ? ["Período", "Total"] : ["Curso", "Turno", "Dias", "Horário"];
  return montarFolha(d).linhas.filter(([r]) => quais.includes(r)).map(([, t]) => t).join(" · ");
}

/** Põe na fila da coordenação. "dono" limita às do próprio aprendiz; a equipe passa null. */
export async function pedirAssinatura(id: string, dono: string | null) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return;
  await query(
    `update declaracoes set assinatura_pedida_em = now()
      where id = $1 and ($2::uuid is null or aprendiz_id = $2::uuid) and assinatura_pedida_em is null and anulada_em is null`, [id, dono]);
}

/** Fila da coordenação, da mais antiga para a mais nova. */
export async function esperandoAssinatura() {
  const linhas = await query<{ id: string; aprendiz_id: string; tipo: TipoDeclaracao; codigo: string; emitida_em: string; dados: { nome: string } }>(
    `select id, aprendiz_id, tipo, codigo, emitida_em, dados from declaracoes
      where assinatura_pedida_em is not null and assinada_em is null and anulada_em is null order by assinatura_pedida_em limit 100`);
  return linhas.map(({ dados, ...l }) => ({ ...l, nome: dados.nome, resumo: resumir({ tipo: l.tipo, dados } as unknown as Declaracao) }));
}

/** Uma já emitida, para baixar de novo igual. Anulada não baixa. */
export async function emitidaPorId(id: string) {
  const [d] = await query<{ aprendiz_id: string; codigo: string; emitida_em: string; tipo: TipoDeclaracao; dados: never } & Colunas>(
    `select d.aprendiz_id, d.codigo, d.emitida_em, d.tipo, d.dados, ${COLUNAS} from declaracoes d where d.id = $1 and d.anulada_em is null`, [id]);
  return d ? { aprendizId: d.aprendiz_id, emissao: { codigo: d.codigo, emitidaEm: d.emitida_em, assinatura: lerAssinatura(d) }, declaracao: { tipo: d.tipo, dados: d.dados } as Declaracao } : null;
}

/** Para quem recebeu o papel: só o que já está nele, e sem o CPF. */
export async function conferirCodigo(digitado: string) {
  const codigo = normalizarCodigo(digitado);
  if (!codigo) return null;
  const [d] = await query<{ emitida_em: string; tipo: TipoDeclaracao; dados: { nome: string }; anulada: boolean } & Colunas>(
    `select d.emitida_em, d.tipo, d.dados, d.anulada_em is not null as anulada, ${COLUNAS} from declaracoes d where d.codigo = $1`, [codigo]);
  if (!d) return null;
  // Anulada: nem o nome aparece
  if (d.anulada) return { codigo, anulada: true as const };
  return { codigo, anulada: false as const, emitidaEm: d.emitida_em, nome: d.dados.nome, assinatura: lerAssinatura(d), folha: montarFolha({ tipo: d.tipo, dados: d.dados } as Declaracao) };
}
