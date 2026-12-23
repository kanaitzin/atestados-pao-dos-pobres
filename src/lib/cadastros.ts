import "server-only";
import { query, transacao, type Q } from "./db";
import { ERRO_NASCIMENTO, HOJE_SQL, cpfValido, dataValida, idadeParaConferir, nascimentoPossivel, soDigitos } from "./regras";
import { normalizar, type LinhaAprendiz } from "./planilha";
import { diferencas, registrar } from "./auditoria";

export type DadosAprendiz = {
  id?: string;
  nome_completo: string; nome_social?: string | null; cpf: string; data_nascimento: string;
  email?: string | null; telefone?: string | null; turma_id: string | null; empresa_id: string | null; ativo: boolean;
};

export function validarAprendiz(d: DadosAprendiz): string | null {
  if (d.nome_completo.trim().split(/\s+/).length < 2) return "Informe o nome completo.";
  if (!cpfValido(d.cpf)) return "CPF inválido.";
  if (!dataValida(d.data_nascimento)) return "Data de nascimento inválida.";
  if (!nascimentoPossivel(d.data_nascimento)) return ERRO_NASCIMENTO;
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return "E-mail inválido.";
  return null;
}

/** Troca o vínculo atual (matrícula ou contrato) de quem ainda não está no novo, preservando o histórico. */
async function trocarVinculo(q: Q, tabela: "matriculas" | "contratos", coluna: "turma_id" | "empresa_id", ids: string[], novoId: string | null) {
  const mudam = (await q<{ id: string }>(
    `select aprendiz_id as id from vinculos_atuais where aprendiz_id = any($1::uuid[]) and ${coluna} is distinct from $2::uuid`, [ids, novoId])).map((v) => v.id);
  if (!mudam.length) return;
  const atuais = `aprendiz_id = any($1::uuid[]) and (data_fim is null or data_fim >= ${HOJE_SQL})`;
  // Começou hoje? Foi engano de cadastro: remove. Senão encerra ontem, guardando o histórico.
  await q(`delete from ${tabela} where ${atuais} and data_inicio >= ${HOJE_SQL}`, [mudam]);
  await q(`update ${tabela} set data_fim = ${HOJE_SQL} - 1 where ${atuais}`, [mudam]);
  if (novoId) await q(`insert into ${tabela} (aprendiz_id, ${coluna}, data_inicio) select unnest($1::uuid[]), $2, ${HOJE_SQL}`, [mudam, novoId]);
}

/** Aprendizes + vínculos atuais, no formato guardado na auditoria. */
async function fotosAprendizes(q: Q, ids: string[]) {
  const linhas = await q<{ id: string; j: Record<string, unknown> }>(
    `select a.id, to_jsonb(a) - 'criado_em'
            || jsonb_build_object(
                 'turma', (select t.nome from turmas t where t.id = v.turma_id),
                 'empresa', (select e.nome from empresas e where e.id = v.empresa_id)) as j
       from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where a.id = any($1::uuid[])`, [ids]);
  return new Map(linhas.map((l) => [l.id, l.j]));
}
const fotoAprendiz = async (q: Q, id: string | undefined) => (id && (await fotosAprendizes(q, [id])).get(id)) || null;

