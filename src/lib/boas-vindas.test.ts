import { describe, expect, it } from "vitest";
import { celularParaWhatsApp, mensagemDeBoasVindas } from "./boas-vindas";

describe("mensagem de boas-vindas", () => {
  it("chama pelo primeiro nome e leva para a tela de entrar", () => {
    const m = mensagemDeBoasVindas(" Ana  Demonstração Souza", "https://exemplo.org");
    expect(m).toMatch(/^Oi, Ana!/);
    expect(m).toContain("https://exemplo.org/entrar");
    expect(m).not.toContain("Souza");
  });
});

describe("celular para o WhatsApp", () => {
  it("aceita os jeitos comuns de escrever", () => {
    expect(["(51) 99999-0000", "051 99999 0000", "+55 51 99999-0000", "5551999990000"].map(celularParaWhatsApp)).toEqual(Array(4).fill("5551999990000"));
    expect(celularParaWhatsApp("(55) 99999-0000")).toBe("5555999990000"); // DDD 55, de Santa Maria
  });
  it("sem celular, não inventa", () => {
    expect(["", null, "(51) 3333-0000", "99999-0000", "ramal 12"].map(celularParaWhatsApp)).toEqual(Array(5).fill(null));
  });
});
