import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { pg } = vi.hoisted(() => ({ pg: { atual: null as unknown as PGlite } }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ query: async (sql: string, p?: unknown[]) => (await pg.atual.query(sql, p)).rows }));
import { afastadosHoje, filasDeHoje, haQuanto } from "./hoje";

const q = async <T = Record<string, unknown>>(sql: string, p?: unknown[]) => (await pg.atual.query<T>(sql, p)).rows;
const HOJE = "(now() at time zone 'America/Sao_Paulo')::date";
const QUANDO = (p: string) => `((${HOJE} - ${p}::int) + time '12:00') at time zone 'America/Sao_Paulo'`;
let n = 0;
async function pessoa(nome = `Aprendiz ${++n}`, ativo = true) {
  const [a] = await q<{ id: string }>("insert into aprendizes (nome_completo, cpf, data_nascimento, ativo) values ($1, $2, '2008-01-01', $3) returning id", [nome, String(++n).padStart(11, "0"), ativo]);
  return a.id;
}
/** Envio criado há "criado" dias e decidido há "triado"; o período vai de hoje - de até hoje + ate. */
async function envio(status: string, criado: number, triado: number | null = null, x: { de?: number; ate?: number; dono?: string } = {}) {
  const [e] = await q<{ id: string }>(
    `insert into envios (protocolo, aprendiz_id, tipo_id, data_inicio, data_fim, prazo_limite, no_prazo, status, criado_em, triado_em)
     values ($1, $2, (select id from tipos_documento limit 1), ${HOJE} - $3::int, ${HOJE} + $4::int, ${HOJE}, true, $5, ${QUANDO("$6")}, ${QUANDO("$7")}) returning id`,
    [`ATS-${++n}`, x.dono ?? await pessoa(), x.de ?? 9, x.ate ?? -8, status, criado, triado]);
  return e.id;
}

describe("tela Hoje", () => {
  beforeAll(async () => {
    pg.atual = new PGlite();
    const pasta = path.join(process.cwd(), "supabase/migrations");
    for (const f of fs.readdirSync(pasta).sort()) await pg.atual.exec(fs.readFileSync(path.join(pasta, f), "utf8"));
    await q("insert into tipos_documento (nome) select 'Teste' where not exists (select 1 from tipos_documento)");
  }, 30_000);
  beforeEach(async () => { await q("truncate aprendizes cascade"); });

  it("sem nada esperando, tudo zero", async () => {
    expect(Object.values(await filasDeHoje())).toEqual(Array(5).fill({ total: 0, itens: [] }));
    expect(await afastadosHoje()).toEqual([]);
  });

  it("conta tudo e mostra os três mais antigos", async () => {
    for (const d of [1, 28, 0, 5]) await envio("enviado", d);
    const { triagem } = await filasDeHoje();
    expect(triagem.total).toBe(4);
    expect(triagem.itens.map((i) => i.dias)).toEqual([28, 5, 1]);
  });

  it("a espera conta do último passo: reenvio na Triagem, aceite em Aceitos", async () => {
    const id = await envio("enviado", 20);
    await q(`insert into eventos (envio_id, tipo, em) values ($1, 'enviado', ${QUANDO("20")}), ($1, 'reenviado', ${QUANDO("2")})`, [id]);
    await envio("aceito", 30, 6);
    const f = await filasDeHoje();
    expect([f.triagem.itens[0].dias, f.retirada.itens[0].dias]).toEqual([2, 6]);
  });

  it("correção só aparece parada há 3 dias ou mais, de quem ainda está no programa", async () => {
    await envio("correcao", 9, 2);
    await envio("recusado", 9, 9);
    await envio("correcao", 9, 9, { dono: await pessoa("Saiu", false) });
    const certo = await envio("correcao", 9, 3);
    const { correcoes } = await filasDeHoje();
    expect([correcoes.total, correcoes.itens[0].id, correcoes.itens[0].sem_email]).toEqual([1, certo, true]);
  });

  it("pedidos novos e em andamento contam; os concluídos, não", async () => {
    const dono = await pessoa();
    for (const s of ["aberto", "andamento", "cancelado"]) await q("insert into pedidos (aprendiz_id, tipo, detalhe, situacao) values ($1, 'outro', $2, $2)", [dono, s]);
    const { pedidos } = await filasDeHoje();
    expect([pedidos.total, pedidos.itens[0].assunto]).toEqual([2, "Outro pedido"]);
  });

  it("afastados: só documento aceito que cobre hoje, uma linha por pessoa com a última data", async () => {
    const dono = await pessoa("Ana Dois Atestados");
    await envio("aceito", 1, 1, { de: 1, ate: 0, dono });
    const maior = await envio("aceito", 1, 1, { de: 0, ate: 4, dono });
    await envio("enviado", 1, null, { de: 1, ate: 1 });
    await envio("aceito", 5, 5, { de: 3, ate: -1 });
    await envio("aceito", 5, 5, { de: -1, ate: 2 });
    expect((await afastadosHoje()).map((a) => a.id)).toEqual([maior]);
  });

  it("escreve a espera", () => expect([0, 1, 28].map(haQuanto)).toEqual(["hoje", "há 1 dia", "há 28 dias"]));
});
