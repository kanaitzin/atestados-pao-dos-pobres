"use server";
import bcrypt from "bcryptjs";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { transacao } from "@/lib/db";
import { exigirAdmin, exigirEquipe } from "@/lib/sessao";
import { aplicarImportacao, mudarEmGrupo, preverImportacao, salvarAprendiz, validarAprendiz, type DadosAprendiz, type PreviaLinha } from "@/lib/cadastros";
import { interpretarAprendizes, lerPlanilha } from "@/lib/planilha";
import { diferencas, foto, registrar, type Registro } from "@/lib/auditoria";
import { TITULOS, foraDoPdf, normalizarDias, validarHorario, type TipoDeclaracao } from "@/lib/declaracao";
import { pedirAssinatura } from "@/lib/declaracao-servidor";
import { idadeParaConferir, plural } from "@/lib/regras";
import { googleConfigurado } from "@/lib/google";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const uuidOuNulo = (v: string) => (/^[0-9a-f-]{36}$/.test(v) ? v : null);
const voltar = (caminho: string, msg: { ok?: string; erro?: string }) =>
  redirect(`${caminho}?${new URLSearchParams(msg as Record<string, string>).toString()}`);

/** Só o erro 23505 (valor único repetido) quer dizer "já existe". Qualquer outra falha recebe uma mensagem honesta. */
const motivoDaFalha = (e: unknown, repetido: string) => {
  if ((e as { code?: string })?.code === "23505") return repetido;
  console.error("[cadastros] falha ao salvar:", (e as Error)?.message);
  return "Não foi possível salvar agora. Espere alguns segundos e tente de novo.";
};

type Tabela = Parameters<typeof foto>[1];

/** Grava (insert ou update) e registra na auditoria o antes e o depois, na mesma transação. */
async function gravar(usuarioId: string, tabela: Tabela, entidade: Registro["entidade"], id: string | null, sqlUpdate: string, sqlInsert: string, params: unknown[]) {
  return transacao(async (q) => {
    const antes = await foto(q, tabela, id);
    let alvo = id;
    if (id) await q(sqlUpdate, [id, ...params]);
    else [{ id: alvo }] = await q<{ id: string }>(`${sqlInsert} returning id`, params);
    const depois = await foto(q, tabela, alvo);
    if (!antes || diferencas(antes, depois).length) {
      await registrar({ usuarioId, entidade, entidadeId: alvo, acao: antes ? "alterar" : "criar", antes, depois }, q);
    }
    return alvo!;
  });
}

// ---------- Aprendiz ----------
export type EstadoAprendiz = { erro?: string; conferir?: { data: string; idade: string } };

export async function salvarAprendizAction(_: EstadoAprendiz, f: FormData): Promise<EstadoAprendiz> {
  const u = await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id")) ?? undefined;
  const dados: DadosAprendiz = {
    id,
    nome_completo: txt(f, "nome_completo"),
    nome_social: txt(f, "nome_social"),
    cpf: txt(f, "cpf"),
    data_nascimento: txt(f, "data_nascimento"),
    email: txt(f, "email"),
    telefone: txt(f, "telefone"),
    turma_id: uuidOuNulo(txt(f, "turma_id")),
    empresa_id: uuidOuNulo(txt(f, "empresa_id")),
    ativo: f.get("ativo") === "on",
  };
  const erro = validarAprendiz(dados);
  if (erro) return { erro };
  // Idade fora do comum: pergunta uma vez por data. "data_conferida" traz a data já cadastrada e a que a pessoa confirmou.
  const idade = idadeParaConferir(dados.data_nascimento);
  if (idade && !f.getAll("data_conferida").includes(dados.data_nascimento)) return { conferir: { data: dados.data_nascimento, idade } };
  const r = await salvarAprendiz(dados, undefined, { usuarioId: u.id });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/equipe", "layout");
  if (id) voltar("/equipe/cadastros/aprendizes", { ok: "Aprendiz atualizado." });
  const avisos = [
    dados.ativo ? "Já pode entrar no site com o CPF e a data de nascimento." : "Está inativo: ainda não consegue entrar.",
    dados.turma_id ? "" : "Falta escolher a turma: sem ela, a declaração de matrícula não sai.",
    dados.email ? "" : "Sem e-mail, não recebe os avisos.",
  ];
  // Quem acabou de entrar abre na ficha, com a mensagem de boas-vindas pronta para mandar
  voltar(`/equipe/cadastros/aprendizes/${r.id}`, { ok: ["Aprendiz cadastrado.", ...avisos].filter(Boolean).join(" ") });
  return {};
}

