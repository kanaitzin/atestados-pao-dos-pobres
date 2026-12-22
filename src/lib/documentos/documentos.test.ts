import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import type { LinhaEnvio } from "@/lib/consultas";
import { fontesDeMedida, largurasDaTabela } from "./medidas";
import { dataDoExcel, montarRelatorio, periodoEmTexto, semTravessao } from "./relatorio";
import { ordenarEnvios } from "@/lib/consultas";
import { dossieXlsx, relatorioXlsx } from "./xlsx";
import { dossieDocx, relatorioDocx } from "./docx";
import { dossiePdf, relatorioPdf } from "./pdf";
import { declaracaoPdf } from "./declaracao-pdf";

const linha = (n: number, nome: string, extra: Partial<LinhaEnvio> = {}): LinhaEnvio => ({
  id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`, protocolo: `ATS-2026-${String(n).padStart(6, "0")}`, nome,
  turma: "Suporte TI 2 · tarde", turno: "tarde", curso: "Suporte em TI", empresa: "Empresa Modelo & Cia <teste>", tipo: "Atestado médico",
  descricao_outros: null, data_inicio: "2026-11-28", data_fim: "2026-12-02", criado_em: new Date("2026-12-02T13:00:00Z"), no_prazo: true,
  status: "aceito", motivo_status: null, retirado_em: null, retirado_por: null, observacao: null, lembrete_em: null, sem_email: false, sobreposto: null, n_arquivos: 1, arquivos: [], ...extra,
});

const relatorio = (linhas: LinhaEnvio[]) =>
  montarRelatorio({ lista: "Aceitos", linhas, filtros: ["turma Suporte TI 2 · tarde"], ordem: "ordem alfabética", geradoPor: "Secretaria", nomeArquivo: "teste" });

describe("documentos", () => {
  const linhas = Array.from({ length: 60 }, (_, i) => linha(i + 1, i % 2 ? "Ângela Souza" : "Bruno Lima"));
  const r = relatorio(linhas);

  it("relatório tem os dias divididos por mês e nenhum travessão", () => {
    expect(r.porMes.meses).toEqual(["2026-11", "2026-12"]);
    expect(r.porMes.valores[0]).toEqual([3, 2]);
    const tudo = JSON.stringify(r);
    expect(tudo).not.toMatch(/[—–]| - /);
    expect(semTravessao("Turma A — manhã - B")).toBe("Turma A, manhã, B");
  });

  it("tira da tabela o que é igual em todas as linhas e diz no alto", () => {
    expect(r.colunas.map((c) => c.titulo)).toEqual(["Nº", "Aprendiz", "Turma", "Documento", "Período", "Dias", "Recebido em", "Prazo", "Protocolo"]);
    expect(r.linhas[0]).toHaveLength(9);
    expect(r.detalhes[0]).toEqual({ rotulo: "Empresa", texto: "Empresa Modelo & Cia <teste>" });
    expect(r.linhas[0][4]).toBe("28/11 a 02/12/2026");
    expect(periodoEmTexto("2026-12-30", "2027-01-02")).toBe("30/12/2026 a 02/01/2027");
    const misto = relatorio([linha(1, "Ana"), linha(2, "Bia", { empresa: "Alfa", no_prazo: false, status: "enviado" })]);
    expect(misto.colunas).toHaveLength(11);
    expect(misto.numeros.map((n) => n.valor)).toEqual([2, 10, 2, 1]);
  });

  it("protocolo, datas e prazo cabem inteiros na coluna, e a tabela na folha", async () => {
    const f = await fontesDeMedida();
    for (const x of [r, relatorio([linha(1, "Ana"), linha(2, "Maria das Dores Albuquerque Cavalcanti", { empresa: "Alfa", no_prazo: false, status: "enviado" })]), relatorio([linha(1, "A".repeat(300)), linha(2, "Bia")])]) {
      const l = largurasDaTabela(x, f, 700, 8);
      expect(l.reduce((s, n) => s + n, 0)).toBeCloseTo(700, 0);
      if (x.linhas[0][1].length < 300) x.colunas.forEach((c, i) => c.fixa && x.linhas.forEach((y) => expect(f.normal.widthOfTextAtSize(y[i], 9)).toBeLessThan(l[i])));
    }
  });

  it("Excel leva datas e números como valores, com total que acompanha o filtro", async () => {
    const zip = await JSZip.loadAsync(await relatorioXlsx(r));
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(dataDoExcel("2026-11-28")).toBe(46354);
    expect(sheet).toMatch(/<c r="G9" s="\d+"><v>46354<\/v>/);
    expect(sheet).toMatch(/<f>SUBTOTAL\(109,I9:I68\)<\/f><v>300<\/v>/);
    expect(sheet).toContain('<autoFilter ref="A8:N68"/>');
    const total = Number((await zip.file("xl/styles.xml")!.async("string")).match(/<cellXfs count="(\d+)"/)![1]);
    for (const [, s] of sheet.matchAll(/ s="(\d+)"/g)) expect(Number(s)).toBeLessThan(total);
  });

  it("Excel abre como planilha válida, com logo e texto escapado", async () => {
    const zip = await JSZip.loadAsync(await relatorioXlsx(r));
    expect(zip.file("xl/media/image1.png")).toBeTruthy();
    const sheet = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(sheet).toContain("Empresa Modelo &amp; Cia &lt;teste&gt;");
    expect(sheet).toContain('orientation="landscape"');
    expect(sheet).toContain('left="1.18"'); // 3 cm
  });

  it("Word tem margens ABNT, paisagem e numeração de página", async () => {
    const zip = await JSZip.loadAsync(await relatorioDocx(r));
    const doc = await zip.file("word/document.xml")!.async("string");
    expect(doc).toMatch(/w:top="1701"/); // 3 cm
    expect(doc).toMatch(/w:right="1134"/); // 2 cm
    expect(doc).toContain('w:orient="landscape"');
    const [, w, h] = doc.match(/<w:pgSz w:w="(\d+)" w:h="(\d+)"/)!;
    expect(Number(w)).toBeGreaterThan(Number(h));
    expect(doc).toContain("Times New Roman");
    expect(Object.keys(zip.files).some((f) => f.startsWith("word/media/"))).toBe(true);
  });

  it("PDF quebra em várias páginas sem perder linhas", async () => {
    const pdf = await PDFDocument.load(await relatorioPdf(r));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
    expect(pdf.getPage(0).getWidth()).toBeGreaterThan(pdf.getPage(0).getHeight()); // paisagem
  });

  it("PDF completo junta a relação e os documentos, mesmo com arquivo que não entra", async () => {
    const anexo = await PDFDocument.create();
    anexo.addPage();
    anexo.addPage();
    const [ana, beto] = [linha(1, "Ana"), linha(2, "Beto")];
    const bytes = await dossiePdf(relatorio([ana, beto]), [
      { envio: ana, anexos: [{ id: "a", mime: "application/pdf", original: await anexo.save(), caminho: "anexos/001.pdf", imagens: [] }] },
      { envio: beto, anexos: [{ id: "b", mime: "image/heic", original: new Uint8Array([1, 2, 3]), caminho: "anexos/002.heic", imagens: [] }] },
    ]);
    const pdf = await PDFDocument.load(bytes);
    // relação + (ficha + 2 páginas do PDF) + página de aviso do HEIC
    expect(pdf.getPageCount()).toBe(1 + 1 + 2 + 1);
  });

  describe("com os documentos", async () => {
    const sharp = (await import("sharp")).default;
    const foto = new Uint8Array(await sharp({ create: { width: 300, height: 400, channels: 3, background: "#ffffff" } }).jpeg().toBuffer());
    const envios = [linha(1, "Ana", { empresa: "Beta" }), linha(2, "Bruno", { empresa: "Alfa" })];
    const itens = envios.map((envio, i) => ({
      envio,
      anexos: [{ id: String(i), mime: "image/jpeg", original: foto, caminho: `anexos/00${i + 1}_ARQUIVO.jpg`, imagens: [{ bytes: foto, largura: 300, altura: 400 }] }],
    }));
    const r2 = montarRelatorio({ lista: "Enviados à empresa", linhas: envios, filtros: [], ordem: "por empresa", geradoPor: "Secretaria", nomeArquivo: "t", porEmpresa: true });

    it("separa a relação em blocos por empresa", () => {
      expect(r2.blocos.map((b) => b.inicio)).toEqual([0, 1]);
      expect(r2.blocos[0].titulo).toBe("Beta · 1 documento, 5 dias");
      expect(r2.colunas.map((c) => c.titulo)).not.toContain("Empresa");
    });

    it("Excel completo tem a aba Documentos com a folha e links para os anexos", async () => {
      const zip = await JSZip.loadAsync(await dossieXlsx(r2, itens));
      expect(await zip.file("xl/workbook.xml")!.async("string")).toContain('name="Documentos"');
      expect(zip.file("xl/media/doc1.jpg")).toBeTruthy();
      const rels1 = await zip.file("xl/worksheets/_rels/sheet1.xml.rels")!.async("string");
      expect(rels1).toContain('Target="anexos/001_ARQUIVO.jpg" TargetMode="External"');
      const sheet1 = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
      expect(sheet1).toMatch(/location="'Documentos'!A\d+"/);
      expect(sheet1).toContain("Alfa · 1 documento, 5 dias");
      expect(await zip.file("xl/drawings/_rels/drawing2.xml.rels")!.async("string")).toContain("../media/doc1.jpg");
    });

    it("Word completo tem uma folha por documento, com a imagem e o link do anexo", async () => {
      const zip = await JSZip.loadAsync(await dossieDocx(r2, itens));
      const doc = await zip.file("word/document.xml")!.async("string");
      expect((doc.match(/<w:sectPr/g) ?? []).length).toBe(3); // relação + 2 folhas
      expect((doc.match(/<w:drawing>/g) ?? []).length).toBe(3); // logo + 2 fotos (a biblioteca guarda uma vez a mesma imagem)
      expect(await zip.file("word/_rels/document.xml.rels")!.async("string")).toContain("anexos/002_ARQUIVO.jpg");
    });

    it("ordena por empresa e, dentro dela, por nome ou data", () => {
      const l = [linha(1, "Zé", { empresa: "Alfa", data_inicio: "2026-11-01" }), linha(2, "Ana", { empresa: "Alfa", data_inicio: "2026-11-05" }), linha(3, "Bia", { empresa: null }), linha(4, "Caio", { empresa: "Ágata" })];
      expect(ordenarEnvios(l, "empresa_nome").map((x) => x.nome)).toEqual(["Caio", "Ana", "Zé", "Bia"]);
      expect(ordenarEnvios(l, "empresa_data").map((x) => x.nome)).toEqual(["Caio", "Zé", "Ana", "Bia"]);
      expect(ordenarEnvios(l, "nome").map((x) => x.nome)).toEqual(["Ana", "Bia", "Caio", "Zé"]);
    });
  });
});

describe("declaração de faltas em PDF", () => {
  const emissao = { codigo: "ABCDE-FGHJK", emitidaEm: "2026-12-22", assinatura: null, site: "https://exemplo.org" };
  const folhas = async (n: number) => {
    const periodos = Array.from({ length: n }, (_, i) => ({ de: "2026-11-01", ate: "2026-11-02", protocolo: `ATS-2026-${String(i).padStart(6, "0")}` }));
    const pdf = await declaracaoPdf({ tipo: "faltas", dados: { nome: "Ana Teste Souza", cpf: "12345678909", curso: "Suporte em TI", de: "2026-01-01", ate: "2026-12-22", total: 2, periodos } }, emissao);
    return (await PDFDocument.load(pdf)).getPageCount();
  };
  it("cabe numa folha quando são poucas e continua em outra quando são muitas", async () => {
    expect(await folhas(5)).toBe(1);
    expect(await folhas(60)).toBeGreaterThan(1);
  });
});
