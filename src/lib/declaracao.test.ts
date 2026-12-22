import { describe, expect, it } from "vitest";
import { dataPorExtenso, diasPorExtenso, horarioPorExtenso, montarDeclaracao, normalizarCodigo, normalizarDias, validarHorario, type Matricula } from "./declaracao";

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
