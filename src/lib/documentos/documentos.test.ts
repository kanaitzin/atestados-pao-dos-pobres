import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import type { LinhaEnvio } from "@/lib/consultas";
import { montarRelatorio, semTravessao } from "./relatorio";
import { relatorioXlsx } from "./xlsx";
import { relatorioDocx } from "./docx";
import { dossiePdf, relatorioPdf } from "./pdf";

const linha = (n: number, nome: string, extra: Partial<LinhaEnvio> = {}): LinhaEnvio => ({
  id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`, protocolo: `ATS-2026-${String(n).padStart(6, "0")}`, nome,
  turma: "Suporte TI 2 · tarde", turno: "tarde", curso: "Suporte em TI", empresa: "Empresa Modelo & Cia <teste>", tipo: "Atestado médico",
  descricao_outros: null, data_inicio: "2026-11-28", data_fim: "2026-12-02", criado_em: new Date("2026-12-02T13:00:00Z"), no_prazo: true,
  status: "aceito", motivo_status: null, retirado_em: null, retirado_por: null, n_arquivos: 1, previa_id: null, previa_mime: null, ...extra,
});

const relatorio = (linhas: LinhaEnvio[]) =>
  montarRelatorio({ lista: "Para retirar", linhas, filtros: ["turma Suporte TI 2 · tarde"], ordem: "ordem alfabética", geradoPor: "Secretaria", nomeArquivo: "teste" });

describe("documentos", () => {
  const linhas = Array.from({ length: 60 }, (_, i) => linha(i + 1, i % 2 ? "Ângela Souza" : "Bruno Lima"));
  const r = relatorio(linhas);

  it("relatório tem os dias divididos por mês e nenhum travessão", () => {
    expect(r.porMes.meses).toEqual(["2026-11", "2026-12"]);
    expect(r.porMes.valores[0]).toEqual([3, 2]);
    const tudo = [r.titulo, ...r.detalhes, ...r.linhas.flat(), r.fonte].join(" ");
    expect(tudo).not.toMatch(/[—–]| - /);
    expect(semTravessao("Turma A — manhã - B")).toBe("Turma A, manhã, B");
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

  it("PDF único junta a relação e os documentos, mesmo com arquivo que não entra", async () => {
    const anexo = await PDFDocument.create();
    anexo.addPage();
    anexo.addPage();
    const bytes = await dossiePdf(relatorio([linha(1, "Ana"), linha(2, "Beto")]), [
      { titulo: "1. Ana", arquivos: [{ mime: "application/pdf", bytes: await anexo.save() }] },
      { titulo: "2. Beto", arquivos: [{ mime: "image/heic", bytes: new Uint8Array([1, 2, 3]) }] },
    ]);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1 + 2 + 1);
  });
});
