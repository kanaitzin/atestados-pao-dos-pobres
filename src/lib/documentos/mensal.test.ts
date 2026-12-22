import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { apurarMes, type EnvioDoMes } from "@/lib/relatorio-mensal";
import { relatorioDaEmpresa, resumoDoMes, umArquivoPorEmpresa } from "./mensal";
import { gerarSimples } from "./pacote";

const envio = (n: number, extra: Partial<EnvioDoMes> = {}): EnvioDoMes => ({
  id: `e${n}`, protocolo: `ATS-2026-${String(n).padStart(6, "0")}`, status: "aceito", no_prazo: n % 2 === 0, data_inicio: "2026-10-30", data_fim: "2026-11-02",
  tipo: "Atestado médico", descricao_outros: null, aprendiz_id: `a${n}`, nome: `Aprendiz ${n}`, turma: "Suporte TI 1 · manhã", empresa_id: "x", empresa: "Clínica Modelo & Cia", ...extra,
});
const texto = async (bytes: Uint8Array, caminho: string) => (await JSZip.loadAsync(bytes)).file(caminho)!.async("string");

describe("documentos do relatório mensal", () => {
  const empresas = apurarMes([envio(1), envio(2), envio(3, { aprendiz_id: "a2", nome: "Aprendiz 2", data_inicio: "2026-11-20", data_fim: "2026-11-20" }), envio(4, { empresa_id: "z", empresa: "Zeta", nome: "Pessoa de Outra Empresa" })], "2026-11");

  it("a empresa recebe só os aprendizes dela, uma linha por documento, com total", async () => {
    const r = relatorioDaEmpresa(empresas[0], "2026-11", "Secretaria");
    expect(r.linhas).toEqual([
      ["1", "Aprendiz 1", "Suporte TI 1 · manhã", "Atestado médico", "30/10 a 02/11/2026 *", "2", "Fora do prazo", "ATS-2026-000001", "2"],
      ["2", "Aprendiz 2", "Suporte TI 1 · manhã", "Atestado médico", "30/10 a 02/11/2026 *", "2", "No prazo", "ATS-2026-000002", "3"],
      ["", "", "", "Atestado médico", "20/11/2026", "1", "Fora do prazo", "ATS-2026-000003", ""],
    ]);
    expect(r.total).toEqual(["", "Total", "", "3 documentos", "", "", "2 fora", "", "5 dias"]);
    expect(r.numeros.map((n) => n.valor)).toEqual([2, 3, 5, 2]);
    expect(r.notas.join(" ")).toContain("* O período passa do mês");
    expect(JSON.stringify(r)).not.toContain("Outra Empresa");
    expect(JSON.stringify({ ...r, nomeArquivo: "" })).not.toMatch(/[—–]| - /);
    expect(r.nomeArquivo).toBe("Atestados - Relatório mensal - Clínica Modelo & Cia - novembro de 2026");
  });

  it("na planilha o nome se repete em cada linha, e a soma dos totais bate", () => {
    const { linhas, total } = relatorioDaEmpresa(empresas[0], "2026-11", "Secretaria").planilha;
    expect(linhas.map((l) => l[1])).toEqual(["Aprendiz 1", "Aprendiz 2", "Aprendiz 2"]);
    expect(linhas.reduce((s, l) => s + Number(l[9]), 0)).toBe(total![9]);
  });

  it("Excel, Word e PDF saem com o total", async () => {
    const r = relatorioDaEmpresa(empresas[0], "2026-11", "Secretaria");
    const xlsx = await texto((await gerarSimples(r, "xlsx")).bytes, "xl/worksheets/sheet1.xml");
    expect(xlsx).toMatch(/<f>SUBTOTAL\(109,J9:J11\)<\/f><v>5<\/v>/);
    const docx = await texto((await gerarSimples(r, "docx")).bytes, "word/document.xml");
    expect(docx).toContain("3 documentos");
    expect((await PDFDocument.load((await gerarSimples(r, "pdf")).bytes)).getPageCount()).toBe(1);
  });

  it("quem tem muitos documentos continua na folha seguinte do PDF", async () => {
    const muitos = apurarMes(Array.from({ length: 60 }, (_, i) => envio(i + 1, { aprendiz_id: "a", nome: "Ana" })), "2026-11");
    const r = relatorioDaEmpresa(muitos[0], "2026-11", "Secretaria");
    expect(r.linhas).toHaveLength(60);
    expect(r.linhas.filter((l) => l[1] === "Ana")).toHaveLength(1);
    expect((await PDFDocument.load((await gerarSimples(r, "pdf")).bytes)).getPageCount()).toBeGreaterThan(1);
  });

  it("o resumo tem só totais, sem nomes, compara com o mês anterior e avisa o que ficou de fora", () => {
    const outubro = apurarMes([envio(1), envio(5, { empresa_id: "k", empresa: "Kappa", data_fim: "2026-10-30" })], "2026-10");
    const r = resumoDoMes(empresas, "2026-11", "Secretaria", { triagem: 1, correcao: 1 }, outubro);
    expect(r.linhas).toEqual([["1", "Clínica Modelo & Cia", "2", "3", "5", "2", "2"], ["2", "Zeta", "1", "1", "2", "0", "0"], ["3", "Kappa", "0", "0", "0", "1", "0"]]);
    expect(r.total).toEqual(["", "Total", "3", "4", "7", "3", "2"]);
    expect(r.numeros[0]).toEqual({ rotulo: "Empresas", valor: 2 });
    expect(JSON.stringify(r)).not.toContain("Aprendiz 1");
    expect(r.notas.join(" ")).toContain("Fora desta conta: 2 documentos");
  });

  it("o ZIP tem um arquivo por empresa, sem um apagar o outro", async () => {
    const longo = "Associação Beneficente de Educação e Trabalho";
    const parecidas = apurarMes([envio(1, { empresa_id: "a", empresa: `${longo} Norte` }), envio(2, { empresa_id: "b", empresa: `${longo} Sul` })], "2026-11");
    const a = await umArquivoPorEmpresa(parecidas, "2026-11", "Secretaria", "pdf");
    expect(a.nome).toBe("Atestados - Relatório mensal - Um arquivo por empresa - novembro de 2026.zip");
    const nomes = Object.keys((await JSZip.loadAsync(a.bytes)).files);
    expect(nomes).toHaveLength(2);
    expect(nomes[1]).toMatch(/ \(2\)\.pdf$/);
  });
});
