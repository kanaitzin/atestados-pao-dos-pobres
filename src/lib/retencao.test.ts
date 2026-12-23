import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it, vi } from "vitest";

const { pg, storage } = vi.hoisted(() => ({ pg: { atual: null as unknown as PGlite }, storage: { apagar: vi.fn() } }));
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({
  query: async (sql: string, p?: unknown[]) => (await pg.atual.query(sql, p)).rows,
  transacao: (fn: (q: unknown) => unknown) => pg.atual.transaction((t) => fn(async (sql: string, p?: unknown[]) => (await t.query(sql, p)).rows) as Promise<unknown>),
}));
vi.mock("./storage", () => ({ armazenamento: { apagar: storage.apagar } }));
import { expurgar } from "./retencao";

const q = async <T = Record<string, unknown>>(sql: string, p?: unknown[]) => (await pg.atual.query<T>(sql, p)).rows;

describe("retenção dos documentos anexados aos pedidos", () => {
  beforeAll(async () => {
    pg.atual = new PGlite();
    const pasta = path.join(process.cwd(), "supabase/migrations");
    for (const f of fs.readdirSync(pasta).sort()) await pg.atual.exec(fs.readFileSync(path.join(pasta, f), "utf8"));
    const [a] = await q<{ id: string }>("insert into aprendizes (nome_completo, cpf, data_nascimento) values ('Aluno Teste', '00000000001', '2008-01-01') returning id");
    for (const [nome, situacao, meses] of [["velho", "pronto", 14], ["novo", "pronto", 2], ["aberto", "andamento", 14]] as const) {
      await q("insert into uploads (aprendiz_id, storage_path, nome_original, tamanho_declarado, usado_em) values ($1, $2, 'x.pdf', 1, now())", [a.id, nome]);
      await q("insert into pedidos (aprendiz_id, tipo, detalhe, situacao, resposta, anexo_path, anexo_nome, anexo_mime, respondido_em) values ($1, 'outro', 'texto', $2, 'resposta', $3, 'x.pdf', 'application/pdf', now() - ($4 || ' months')::interval)", [a.id, situacao, nome, String(meses)]);
    }
  }, 30_000);
  const restam = async () => (await q<{ anexo_path: string }>("select anexo_path from pedidos where anexo_path is not null order by 1")).map((p) => p.anexo_path);

  it("se o armazenamento falhar, o banco continua sabendo do arquivo", async () => {
    storage.apagar.mockRejectedValueOnce(new Error("fora do ar"));
    await expect(expurgar(12, null)).rejects.toThrow("fora do ar");
    expect(await restam()).toEqual(["aberto", "novo", "velho"]);
  });
  it("apaga só o concluído que passou do prazo", async () => {
    storage.apagar.mockReset().mockResolvedValue(undefined);
    await expurgar(12, null);
    expect(storage.apagar.mock.calls).toEqual([[["velho"]]]);
    expect(await restam()).toEqual(["aberto", "novo"]);
    expect((await q<{ storage_path: string }>("select storage_path from uploads order by 1")).map((u) => u.storage_path)).toEqual(["aberto", "novo"]);
  });
});
