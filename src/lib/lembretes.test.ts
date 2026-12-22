import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Banco de verdade (Postgres embutido, na memória), com as migrations do projeto: a regra está no SQL.
const { pg, email } = vi.hoisted(() => ({ pg: { atual: null as unknown as PGlite }, email: { avisar: vi.fn(), pode: vi.fn() } }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  query: async (sql: string, p?: unknown[]) => (await pg.atual.query(sql, p)).rows,
  transacao: (fn: (q: unknown) => unknown) => pg.atual.transaction((t) => fn(async (sql: string, p?: unknown[]) => (await t.query(sql, p)).rows) as Promise<unknown>),
}));
vi.mock("./email", () => ({ avisarLembrete: email.avisar, podeEnviarEmail: email.pode }));
import { enviarLembretes } from "./lembretes";

const q = async <T = Record<string, unknown>>(sql: string, p?: unknown[]) => (await pg.atual.query<T>(sql, p)).rows;
let n = 0;
/** Correção pedida há N dias, ao meio-dia de Porto Alegre. */
async function correcao(dias: number, extra: { email?: string | null; ativo?: boolean; status?: string } = {}) {
  n++;
  const [a] = await q<{ id: string }>("insert into aprendizes (nome_completo, cpf, data_nascimento, email, ativo) values ($1, $2, '2008-01-01', $3, $4) returning id",
    [`Aprendiz ${n}`, String(n).padStart(11, "0"), extra.email === undefined ? `a${n}@exemplo.org` : extra.email, extra.ativo ?? true]);
  const [e] = await q<{ id: string }>(
    `insert into envios (protocolo, aprendiz_id, tipo_id, data_inicio, data_fim, prazo_limite, no_prazo, status, triado_em)
     values ($1, $2, (select id from tipos_documento limit 1), '2026-01-01', '2026-01-01', '2026-01-03', true, $3,
             (((now() at time zone 'America/Sao_Paulo')::date - $4::int) + time '12:00') at time zone 'America/Sao_Paulo') returning id`,
    [`ATS-${n}`, a.id, extra.status ?? "correcao", dias]);
  return e.id;
}
const avisados = () => email.avisar.mock.calls.map(([id]) => id as string).sort();

describe("lembrete da correção", () => {
  beforeAll(async () => {
    pg.atual = new PGlite();
    const pasta = path.join(process.cwd(), "supabase/migrations");
    for (const f of fs.readdirSync(pasta).sort()) await pg.atual.exec(fs.readFileSync(path.join(pasta, f), "utf8"));
    await q("insert into tipos_documento (nome) select 'Teste' where not exists (select 1 from tipos_documento)");
  }, 30_000);
  beforeEach(async () => {
    await q("truncate aprendizes cascade");
    email.avisar.mockReset().mockResolvedValue(true);
    email.pode.mockReset().mockReturnValue(true);
  });

  it("sai a partir do segundo dia, nunca antes, e não para pedidos de mais de 30 dias", async () => {
    await correcao(0); await correcao(1);
    const certos = [await correcao(2), await correcao(3), await correcao(30)].sort();
    await correcao(31);
    expect(await enviarLembretes()).toEqual({ enviados: 3, falhas: 0 });
    expect(avisados()).toEqual(certos);
  });

  it("só para correção pendente, de aprendiz ativo e com e-mail", async () => {
    for (const status of ["enviado", "aceito", "recusado"]) await correcao(3, { status });
    await correcao(3, { email: null }); await correcao(3, { email: "" }); await correcao(3, { ativo: false });
    expect(await enviarLembretes()).toEqual({ enviados: 0, falhas: 0 });
  });

  it("um só por pedido, mesmo com duas chamadas juntas; pedido novo no mesmo envio vale outro", async () => {
    const id = await correcao(5);
    await Promise.all([enviarLembretes(), enviarLembretes()]);
    await enviarLembretes();
    expect(avisados()).toEqual([id]);
    await q("update eventos set em = now() - interval '4 days' where envio_id = $1", [id]);
    await q("update envios set triado_em = now() - interval '3 days' where id = $1", [id]);
    await enviarLembretes();
    expect(avisados()).toEqual([id, id]);
  });

  it("se o e-mail falha, não fica registrado e o dia seguinte tenta de novo", async () => {
    await correcao(3);
    email.avisar.mockResolvedValueOnce(false);
    expect(await enviarLembretes()).toEqual({ enviados: 0, falhas: 1 });
    expect(await q("select 1 from eventos")).toHaveLength(0);
    expect(await enviarLembretes()).toEqual({ enviados: 1, falhas: 0 });
  });

  it("com o serviço de e-mail fora do ar, para depois de três falhas", async () => {
    for (let i = 0; i < 6; i++) await correcao(3);
    email.avisar.mockRejectedValue(new Error("fora do ar"));
    expect(await enviarLembretes()).toEqual({ enviados: 0, falhas: 6 });
    expect(email.avisar).toHaveBeenCalledTimes(3);
    expect(await q("select 1 from eventos")).toHaveLength(0);
  });

  it("sem envio de e-mail configurado, não registra lembrete que não saiu", async () => {
    await correcao(3);
    email.pode.mockReturnValue(false);
    expect(await enviarLembretes()).toMatchObject({ enviados: 0, falhas: 0 });
    expect(await q("select 1 from eventos")).toHaveLength(0);
  });
});
