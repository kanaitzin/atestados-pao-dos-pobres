import { describe, expect, it } from "vitest";
import { validarPedido, validarResposta } from "./pedidos";

describe("pedido do aprendiz", () => {
  it("aceita com e sem detalhe, conforme o tipo", () => {
    expect(validarPedido("certificado", "")).toEqual({ tipo: "certificado", detalhe: null });
    expect(validarPedido("outro", "  Carteirinha\r\nde estudante ")).toEqual({ tipo: "outro", detalhe: "Carteirinha\nde estudante" });
    expect(validarPedido("outro", " ")).toHaveProperty("erro");
    expect(validarPedido("comparecimento", undefined)).toHaveProperty("erro");
  });
  it("recusa tipo inventado e texto grande demais", () => {
    for (const t of ["", "x", "toString", "__proto__", null, {}]) expect(validarPedido(t, "abc")).toHaveProperty("erro");
    expect(validarPedido("outro", "a".repeat(500))).not.toHaveProperty("erro");
    expect(validarPedido("outro", "a".repeat(501))).toHaveProperty("erro");
  });
  it("tira o caractere nulo, que o banco recusa", () => {
    expect(validarPedido("outro", "a\u0000b c")).toEqual({ tipo: "outro", detalhe: "a b c" });
  });
});

describe("resposta da secretaria", () => {
  it("pronto e não foi possível precisam de mensagem; em andamento não", () => {
    expect(validarResposta("andamento", "")).toEqual({ situacao: "andamento", resposta: null });
    expect(validarResposta("pronto", "")).toHaveProperty("erro");
    expect(validarResposta("recusado", " ")).toHaveProperty("erro");
    expect(validarResposta("pronto", "Pode buscar.")).toEqual({ situacao: "pronto", resposta: "Pode buscar." });
  });
  it("só aceita as três situações da equipe", () => {
    for (const s of ["aberto", "cancelado", "", null]) expect(validarResposta(s, "abc")).toHaveProperty("erro");
  });
});

describe("resposta com documento", () => {
  it("com o documento anexado, a mensagem é opcional; o que foi escrito vale", () => {
    expect(validarResposta("pronto", " ", true)).toEqual({ situacao: "pronto", resposta: "Seu documento está pronto. É só baixar." });
    expect(validarResposta("pronto", "Confira o nome.", true)).toEqual({ situacao: "pronto", resposta: "Confira o nome." });
    expect(validarResposta("pronto", " ")).toHaveProperty("erro");
  });
  it("não foi possível continua pedindo o motivo", () => expect(validarResposta("recusado", "", true)).toHaveProperty("erro"));
});
