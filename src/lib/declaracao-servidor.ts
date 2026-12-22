import "server-only";
import { randomInt } from "node:crypto";
import { query } from "./db";
import { LETRAS_DO_CODIGO, montarDeclaracao, normalizarCodigo, type DadosDeclaracao, type Matricula } from "./declaracao";
import { hojeEmPortoAlegre } from "./regras";

/** O que a declaração diria hoje, ou o que falta para ela sair. */
export async function declaracaoDe(aprendizId: string) {
  const [m] = await query<Matricula>(
    `select coalesce(a.nome_social, a.nome_completo) as nome, a.cpf, c.nome as curso, t.turno, t.dias, t.hora_inicio, t.hora_fim,
            (select max(m.data_inicio) from matriculas m where m.aprendiz_id = a.id and m.turma_id = t.id) as inicio
       from aprendizes a
       join vinculos_atuais v on v.aprendiz_id = a.id
       left join turmas t on t.id = v.turma_id and t.ativa
       left join cursos c on c.id = t.curso_id
      where a.id = $1 and a.ativo`, [aprendizId]);
  return montarDeclaracao(m, hojeEmPortoAlegre());
}

const novoCodigo = () => normalizarCodigo(Array.from({ length: 10 }, () => LETRAS_DO_CODIGO[randomInt(LETRAS_DO_CODIGO.length)]).join(""))!;

/** Registra a declaração e devolve o código. Baixar de novo no mesmo dia, sem mudança no cadastro, repete o código. */
export async function emitir(aprendizId: string, dados: DadosDeclaracao, equipeId: string | null): Promise<{ codigo: string; emitidaEm: string }> {
  const emitidaEm = hojeEmPortoAlegre();
  const [ja] = await query<{ codigo: string }>(
    "select codigo from declaracoes where aprendiz_id = $1 and emitida_em = $2 and dados = $3::text::jsonb order by criado_em limit 1", [aprendizId, emitidaEm, JSON.stringify(dados)]);
  if (ja) return { codigo: ja.codigo, emitidaEm };
  const codigo = novoCodigo();
  await query("insert into declaracoes (codigo, aprendiz_id, emitida_em, emitida_por, dados) values ($1, $2, $3, $4, $5::text::jsonb)",
    [codigo, aprendizId, emitidaEm, equipeId, JSON.stringify(dados)]);
  return { codigo, emitidaEm };
}

/** Para quem recebeu o papel: só o que já está nele, e sem o CPF. */
export async function conferirCodigo(digitado: string) {
  const codigo = normalizarCodigo(digitado);
  if (!codigo) return null;
  const [d] = await query<{ emitida_em: string; dados: DadosDeclaracao }>("select emitida_em, dados from declaracoes where codigo = $1", [codigo]);
  if (!d) return null;
  const { cpf: _, ...dados } = d.dados;
  return { codigo, emitidaEm: d.emitida_em, dados };
}
