import { describe, expect, it } from "vitest";
import { anexo, limparParte, montarNome, nomeDaSelecao, periodoNoNome } from "./nome-arquivo";

const doc = { nome: "Ana Souza", empresa: "Padaria Sol", turma: "Suporte TI 2", curso: "Suporte em TI", data_inicio: "2026-11-03", data_fim: "2026-11-05" };

describe("nomes dos arquivos baixados", () => {
  it("período: mês inteiro, intervalo, um dia, aberto e inválido", () => {
    expect(periodoNoNome("2026-11-01", "2026-11-30")).toBe("novembro de 2026");
    expect(periodoNoNome("2028-02-01", "2028-02-29")).toBe("fevereiro de 2028");
    expect(periodoNoNome("2026-11-03", "2026-12-15")).toBe("03-11-2026 a 15-12-2026");
    expect(periodoNoNome("2026-11-03", "2026-11-03")).toBe("03-11-2026");
    expect(periodoNoNome("2026-11-03")).toBe("a partir de 03-11-2026");
    expect(periodoNoNome(undefined, "2026-11-03")).toBe("até 03-11-2026");
    expect(periodoNoNome("qualquer coisa", "")).toBeNull();
  });
  it("tira caracteres que o Windows não aceita", () => {
    expect(limparParte('Silva & Cia. / "Filial": 2 · tarde')).toBe("Silva & Cia. Filial 2 tarde");
    expect(limparParte("..\\pasta/etc.")).toBe("pasta etc");
  });
  it("texto longo é cortado entre palavras, sem preposição solta no fim", () => {
    expect(limparParte("Declaração de comparecimento", 22)).toBe("Declaração");
    expect(limparParte("Atestado de acompanhamento familiar", 30)).toBe("Atestado de acompanhamento");
    expect(limparParte("Comprovante de vacinação", 30)).toBe("Comprovante de vacinação");
    expect(limparParte("Maria Helena Moreira dos Santos Albuquerque", 32)).toBe("Maria Helena Moreira dos Santos");
    expect(limparParte("Supercalifragilisticexpialidocious", 10)).toBe("Supercalif");
  });
  it("muitos filtros não cortam o período", () => {
    const nome = montarNome(Array(10).fill("x".repeat(60)), "novembro de 2026");
    expect(nome.endsWith(" - novembro de 2026")).toBe(true);
    expect(nome.length).toBeLessThanOrEqual(150);
  });
  it("seleção: usa só o que os documentos têm em comum", () => {
    expect(nomeDaSelecao([doc])).toBe("Atestados - Ana Souza - Padaria Sol - Suporte TI 2 - 1 documento - 03-11-2026 a 05-11-2026");
    const outro = { ...doc, nome: "Bia Lima", turma: "Suporte TI 3", data_fim: "2026-11-20" };
    expect(nomeDaSelecao([doc, outro])).toBe("Atestados - Padaria Sol - Suporte em TI - 2 documentos - 03-11-2026 a 20-11-2026");
    expect(nomeDaSelecao([doc, outro], "2026-11-01", "2026-11-30")).toContain("novembro de 2026");
  });
  it("cabeçalho aceita acentos e não deixa escapar aspas", () => {
    const c = anexo('Março "1".xlsx');
    expect(c).toContain('filename="Marco _1_.xlsx"');
    expect(decodeURIComponent(c.split("UTF-8''")[1])).toBe('Março "1".xlsx');
  });
});