export async function salvarAprendiz(
  d: DadosAprendiz,
  q?: Q,
  quem: { usuarioId: string | null; origem?: "importar" } = { usuarioId: null },
): Promise<{ id: string } | { erro: string }> {
  const erro = validarAprendiz(d);
  if (erro) return { erro };
  const exec = async (qq: Q) => {
    const antes = await fotoAprendiz(qq, d.id);
    const cpf = soDigitos(d.cpf);
    const [outro] = await qq<{ id: string; nome_completo: string }>("select id, nome_completo from aprendizes where cpf = $1", [cpf]);
    if (outro && outro.id !== d.id) return { erro: `Esse CPF já é de ${outro.nome_completo}.` };
    const valores = [d.nome_completo.trim().replace(/\s+/g, " "), d.nome_social?.trim() || null, cpf, d.data_nascimento, d.email?.trim().toLowerCase() || null, d.telefone?.trim() || null, d.ativo];
    let id = d.id;
    if (id) {
      await qq("update aprendizes set nome_completo = $2, nome_social = $3, cpf = $4, data_nascimento = $5, email = $6, telefone = $7, ativo = $8 where id = $1", [id, ...valores]);
    } else {
      [{ id }] = await qq<{ id: string }>("insert into aprendizes (nome_completo, nome_social, cpf, data_nascimento, email, telefone, ativo) values ($1, $2, $3, $4, $5, $6, $7) returning id", valores);
    }
    await trocarVinculo(qq, "matriculas", "turma_id", [id!], d.turma_id);
    await trocarVinculo(qq, "contratos", "empresa_id", [id!], d.empresa_id);
    const depois = await fotoAprendiz(qq, id);
    if (!antes || diferencas(antes, depois).length) {
      await registrar({ usuarioId: quem.usuarioId, entidade: "aprendiz", entidadeId: id, acao: quem.origem === "importar" ? "importar" : antes ? "alterar" : "criar", antes, depois }, qq);
    }
    return { id: id! };
  };
  return q ? exec(q) : transacao(exec);
}

// ---------------- Turma inteira de uma vez ----------------
export type AcaoGrupo = "mover" | "desativar" | "reativar";

/**
 * Muda de turma, desativa ou reativa vários aprendizes de uma turma. Ou muda todos, ou nenhum: se alguém da lista
 * já saiu da turma ou mudou de situação (outra pessoa mexeu), nada é gravado e a tela pede para atualizar.
 */
export async function mudarEmGrupo(usuarioId: string, turmaId: string, ids: string[], acao: AcaoGrupo, destinoId: string | null): Promise<{ n: number; destino?: string } | { erro: string }> {
  const unicos = [...new Set(ids)];
  if (!unicos.length) return { erro: "Marque pelo menos um aprendiz." };
  return transacao(async (q) => {
    const [destino] = acao === "mover" ? await q<{ id: string; nome: string; empresa_id: string | null }>("select id, nome, empresa_id from turmas where id = $1 and ativa and id <> $2", [destinoId, turmaId]) : [];
    if (acao === "mover" && !destino) return { erro: "Escolha a nova turma." };
    await q("select id from aprendizes where id = any($1::uuid[]) order by id for update", [unicos]);
    const [{ n }] = await q<{ n: number }>(
      "select count(*)::int as n from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where a.id = any($1::uuid[]) and v.turma_id = $2 and a.ativo = $3", [unicos, turmaId, acao !== "reativar"]);
    if (n !== unicos.length) return { erro: "A lista mudou: outra pessoa mexeu nesta turma. Atualize a página e marque de novo." };
    const antes = await fotosAprendizes(q, unicos);
    if (destino) {
      await trocarVinculo(q, "matriculas", "turma_id", unicos, destino.id);
      // Turma de uma empresa só: a empresa acompanha, como no cadastro e na planilha. Turma de várias: cada um fica com a sua.
      if (destino.empresa_id) await trocarVinculo(q, "contratos", "empresa_id", unicos, destino.empresa_id);
    } else await q("update aprendizes set ativo = $2 where id = any($1::uuid[])", [unicos, acao === "reativar"]);
    for (const [id, depois] of await fotosAprendizes(q, unicos)) await registrar({ usuarioId, entidade: "aprendiz", entidadeId: id, acao: "alterar", antes: antes.get(id), depois }, q);
    return { n, destino: destino?.nome };
  });
}

// ---------------- Importação ----------------
export type PreviaLinha = LinhaAprendiz & { acao: "novo" | "atualizar" | "igual" | "erro"; turma_id: string | null; empresa_id: string | null; mudancas: string[]; /** "52 anos": fora do comum, para conferir antes de importar */ idade: string | null };

