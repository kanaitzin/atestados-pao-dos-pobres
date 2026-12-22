import { describe, expect, it } from "vitest";
import { apurarMes, limitesDoMes, mesAnterior, mesValido, mesesParaEscolher, nomeDoMes, pendentesDoMes, totais, type EnvioDoMes } from "./relatorio-mensal";

let n = 0;
const envio = (extra: Partial<EnvioDoMes> = {}): EnvioDoMes => ({
  id: `e${++n}`, protocolo: `ATS-2026-${String(n).padStart(6, "0")}`, status: "aceito", no_prazo: true, data_inicio: "2026-11-10", data_fim: "2026-11-10",
  tipo: "Atestado médico", descricao_outros: null, aprendiz_id: "ana", nome: "Ana Souza", turma: "Suporte TI 1", empresa_id: "x", empresa: "Clínica Modelo", ...extra,
});

describe("relatório mensal", () => {
  it("conta só os dias dentro do mês, nos dois meses que o documento toca", () => {
    const l = [envio({ data_inicio: "2026-10-30", data_fim: "2026-11-02" })];
    expect(apurarMes(l, "2026-10")[0].dias).toBe(2);
    const nov = apurarMes(l, "2026-11")[0];
    expect(nov.dias).toBe(2);
    expect(nov.aprendizes[0].documentos[0]).toMatchObject({ dias: 2, parcial: true });
    expect(apurarMes(l, "2026-12")).toEqual([]);
  });

  it("um dia com dois documentos do mesmo aprendiz conta uma vez", () => {
    const [e] = apurarMes([envio({ data_inicio: "2026-11-10", data_fim: "2026-11-12" }), envio({ data_inicio: "2026-11-12", data_fim: "2026-11-13", no_prazo: false })], "2026-11");
    expect(e).toMatchObject({ documentos: 2, dias: 4, foraDoPrazo: 1 });
    expect(e.aprendizes).toHaveLength(1);
  });

  it("aprendizes diferentes no mesmo dia somam", () => {
    const [e] = apurarMes([envio(), envio({ aprendiz_id: "bia", nome: "Bia Lima" })], "2026-11");
    expect(e.dias).toBe(2);
  });

  it("só os aceitos entram; o resto aparece como pendente", () => {
    const l = [envio(), envio({ status: "enviado" }), envio({ status: "correcao", empresa_id: null, empresa: null }), envio({ status: "recusado" })];
    expect(totais(apurarMes(l, "2026-11"))).toEqual({ aprendizes: 1, documentos: 1, dias: 1, foraDoPrazo: 0 });
    expect(pendentesDoMes(l)).toEqual({ triagem: 1, correcao: 1 });
    expect(pendentesDoMes(l, "x")).toEqual({ triagem: 1, correcao: 0 });
  });

  it("cada empresa tem só os seus aprendizes, em ordem alfabética, e quem não tem empresa fica no fim", () => {
    const l = [envio({ empresa_id: null, empresa: null, aprendiz_id: "c", nome: "Caio" }), envio({ empresa_id: "z", empresa: "Zeta", aprendiz_id: "b", nome: "Bia" }), envio({ aprendiz_id: "e", nome: "Érica" }), envio({ aprendiz_id: "f", nome: "Fábio" }), envio({ aprendiz_id: "d", nome: "Davi" })];
    const r = apurarMes(l, "2026-11");
    expect(r.map((e) => e.nome)).toEqual(["Clínica Modelo", "Zeta", "Sem empresa"]);
    expect(r[0].aprendizes.map((a) => a.nome)).toEqual(["Davi", "Érica", "Fábio"]);
    expect(r[1].aprendizes.map((a) => a.nome)).toEqual(["Bia"]);
  });

  it("meses: limites, nome, anterior, validação e lista para escolher", () => {
    expect(limitesDoMes("2028-02")).toEqual({ de: "2028-02-01", ate: "2028-02-29" });
    expect(limitesDoMes("2026-12").ate).toBe("2026-12-31");
    expect(mesAnterior("2026-01")).toBe("2025-12");
    expect(nomeDoMes("2026-03")).toBe("março de 2026");
    expect([mesValido("2026-13"), mesValido("2026-1"), mesValido(["2026-01"]), mesValido("2026-01")]).toEqual([false, false, false, true]);
    expect(mesesParaEscolher("2026-10", "2026-11", "2026-12")).toEqual(["2026-12", "2026-11", "2026-10"]);
    expect(mesesParaEscolher(null, "2025-01", "2026-12")).toEqual(["2026-12", "2025-01"]);
  });
});
