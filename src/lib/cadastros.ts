import "server-only";
import { query, transacao, type Q } from "./db";
import { cpfValido, soDigitos } from "./regras";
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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data_nascimento)) return "Data de nascimento inválida.";
  if (d.data_nascimento < "1990-01-01" || d.data_nascimento > new Date().toISOString().slice(0, 10)) return "Confira o ano de nascimento.";
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return "E-mail inválido.";
  return null;
}

/** Troca o vínculo atual (matrícula ou contrato) só se mudou, preservando o histórico. */
async function trocarVinculo(q: Q, tabela: "matriculas" | "contratos", coluna: "turma_id" | "empresa_id", aprendizId: string, novoId: string | null) {
  const [atual] = await q<{ id: string; alvo: string; data_inicio: string }>(
    `select id, ${coluna} as alvo, data_inicio from ${tabela}
      where aprendiz_id = $1 and (data_fim is null or data_fim >= current_date) order by data_inicio desc limit 1`,
    [aprendizId],
  );
  if ((atual?.alvo ?? null) === novoId) return false;
  if (atual) {
    // Começou hoje? Foi engano de cadastro: remove. Senão encerra ontem, guardando o histórico.
    await q(`delete from ${tabela} where id = $1 and data_inicio >= current_date`, [atual.id]);
    await q(`update ${tabela} set data_fim = current_date - 1 where id = $1`, [atual.id]);
  }
  if (novoId) await q(`insert into ${tabela} (aprendiz_id, ${coluna}, data_inicio) values ($1, $2, current_date)`, [aprendizId, novoId]);
  return true;
}

/** Aprendiz + vínculos atuais, no formato guardado na auditoria. */
async function fotoAprendiz(q: Q, id: string | undefined) {
  if (!id) return null;
  const [r] = await q<{ j: Record<string, unknown> }>(
    `select to_jsonb(a) - 'criado_em'
            || jsonb_build_object(
                 'turma', (select t.nome from matriculas m join turmas t on t.id = m.turma_id where m.aprendiz_id = a.id and (m.data_fim is null or m.data_fim >= current_date) order by m.data_inicio desc limit 1),
                 'empresa', (select e.nome from contratos c join empresas e on e.id = c.empresa_id where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= current_date) order by c.data_inicio desc limit 1)) as j
       from aprendizes a where a.id = $1`, [id]);
  return r?.j ?? null;
}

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
    await trocarVinculo(qq, "matriculas", "turma_id", id!, d.turma_id);
    await trocarVinculo(qq, "contratos", "empresa_id", id!, d.empresa_id);
    const depois = await fotoAprendiz(qq, id);
    if (!antes || diferencas(antes, depois).length) {
      await registrar({ usuarioId: quem.usuarioId, entidade: "aprendiz", entidadeId: id, acao: quem.origem === "importar" ? "importar" : antes ? "alterar" : "criar", antes, depois }, qq);
    }
    return { id: id! };
  };
  return q ? exec(q) : transacao(exec);
}

// ---------------- Importação ----------------
export type PreviaLinha = LinhaAprendiz & { acao: "novo" | "atualizar" | "igual" | "erro"; turma_id: string | null; empresa_id: string | null; mudancas: string[] };

export async function preverImportacao(linhas: LinhaAprendiz[]): Promise<PreviaLinha[]> {
  const [turmas, empresas, existentes] = await Promise.all([
    query<{ id: string; nome: string; empresa_id: string | null }>("select id, nome, empresa_id from turmas where ativa"),
    query<{ id: string; nome: string }>("select id, nome from empresas where ativo"),
    query<{ id: string; cpf: string; nome_completo: string; nome_social: string | null; data_nascimento: string; email: string | null; telefone: string | null; ativo: boolean; turma_id: string | null; empresa_id: string | null }>(
      `select a.id, a.cpf, a.nome_completo, a.nome_social, a.data_nascimento, a.email, a.telefone, a.ativo,
              (select turma_id from matriculas m where m.aprendiz_id = a.id and (m.data_fim is null or m.data_fim >= current_date) order by data_inicio desc limit 1) as turma_id,
              (select empresa_id from contratos c where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= current_date) order by data_inicio desc limit 1) as empresa_id
         from aprendizes a where a.cpf = any($1::text[])`,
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
    const base = { ...l, erros, turma_id, empresa_id };
    if (erros.length) return { ...base, acao: "erro" as const, mudancas: [] };
    const atual = porCpf.get(l.cpf);
    if (!atual) return { ...base, acao: "novo" as const, mudancas: [] };
    const mudancas: string[] = [];
    if (atual.nome_completo !== l.nome) mudancas.push("nome");
    if ((atual.nome_social ?? "") !== l.nome_social && l.nome_social) mudancas.push("nome social");
    if (atual.data_nascimento !== l.nascimento) mudancas.push("nascimento");
    if (l.email && (atual.email ?? "") !== l.email) mudancas.push("e-mail");
    if (l.telefone && (atual.telefone ?? "") !== l.telefone) mudancas.push("telefone");
    if (atual.turma_id !== turma_id) mudancas.push("turma");
    if (empresa_id && atual.empresa_id !== empresa_id) mudancas.push("empresa");
    if (!atual.ativo) mudancas.push("reativar");
    return { ...base, acao: mudancas.length ? ("atualizar" as const) : ("igual" as const), mudancas };
  });
}

export async function aplicarImportacao(previa: PreviaLinha[], usuarioId: string, arquivo: string) {
  const validas = previa.filter((p) => p.acao === "novo" || p.acao === "atualizar");
  const resumo = { novos: validas.filter((v) => v.acao === "novo").length, atualizados: validas.filter((v) => v.acao === "atualizar").length };
  await transacao(async (q) => {
    await registrar({ usuarioId, entidade: "importacao", acao: "importar", depois: { arquivo, ...resumo, ignoradas_por_erro: previa.filter((p) => p.acao === "erro").length } }, q);
    for (const p of validas) {
      const [atual] = await q<{ id: string; email: string | null; telefone: string | null; nome_social: string | null; empresa_id: string | null }>(
        `select a.id, a.email, a.telefone, a.nome_social,
                (select empresa_id from contratos c where c.aprendiz_id = a.id and (c.data_fim is null or c.data_fim >= current_date) order by data_inicio desc limit 1) as empresa_id
           from aprendizes a where cpf = $1`, [p.cpf]);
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