export async function preverImportacao(linhas: LinhaAprendiz[]): Promise<PreviaLinha[]> {
  const [turmas, empresas, existentes] = await Promise.all([
    query<{ id: string; nome: string; empresa_id: string | null }>("select id, nome, empresa_id from turmas where ativa"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo"),
    query<{ id: string; cpf: string; nome_completo: string; nome_social: string | null; data_nascimento: string; email: string | null; telefone: string | null; ativo: boolean; turma_id: string | null; empresa_id: string | null }>(
      `select a.id, a.cpf, a.nome_completo, a.nome_social, a.data_nascimento, a.email, a.telefone, a.ativo, v.turma_id, v.empresa_id
         from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where a.cpf = any($1::text[])`,
      [linhas.map((l) => l.cpf)],
    ),
  ]);
  const turmaPorNome = new Map(turmas.map((t) => [normalizar(t.nome), t]));
  const empresaPorNome = new Map(empresas.map((e) => [normalizar(e.nome), e]));
  const porCpf = new Map(existentes.map((e) => [e.cpf, e]));

  return linhas.map((l) => {
    const erros = [...l.erros];
    const turma = l.turma ? turmaPorNome.get(normalizar(l.turma)) : undefined;
    if (l.turma && !turma) erros.push(`Turma “${l.turma}” não cadastrada`);
    const empresa = l.empresa ? empresaPorNome.get(normalizar(l.empresa)) : undefined;
    if (l.empresa && !empresa) erros.push(`Empresa “${l.empresa}” não cadastrada`);
    const turma_id = turma?.id ?? null;
    const empresa_id = empresa?.id ?? turma?.empresa_id ?? null;
    const base = { ...l, erros, turma_id, empresa_id, idade: null };
    if (erros.length) return { ...base, acao: "erro" as const, mudancas: [] };
    const atual = porCpf.get(l.cpf);
    if (!atual) return { ...base, acao: "novo" as const, mudancas: [], idade: idadeParaConferir(l.nascimento!) };
    const mudancas: string[] = [];
    if (atual.nome_completo !== l.nome) mudancas.push("nome");
    if ((atual.nome_social ?? "") !== l.nome_social && l.nome_social) mudancas.push("nome social");
    if (atual.data_nascimento !== l.nascimento) mudancas.push("nascimento");
    if (l.email && (atual.email ?? "") !== l.email) mudancas.push("e-mail");
    if (l.telefone && (atual.telefone ?? "") !== l.telefone) mudancas.push("telefone");
    if (atual.turma_id !== turma_id) mudancas.push("turma");
    if (empresa_id && atual.empresa_id !== empresa_id) mudancas.push("empresa");
    if (!atual.ativo) mudancas.push("reativar");
    return { ...base, acao: mudancas.length ? ("atualizar" as const) : ("igual" as const), mudancas, idade: mudancas.includes("nascimento") ? idadeParaConferir(l.nascimento!) : null };
  });
}

export async function aplicarImportacao(previa: PreviaLinha[], usuarioId: string, arquivo: string) {
  const validas = previa.filter((p) => p.acao === "novo" || p.acao === "atualizar");
  const resumo = { novos: validas.filter((v) => v.acao === "novo").length, atualizados: validas.filter((v) => v.acao === "atualizar").length };
  await transacao(async (q) => {
    await registrar({ usuarioId, entidade: "importacao", acao: "importar", depois: { arquivo, ...resumo, ignoradas_por_erro: previa.filter((p) => p.acao === "erro").length } }, q);
    for (const p of validas) {
      const [atual] = await q<{ id: string; email: string | null; telefone: string | null; nome_social: string | null; empresa_id: string | null }>(
        `select a.id, a.email, a.telefone, a.nome_social, v.empresa_id
           from aprendizes a join vinculos_atuais v on v.aprendiz_id = a.id where a.cpf = $1`, [p.cpf]);
      const r = await salvarAprendiz({
        id: atual?.id,
        nome_completo: p.nome,
        // Célula vazia na planilha não apaga o que já existe
        nome_social: p.nome_social || atual?.nome_social || null,
        cpf: p.cpf,
        data_nascimento: p.nascimento!,
        email: p.email || atual?.email || null,
        telefone: p.telefone || atual?.telefone || null,
        turma_id: p.turma_id,
        empresa_id: p.empresa_id ?? atual?.empresa_id ?? null,
        ativo: true,
      }, q, { usuarioId, origem: "importar" });
      if ("erro" in r) throw new Error(`Linha ${p.linha}: ${r.erro}`);
    }
  });
  return resumo;
}
