import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Q } from "./db";
import { semearHorarios, semearPedidos } from "./seed";

// Estas duas rodam no site de demonstração publicado, num banco que já tem dados: se falharem, o site não abre.
describe("dados fictícios acrescentados a um banco que já existe", () => {
  it("aplica as migrations duas vezes, semeia, e semear de novo não repete nem troca nada", async () => {
    const db = new PGlite();
    const q = (async (sql: string, p?: unknown[]) => (await db.query(sql, p)).rows) as Q;
    const migrations = fs.readdirSync("supabase/migrations").sort().map((f) => fs.readFileSync(`supabase/migrations/${f}`, "utf8"));
    for (const m of [...migrations, ...migrations]) await db.exec(m);
    await db.exec(`insert into cursos (nome, sigla) values ('Suporte em TI', 'TI');
      insert into turmas (curso_id, turno, ciclo, nome) select id, 'manha', '2026', 'TI · manhã' from cursos;
      insert into usuarios_equipe (nome, email, papel) values ('Secretaria', 'secretaria@exemplo.org', 'secretaria');
      insert into aprendizes (nome_completo, cpf, data_nascimento) values ('Ana Demonstração', '12345678909', '2008-05-10');
      insert into aprendizes (nome_completo, cpf, data_nascimento) select 'Pessoa ' || g, lpad(g::text, 11, '0'), '2008-01-01' from generate_series(1, 60) g`);
    const foto = async () => JSON.stringify([await q("select dias, hora_inicio from turmas"), await q("select id, situacao, respondido_por is not null as por from pedidos order by id")]);
    await semearHorarios(q);
    await semearPedidos(q);
    const antes = await foto();
    await semearHorarios(q);
    await semearPedidos(q);
    expect(await foto()).toBe(antes);
    const pedidos = await q<{ situacao: string; por: boolean; ana: boolean }>("select p.situacao, p.respondido_por is not null as por, a.cpf = '12345678909' as ana from pedidos p join aprendizes a on a.id = p.aprendiz_id");
    expect(pedidos).toHaveLength(6);
    expect(pedidos.every((p) => !p.ana && p.por === (p.situacao !== "aberto"))).toBe(true);
    await db.close();
  }, 30_000);
});