// ---------- Turma ----------
export async function salvarTurma(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id"));
  const curso = uuidOuNulo(txt(f, "curso_id"));
  const empresa = uuidOuNulo(txt(f, "empresa_id"));
  const turno = txt(f, "turno");
  const ciclo = txt(f, "ciclo");
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  if (!curso || !["manha", "tarde"].includes(turno) || !/^\d{4}(\/\d)?$/.test(ciclo) || nome.length < 3) {
    return { erro: "Preencha curso, turno, ciclo (ex.: 2026) e nome." };
  }
  const dias = normalizarDias(f.getAll("dias").map(String));
  const horaInicio = txt(f, "hora_inicio"), horaFim = txt(f, "hora_fim");
  const erroHorario = validarHorario(dias, horaInicio, horaFim);
  if (erroHorario) return { erro: erroHorario };
  try {
    await gravar(u.id, "turmas", "turma", id,
      "update turmas set curso_id = $2, empresa_id = $3, turno = $4, ciclo = $5, nome = $6, ativa = $7, dias = $8, hora_inicio = $9, hora_fim = $10 where id = $1",
      "insert into turmas (curso_id, empresa_id, turno, ciclo, nome, ativa, dias, hora_inicio, hora_fim) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      [curso, empresa, turno, ciclo, nome, f.get("ativa") === "on", dias, horaInicio || null, horaFim || null]);
  } catch (e) {
    return { erro: motivoDaFalha(e, `Já existe uma turma com o nome “${nome}”.`) };
  }
  revalidatePath("/equipe", "layout");
  voltar("/equipe/cadastros/turmas", { ok: id ? "Turma atualizada." : "Turma criada." });
  return {};
}

/** Vários aprendizes de uma turma de uma vez: a virada do ano, ou o fim do programa. */
export async function mudarTurmaEmGrupo(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const u = await exigirEquipe();
  const turma = uuidOuNulo(txt(f, "turma"));
  const acao = txt(f, "acao");
  const ids = f.getAll("aprendiz").map((v) => uuidOuNulo(String(v))).filter((v) => v !== null);
  if (!turma || (acao !== "mover" && acao !== "desativar" && acao !== "reativar")) return { erro: "Ação inválida." };
  const r = await mudarEmGrupo(u.id, turma, ids, acao, uuidOuNulo(txt(f, "destino")));
  if ("erro" in r) return r;
  revalidatePath("/equipe", "layout");
  const quantos = plural(r.n, "aprendiz", "aprendizes");
  const s = r.n === 1 ? "" : "s";
  voltar(`/equipe/cadastros/turmas/${turma}`, { ok: acao === "mover" ? `${quantos} agora na turma ${r.destino}.` : `${quantos} ${acao === "desativar" ? "desativado" : "reativado"}${s}.` });
  return {};
}

// ---------- Declarações ----------
/** Para a que saiu com dado errado: o código passa a dizer "anulada" e o aprendiz não baixa mais. */
export async function anularDeclaracao(f: FormData) {
  const u = await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id"));
  if (!id) return;
  await transacao(async (q) => {
    const [d] = await q<{ codigo: string; tipo: TipoDeclaracao; nome: string }>(
      "update declaracoes set anulada_em = now(), anulada_por = $2 where id = $1 and anulada_em is null returning codigo, tipo, dados->>'nome' as nome", [id, u.id]);
    if (d) await registrar({ usuarioId: u.id, entidade: "declaracao", entidadeId: id, acao: "anular", depois: { lista: TITULOS[d.tipo], nome: d.nome, codigo: d.codigo } }, q);
  });
  revalidatePath("/equipe/cadastros/aprendizes", "layout");
}

export async function pedirAssinaturaEquipe(f: FormData) {
  await exigirEquipe();
  await pedirAssinatura(txt(f, "id"), null);
  revalidatePath("/equipe", "layout");
}

// ---------- Listas simples: empresas, cursos, tipos ----------
export async function salvarEmpresa(f: FormData) {
  const u = await exigirEquipe();
  const caminho = "/equipe/cadastros/empresas";
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  if (nome.length < 2) voltar(caminho, { erro: "Nome muito curto." });
  try {
    await gravar(u.id, "empresas", "empresa", id, "update empresas set nome = $2, ativo = $3 where id = $1",
      "insert into empresas (nome, ativo) values ($1, $2)", [nome, f.get("ativo") === "on" || !id]);
  } catch (e) {
    unstable_rethrow(e);
    voltar(caminho, { erro: motivoDaFalha(e, "Já existe uma empresa com esse nome.") });
  }
  revalidatePath("/equipe", "layout");
  voltar(caminho, { ok: id ? `“${nome}” atualizado.` : `“${nome}” cadastrado.` });
}

export async function salvarCurso(f: FormData) {
  const u = await exigirEquipe();
  const caminho = "/equipe/cadastros/cursos";
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  const sigla = txt(f, "sigla").toUpperCase();
  if (nome.length < 2) voltar(caminho, { erro: "Nome muito curto." });
  if (!/^[A-Z0-9]{2,6}$/.test(sigla)) voltar(caminho, { erro: "Sigla com 2 a 6 letras, ex.: ADM." });
  try {
    await gravar(u.id, "cursos", "curso", id, "update cursos set nome = $2, sigla = $3, ativo = $4 where id = $1",
      "insert into cursos (nome, sigla, ativo) values ($1, $2, $3)", [nome, sigla, f.get("ativo") === "on" || !id]);
  } catch (e) {
    unstable_rethrow(e);
    voltar(caminho, { erro: motivoDaFalha(e, "Já existe um curso com esse nome ou sigla.") });
  }
  revalidatePath("/equipe", "layout");
  voltar(caminho, { ok: id ? `“${nome}” atualizado.` : `“${nome}” cadastrado.` });
}

export async function salvarTipo(f: FormData) {
  const u = await exigirEquipe();
  const caminho = "/equipe/cadastros/tipos";
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  const ordem = Number(txt(f, "ordem") || 99);
  if (nome.length < 2) voltar(caminho, { erro: "Nome muito curto." });
  try {
    await gravar(u.id, "tipos_documento", "tipo", id,
      "update tipos_documento set nome = $2, exige_descricao = $3, ordem = $4, ativo = $5 where id = $1",
      "insert into tipos_documento (nome, exige_descricao, ordem, ativo) values ($1, $2, $3, $4)",
      [nome, f.get("exige_descricao") === "on", Number.isFinite(ordem) ? ordem : 99, f.get("ativo") === "on" || !id]);
  } catch (e) {
    unstable_rethrow(e);
    voltar(caminho, { erro: motivoDaFalha(e, "Já existe um tipo com esse nome.") });
  }
  revalidatePath("/", "layout");
  voltar(caminho, { ok: `“${nome}” salvo.` });
}

// ---------- Equipe (só admin) ----------
export async function salvarMembro(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  const eu = await exigirAdmin();
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  const email = txt(f, "email").toLowerCase();
  const papel = txt(f, "papel");
  const ativo = f.get("ativo") === "on" || !id;
  const senha = String(f.get("senha") ?? "");
  const semSenha = f.get("sem_senha") === "on";
  const assina = txt(f, "assina_como").replace(/\s+/g, " ") || null;
  if (nome.length < 3) return { erro: "Informe o nome." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: "E-mail inválido." };
  if (!["secretaria", "admin"].includes(papel)) return { erro: "Papel inválido." };
  if (id === eu.id && (papel !== "admin" || !ativo)) return { erro: "Você não pode tirar seu próprio acesso de administradora. Peça a outra admin." };
  if (assina && (assina.length < 3 || assina.length > 60 || foraDoPdf(assina))) return { erro: "Confira o cargo de quem assina: de 3 a 60 letras, sem símbolos." };
  if (senha && senha.length < 10) return { erro: "A senha precisa ter pelo menos 10 caracteres." };
  if (!id && !senha && !googleConfigurado()) return { erro: "Defina uma senha: o login com Google ainda não está configurado." };
  if (semSenha && !googleConfigurado()) return { erro: "Sem senha, a pessoa só entraria pelo Google, que ainda não está configurado." };

  // Senha: nova senha troca; "sem senha" remove; vazio mantém a atual.
  const hash = senha ? await bcrypt.hash(senha, 10) : null;
  try {
    await gravar(eu.id, "usuarios_equipe", "equipe", id,
      `update usuarios_equipe set nome = $2, email = $3, papel = $4, ativo = $6, assina_como = $8,
              senha_hash = case when $7::boolean then null else coalesce($5::text, senha_hash) end
        where id = $1`,
      "insert into usuarios_equipe (nome, email, papel, senha_hash, ativo, assina_como) values ($1, $2, $3, case when $6::boolean then null else $4::text end, $5, $7)",
      [nome, email, papel, hash, ativo, semSenha && !senha, assina]);
  } catch (e) {
    return { erro: motivoDaFalha(e, `Já existe alguém da equipe com o e-mail ${email}.`) };
  }
  revalidatePath("/equipe", "layout");
  voltar("/equipe/cadastros/equipe", { ok: id ? `O cadastro de ${nome} foi atualizado.` : `${nome} agora faz parte da equipe.` });
  return {};
}

// ---------- Importação ----------
export type ResultadoImportacao = { erroGeral?: string; previa?: PreviaLinha[]; aplicado?: { novos: number; atualizados: number } };

async function lerArquivo(f: FormData) {
  const arq = f.get("planilha");
  if (!(arq instanceof File) || !arq.size) return { erroGeral: "Escolha uma planilha (.csv ou .xlsx)." };
  if (arq.size > 4 * 1024 * 1024) return { erroGeral: "Planilha grande demais (máximo 4 MB)." };
  try {
    const tabela = await lerPlanilha(new Uint8Array(await arq.arrayBuffer()), arq.name);
    const { linhas, erroGeral } = interpretarAprendizes(tabela);
    if (erroGeral) return { erroGeral };
    if (linhas.length > 3000) return { erroGeral: "Mais de 3000 linhas. Divida a planilha." };
    return { previa: await preverImportacao(linhas), nome: arq.name };
  } catch (e) {
    return { erroGeral: (e as Error).message || "Não consegui ler a planilha." };
  }
}

export async function importar(_: ResultadoImportacao, f: FormData): Promise<ResultadoImportacao> {
  const u = await exigirEquipe();
  const r = await lerArquivo(f);
  if (r.erroGeral || !r.previa || f.get("confirmar") !== "1") return { erroGeral: r.erroGeral, previa: r.previa };
  try {
    const aplicado = await aplicarImportacao(r.previa, u.id, r.nome!);
    revalidatePath("/equipe", "layout");
    return { aplicado };
  } catch (e) {
    return { erroGeral: `Nada foi importado. ${(e as Error).message}` };
  }
}
