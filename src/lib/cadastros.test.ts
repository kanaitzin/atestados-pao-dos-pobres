import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { pg } = vi.hoisted(() => ({ pg: { atual: null as unknown as PGlite } }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  query: async (sql: string, p?: unknown[]) => (await pg.atual.query(sql, p)).rows,
  transacao: (fn: (q: unknown) => unknown) => pg.atual.transaction((t) => fn(async (sql: string, p?: unknown[]) => (await t.query(sql, p)).rows) as Promise<unknown>),
}));
import { mudarEmGrupo, salvarAprendiz } from "./cadastros";

const q = async <T = Record<string, unknown>>(sql: string, p?: unknown[]) => (await pg.atual.query<T>(sql, p)).rows;
const HOJE = "(now() at time zone 'America/Sao_Paulo')::date";
let usuario = "", alfa = "", beta = "", velha = "", variasA = "", umaB = "", encerrada = "";

const novo = async (sql: string, p: unknown[]) => (await q<{ id: string }>(sql, p))[0].id;
async function pessoa(cpf: string, turma = variasA, empresa: string | null = alfa, inicio = `${HOJE} - 100`) {
  const id = await novo("insert into aprendizes (nome_completo, cpf, data_nascimento) values ('Aluno ' || $1, $1, '2008-01-01') returning id", [cpf]);
  await q(`insert into matriculas (aprendiz_id, turma_id, data_inicio) values ($1, $2, ${inicio})`, [id, turma]);
  if (empresa) await q(`insert into contratos (aprendiz_id, empresa_id, data_inicio) values ($1, $2, ${inicio})`, [id, empresa]);
  return id;
}
const atual = async (id: string) => (await q("select v.turma_id, v.empresa_id, a.ativo from vinculos_atuais v join aprendizes a on a.id = v.aprendiz_id where a.id = $1", [id]))[0];
const matriculas = (id: string) => q(`select turma_id, data_fim is null as aberta from matriculas where aprendiz_id = $1 order by data_inicio`, [id]);
const auditados = async () => (await q<{ n: number }>("select count(*)::int as n from auditoria"))[0].n;

describe("mudar vários aprendizes de uma turma", () => {
  beforeAll(async () => {
    pg.atual = new PGlite();
    const pasta = path.join(process.cwd(), "supabase/migrations");
    for (const f of fs.readdirSync(pasta).sort()) await pg.atual.exec(fs.readFileSync(path.join(pasta, f), "utf8"));
    usuario = await novo("insert into usuarios_equipe (nome, email, papel) values ('Teste', 't@exemplo.org', 'secretaria') returning id", []);
    [alfa, beta, velha] = await Promise.all(["Alfa", "Beta", "Velha"].map((n) => novo("insert into empresas (nome) values ($1) returning id", [n])));
    const curso = await novo("insert into cursos (nome, sigla) values ('Curso', 'CUR') returning id", []);
    const turma = (nome: string, empresa: string | null, ativa = true) => novo("insert into turmas (curso_id, empresa_id, turno, ciclo, nome, ativa) values ($1, $2, 'manha', '2026', $3, $4) returning id", [curso, empresa, nome, ativa]);
    variasA = await turma("Várias", null); umaB = await turma("Só Beta", beta); encerrada = await turma("Encerrada", null, false);
  }, 30_000);
  beforeEach(async () => { await q("truncate aprendizes, auditoria cascade"); });

  it("muda a turma, guarda a anterior e registra cada um; a empresa acompanha a turma de uma empresa só", async () => {
    const ids = [await pessoa("1"), await pessoa("2", variasA, null)], fica = await pessoa("3");
    expect(await mudarEmGrupo(usuario, variasA, [...ids, ids[0]], "mover", umaB)).toEqual({ n: 2, destino: "Só Beta" });
    for (const id of ids) {
      expect(await atual(id)).toEqual({ turma_id: umaB, empresa_id: beta, ativo: true });
      expect(await matriculas(id)).toEqual([{ turma_id: variasA, aberta: false }, { turma_id: umaB, aberta: true }]);
    }
    expect(await atual(fica)).toEqual({ turma_id: variasA, empresa_id: alfa, ativo: true });
    expect((await q("select antes->>'turma' as de, depois->>'turma' as para from auditoria"))).toEqual(Array(2).fill({ de: "Várias", para: "Só Beta" }));
  });
  it("turma de várias empresas: cada um fica com a sua", async () => {
    const id = await pessoa("4", umaB, velha);
    await mudarEmGrupo(usuario, umaB, [id], "mover", variasA);
    expect(await atual(id)).toEqual({ turma_id: variasA, empresa_id: velha, ativo: true });
  });
  it("mudou hoje por engano: voltar não deixa passagem de um dia no histórico", async () => {
    const id = await pessoa("5");
    await mudarEmGrupo(usuario, variasA, [id], "mover", umaB);
    await mudarEmGrupo(usuario, umaB, [id], "mover", variasA);
    expect((await matriculas(id)).map((m) => m.turma_id)).toEqual([variasA, variasA]);
  });
  it("desativa e reativa, sem mexer na turma", async () => {
    const id = await pessoa("6");
    expect(await mudarEmGrupo(usuario, variasA, [id], "desativar", null)).toMatchObject({ n: 1 });
    expect(await atual(id)).toEqual({ turma_id: variasA, empresa_id: alfa, ativo: false });
    expect(await mudarEmGrupo(usuario, variasA, [id], "desativar", null)).toHaveProperty("erro");
    await mudarEmGrupo(usuario, variasA, [id], "reativar", null);
    expect(await atual(id)).toMatchObject({ ativo: true });
  });
  it("alguém já saiu da turma: ninguém muda", async () => {
    const [a, b] = [await pessoa("7"), await pessoa("8", umaB)];
    expect(await mudarEmGrupo(usuario, variasA, [a, b], "desativar", null)).toHaveProperty("erro");
    expect([(await atual(a)).ativo, (await atual(b)).ativo, await auditados()]).toEqual([true, true, 0]);
  });
  it("sem ninguém marcado, sem destino, para a mesma turma ou para turma encerrada: recusa", async () => {
    const id = await pessoa("9");
    expect(await mudarEmGrupo(usuario, variasA, [], "desativar", null)).toHaveProperty("erro");
    for (const destino of [null, variasA, encerrada]) expect(await mudarEmGrupo(usuario, variasA, [id], "mover", destino)).toHaveProperty("erro");
    expect(await auditados()).toBe(0);
  });
  it("o cadastro de uma pessoa só continua trocando e tirando a turma", async () => {
    const id = await pessoa("52998224725");
    const d = { id, nome_completo: "Aluno Teste", cpf: "52998224725", data_nascimento: "2008-01-01", ativo: true };
    await salvarAprendiz({ ...d, turma_id: umaB, empresa_id: beta }, undefined, { usuarioId: usuario });
    expect(await atual(id)).toMatchObject({ turma_id: umaB, empresa_id: beta });
    await salvarAprendiz({ ...d, turma_id: null, empresa_id: null }, undefined, { usuarioId: usuario });
    expect(await atual(id)).toMatchObject({ turma_id: null, empresa_id: null });
    expect(await matriculas(id)).toEqual([{ turma_id: variasA, aberta: false }]);
  });
});
