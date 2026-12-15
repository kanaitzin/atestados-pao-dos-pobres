import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ query: vi.fn() }));
import { diferencas, registrar } from "./auditoria";

describe("diferenças da auditoria", () => {
  it("lista só os campos que mudaram, ignorando id", () => {
    expect(diferencas({ id: "1", nome: "Ana", email: null }, { id: "1", nome: "Ana Souza", email: null })).toEqual([{ campo: "nome", de: "Ana", para: "Ana Souza" }]);
  });
  it("criação: tudo é novo", () => {
    expect(diferencas(null, { nome: "Ana" })).toEqual([{ campo: "nome", de: null, para: "Ana" }]);
  });
});

describe("registro da auditoria", () => {
  it("nunca grava o hash da senha, só uma impressão curta", async () => {
    const q = vi.fn().mockResolvedValue([]);
    await registrar({ usuarioId: "u", entidade: "equipe", acao: "alterar", antes: { nome: "A", senha_hash: "$2a$10$abc" }, depois: { nome: "A", senha_hash: null } }, q);
    const [, params] = q.mock.calls[0];
    const texto = JSON.stringify(params);
    expect(texto).not.toContain("$2a$10$abc");
    expect(params[4].senha).toMatch(/^[0-9a-f]{12}$/);
    expect(params[5].senha).toBeNull();
  });
});
