import { describe, expect, it } from "vitest";
import { dataPorExtenso, montarComparecimento, montarFaltas, montarFolha, validarIntervalo, diasPorExtenso, horarioPorExtenso, montarDeclaracao, normalizarCodigo, normalizarDias, validarHorario, type Matricula } from "./declaracao";

const m: Matricula = { nome: "Ana Teste Souza", cpf: "12345678909", curso: "Suporte em TI", turno: "tarde", dias: "1,3,5", hora_inicio: "13:30", hora_fim: "17:00", inicio: "2026-03-02" };

describe("declaração de matrícula", () => {
  it("escreve dias, horário e data por extenso", () => {
    expect(diasPorExtenso("1")).toBe("segunda");
    expect(diasPorExtenso("2,4")).toBe("terça e quinta");
    expect(diasPorExtenso("1,3,5")).toBe("segunda, quarta e sexta");
    expect(horarioPorExtenso("08:00", "11:30")).toBe("8h às 11h30");
    expect(dataPorExtenso("2026-12-01")).toBe("1º de dezembro de 2026");
  });
  it("põe os dias em ordem, sem repetir e sem aceitar o que não existe", () => {
    expect(normalizarDias(["5", "1", "1", "9", "x"])).toBe("1,5");
    expect(normalizarDias([])).toBeNull();
  });
  it("na turma, dias e horário vêm juntos ou ficam em branco", () => {
    expect(validarHorario(null, "", "")).toBeNull();
    expect(validarHorario("1", "08:00", "12:00")).toBeNull();
    expect(validarHorario("1", "", "")).toMatch("Preencha os dias");
    expect(validarHorario(null, "08:00", "12:00")).toMatch("Preencha os dias");
    expect(validarHorario("1", "8h", "12:00")).toMatch("Preencha os dias");
    expect(validarHorario("1", "12:00", "08:00")).toMatch("depois da hora");
    expect(validarHorario("1", "08:00", "08:00")).toMatch("depois da hora");
  });
  it("monta os dados do papel", () => {
    expect(montarDeclaracao(m, "2026-12-22")).toEqual({ dados: { nome: "Ana Teste Souza", cpf: "12345678909", curso: "Suporte em TI", turno: "Tarde", dias: "segunda, quarta e sexta", horario: "13h30 às 17h", inicio: "2026-03-02" } });
  });
  it("não sai incompleta", () => {
    const falta = (x: Partial<Matricula>, hoje = "2026-12-22") => montarDeclaracao({ ...m, ...x }, hoje);
    expect(montarDeclaracao(undefined, "2026-12-22")).toEqual({ falta: "turma" });
    expect(falta({ curso: null })).toEqual({ falta: "turma" });
    expect(falta({}, "2026-03-01")).toEqual({ falta: "comeco" });
    expect(falta({}, "2026-03-02")).toHaveProperty("dados");
    expect(falta({ dias: null })).toEqual({ falta: "horario" });
    expect(falta({ hora_fim: null })).toEqual({ falta: "horario" });
    expect(falta({ nome: "Ana Łukasz" })).toEqual({ falta: "letra" });
    expect(falta({ nome: "José".normalize("NFD") })).toMatchObject({ dados: { nome: "José" } });
  });
  it("aceita o código como a pessoa digitar", () => {
    expect(normalizarCodigo(" abcde fghjk ")).toBe("ABCDE-FGHJK");
    expect(normalizarCodigo("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
    for (const c of ["", "ABC", "ABCDE-FGHJ0", "ABCDE-FGHJKM", "' or 1=1 --"]) expect(normalizarCodigo(c)).toBeNull();
  });
});

const quem = { nome: "Ana Teste Souza", cpf: "12345678909", curso: "Suporte em TI" };
describe("comparecimento", () => {
  const pedido = { dia: "2026-12-21", inicio: "08:00", fim: "11:30", atividade: "  Reunião   de pais " };
  const erro = (x: object) => (montarComparecimento(quem, { ...pedido, ...x }, "2026-12-22") as { erro: string }).erro;
  it("monta a folha com o dia da semana", () => {
    const r = montarComparecimento(quem, pedido, "2026-12-22");
    if ("erro" in r) throw new Error(r.erro);
    expect(montarFolha({ tipo: "comparecimento", dados: r.dados }).linhas).toEqual([["Dia", "21/12/2026, segunda-feira"], ["Horário", "8h às 11h30"], ["Atividade", "Reunião de pais"], ["Curso", "Suporte em TI"]]);
  });
  it("recusa o que não pode ser declarado", () => {
    expect(erro({ dia: "2026-12-23" })).toMatch("ainda não chegou");
    expect(erro({ dia: "2026-02-31" })).toMatch("Informe o dia");
    expect(erro({ dia: undefined })).toMatch("Informe o dia");
    expect(erro({ dia: "2006-12-21" })).toMatch("Confira o ano");
    expect(erro({ inicio: "" })).toMatch("hora de chegada");
    expect(erro({ inicio: "12:00" })).toMatch("depois da hora de chegada");
    expect(erro({ atividade: "" })).toMatch("atividade");
    expect(erro({ atividade: "x".repeat(81) })).toMatch("80 letras");
    expect(erro({ atividade: "Festa 🎉" })).toMatch("símbolo");
    expect(erro({ atividade: { a: 1 } })).toBeUndefined(); // vira texto comum, sem derrubar
  });
});

describe("faltas justificadas", () => {
  const doc = (protocolo: string, data_inicio: string, data_fim: string) => ({ protocolo, data_inicio, data_fim });
  it("corta no período, põe em ordem e conta uma vez o dia repetido", () => {
    const r = montarFaltas(quem, [doc("B", "2026-11-10", "2026-11-12"), doc("A", "2026-10-30", "2026-11-02"), doc("C", "2026-11-12", "2026-11-13"), doc("D", "2026-12-01", "2026-12-01")], "2026-11-01", "2026-11-30");
    if ("erro" in r) throw new Error(r.erro);
    expect(r.dados.total).toBe(6);
    expect(r.dados.periodos.map((p) => [p.protocolo, p.de, p.ate])).toEqual([["A", "2026-11-01", "2026-11-02"], ["B", "2026-11-10", "2026-11-12"], ["C", "2026-11-12", "2026-11-13"]]);
    const f = montarFolha({ tipo: "faltas", dados: r.dados });
    expect(f.tabela!.linhas[0]).toEqual(["01/11/2026 a 02/11/2026", "2", "A"]);
    expect(f.linhas).toContainEqual(["Total", "6 dias"]);
  });
  it("sem falta no período não sai folha em branco", () => {
    expect(montarFaltas(quem, [doc("A", "2026-10-30", "2026-10-31")], "2026-11-01", "2026-11-30")).toHaveProperty("erro");
  });
  it("confere o período", () => {
    expect(validarIntervalo("2026-01-01", "2026-12-31")).toBeNull();
    expect(validarIntervalo(null, "2026-12-31")).toMatch("duas datas");
    expect(validarIntervalo("2026-12-31", "2026-01-01")).toMatch("antes da primeira");
    expect(validarIntervalo("2020-01-01", "2026-01-01")).toMatch("dois anos");
  });
});
