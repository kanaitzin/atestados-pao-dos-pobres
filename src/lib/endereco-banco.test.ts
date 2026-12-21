import { describe, expect, it } from "vitest";
import { enderecoDoBanco, modoTransacao } from "./endereco-banco";

const sessao = "postgresql://postgres.abcdefghij:s3nh4%23forte@aws-0-sa-east-1.pooler.supabase.com:5432/postgres";

describe("enderecoDoBanco", () => {
  it("troca o Session pooler do Supabase (5432) pelo Transaction pooler (6543), sem mexer na senha", () => {
    expect(enderecoDoBanco(sessao, false)).toBe("postgresql://postgres.abcdefghij:s3nh4%23forte@aws-0-sa-east-1.pooler.supabase.com:6543/postgres");
  });
  it("mantém quem já usa a porta 6543", () => {
    const t = sessao.replace(":5432", ":6543");
    expect(enderecoDoBanco(t, false)).toBe(t);
  });
  it("não mexe em outros bancos (testes, conexão direta)", () => {
    for (const u of ["postgres://postgres@127.0.0.1:54329/teste", "postgresql://postgres:x@db.abcdefghij.supabase.co:5432/postgres"]) {
      expect(enderecoDoBanco(u, false)).toBe(u);
    }
  });
  it("respeita BANCO_MODO_SESSAO", () => {
    expect(enderecoDoBanco(sessao, true)).toBe(sessao);
  });
  it("reconhece o modo transação pela porta", () => {
    expect(modoTransacao(enderecoDoBanco(sessao, false))).toBe(true);
    expect(modoTransacao(sessao)).toBe(false);
    expect(modoTransacao("postgres://postgres@127.0.0.1:6543/x?sslmode=disable")).toBe(true);
  });
});
