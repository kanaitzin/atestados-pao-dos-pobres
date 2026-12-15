"use server";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { exigirEquipe } from "@/lib/sessao";
import { aplicarImportacao, preverImportacao, salvarAprendiz, type PreviaLinha } from "@/lib/cadastros";
import { interpretarAprendizes, lerPlanilha } from "@/lib/planilha";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const uuidOuNulo = (v: string) => (/^[0-9a-f-]{36}$/.test(v) ? v : null);
const voltar = (caminho: string, msg: { ok?: string; erro?: string }) =>
  redirect(`${caminho}?${new URLSearchParams(msg as Record<string, string>).toString()}`);

// ---------- Aprendiz ----------
export async function salvarAprendizAction(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id")) ?? undefined;
  const r = await salvarAprendiz({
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
  });
  if ("erro" in r) return { erro: r.erro };
  revalidatePath("/equipe", "layout");
  voltar("/equipe/cadastros/aprendizes", { ok: id ? "Aprendiz atualizado." : "Aprendiz cadastrado." });
  return {};
}

// ---------- Turma ----------
export async function salvarTurma(_: { erro?: string }, f: FormData): Promise<{ erro?: string }> {
  await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id"));
  const curso = uuidOuNulo(txt(f, "curso_id"));
  const empresa = uuidOuNulo(txt(f, "empresa_id"));
  const turno = txt(f, "turno");
  const ciclo = txt(f, "ciclo");
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  if (!curso || !["manha", "tarde", "noite"].includes(turno) || !/^\d{4}(\/\d)?$/.test(ciclo) || nome.length < 3) {
    return { erro: "Preencha curso, turno, ciclo (ex.: 2026) e nome." };
  }
  try {
    const params = [curso, empresa, turno, ciclo, nome, f.get("ativa") === "on"];
    if (id) await query("update turmas set curso_id = $2, empresa_id = $3, turno = $4, ciclo = $5, nome = $6, ativa = $7 where id = $1", [id, ...params]);
    else await query("insert into turmas (curso_id, empresa_id, turno, ciclo, nome, ativa) values ($1, $2, $3, $4, $5, $6)", params);
  } catch {
    return { erro: `Já existe uma turma com o nome “${nome}”.` };
  }
  revalidatePath("/equipe", "layout");
  voltar("/equipe/cadastros/turmas", { ok: id ? "Turma atualizada." : "Turma criada." });
  return {};
}

// ---------- Listas simples: empresas, cursos, tipos ----------
async function salvarSimples(tabela: "empresas" | "cursos", caminho: string, f: FormData) {
  await exigirEquipe();
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  const ativo = f.get("ativo") === "on" || !id;
  if (nome.length < 2) voltar(caminho, { erro: "Nome muito curto." });
  try {
    if (tabela === "cursos") {
      const sigla = txt(f, "sigla").toUpperCase();
      if (!/^[A-Z0-9]{2,6}$/.test(sigla)) voltar(caminho, { erro: "Sigla com 2 a 6 letras, ex.: ADM." });
      if (id) await query("update cursos set nome = $2, sigla = $3, ativo = $4 where id = $1", [id, nome, sigla, ativo]);
      else await query("insert into cursos (nome, sigla) values ($1, $2)", [nome, sigla]);
    } else {
      if (id) await query("update empresas set nome = $2, ativo = $3 where id = $1", [id, nome, ativo]);
      else await query("insert into empresas (nome) values ($1)", [nome]);
    }
  } catch (e) {
    unstable_rethrow(e);
    voltar(caminho, { erro: `Já existe um cadastro com esse nome ou sigla.` });
  }
  revalidatePath("/equipe", "layout");
  voltar(caminho, { ok: id ? `“${nome}” atualizado.` : `“${nome}” cadastrado.` });
}
export async function salvarEmpresa(f: FormData) { await salvarSimples("empresas", "/equipe/cadastros/empresas", f); }
export async function salvarCurso(f: FormData) { await salvarSimples("cursos", "/equipe/cadastros/cursos", f); }

export async function salvarTipo(f: FormData) {
  await exigirEquipe();
  const caminho = "/equipe/cadastros/tipos";
  const id = uuidOuNulo(txt(f, "id"));
  const nome = txt(f, "nome").replace(/\s+/g, " ");
  const ordem = Number(txt(f, "ordem") || 99);
  if (nome.length < 2) voltar(caminho, { erro: "Nome muito curto." });
  try {
    const params = [nome, f.get("exige_descricao") === "on", Number.isFinite(ordem) ? ordem : 99, f.get("ativo") === "on" || !id];
    if (id) await query("update tipos_documento set nome = $2, exige_descricao = $3, ordem = $4, ativo = $5 where id = $1", [id, ...params]);
    else await query("insert into tipos_documento (nome, exige_descricao, ordem, ativo) values ($1, $2, $3, $4)", params);
  } catch {
    voltar(caminho, { erro: "Já existe um tipo com esse nome." });
  }
  revalidatePath("/", "layout");
  voltar(caminho, { ok: `“${nome}” salvo.` });
}

// ---------- Importação ----------
export type ResultadoImportacao = { erroGeral?: string; previa?: PreviaLinha[]; aplicado?: { novos: number; atualizados: number } };

async function lerArquivo(f: FormData) {
  const arq = f.get("planilha");
  if (!(arq instanceof File) || !arq.size) return { erroGeral: "Escolha uma planilha (.csv ou .xlsx)." };
  if (arq.size > 5 * 1024 * 1024) return { erroGeral: "Planilha grande demais (máximo 5 MB)." };
  try {
    const tabela = await lerPlanilha(new Uint8Array(await arq.arrayBuffer()), arq.name);
    const { linhas, erroGeral } = interpretarAprendizes(tabela);
    if (erroGeral) return { erroGeral };
    if (linhas.length > 3000) return { erroGeral: "Mais de 3000 linhas. Divida a planilha." };
    return { previa: await preverImportacao(linhas) };
  } catch (e) {
    return { erroGeral: (e as Error).message || "Não consegui ler a planilha." };
  }
}

export async function importar(_: ResultadoImportacao, f: FormData): Promise<ResultadoImportacao> {
  await exigirEquipe();
  const r = await lerArquivo(f);
  if (r.erroGeral || !r.previa || f.get("confirmar") !== "1") return r;
  try {
    const aplicado = await aplicarImportacao(r.previa);
    revalidatePath("/equipe", "layout");
    return { aplicado };
  } catch (e) {
    return { erroGeral: `Nada foi importado. ${(e as Error).message}` };
  }
}
