import "server-only";
import {
  AlignmentType, BorderStyle, Document, Header, ImageRun, Packer, PageNumber, PageOrientation, Paragraph, ShadingType,
  Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { INSTITUICAO, SETOR, type Relatorio } from "./relatorio";

const CM = 567; // twips por centímetro
const FONTE = "Times New Roman";
const ENTRELINHA_15 = 360; // 1,5 linha
const BORDA = { style: BorderStyle.SINGLE, size: 4, color: "D6E0EB" };

const texto = (t: string, extra: { bold?: boolean; size?: number } = {}) =>
  new TextRun({ text: t, font: FONTE, size: (extra.size ?? 12) * 2, bold: extra.bold, color: "1B2A3D" });

export async function relatorioDocx(r: Relatorio): Promise<Uint8Array> {
  const larguraUtil = (29.7 - 3 - 2) * CM;
  const somaPesos = r.colunas.reduce((s, c) => s + c.peso, 0);
  const larguras = r.colunas.map((c) => Math.round((c.peso / somaPesos) * larguraUtil));

  const celula = (t: string, i: number, topo = false) =>
    new TableCell({
      width: { size: larguras[i], type: WidthType.DXA },
      shading: topo ? { type: ShadingType.CLEAR, fill: "E3EEF7", color: "auto" } : undefined,
      margins: { top: 40, bottom: 40, left: 60, right: 60 },
      borders: { top: BORDA, bottom: BORDA, left: BORDA, right: BORDA },
      children: [new Paragraph({
        alignment: r.colunas[i].direita ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [texto(t, { size: 10, bold: topo })],
      })],
    });

  const centralizado = (t: string, bold = false) =>
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { line: ENTRELINHA_15 }, children: [texto(t, { bold })] });

  const largLogo = 120; // pixels (≈ 3,2 cm)
  const doc = new Document({
    creator: "Sistema de Atestados",
    title: `${r.titulo}: ${r.lista}`,
    description: "Relação de atestados emitida pela secretaria do Programa Jovem Aprendiz.",
    styles: { default: { document: { run: { font: FONTE, size: 24 } } } },
    sections: [{
      properties: {
        page: {
          size: { orientation: PageOrientation.LANDSCAPE, width: 21 * CM, height: 29.7 * CM }, // em paisagem a biblioteca troca largura e altura
          margin: { top: 3 * CM, left: 3 * CM, bottom: 2 * CM, right: 2 * CM, header: 2 * CM },
        },
      },
      headers: {
        // Numeração no canto superior direito, como manda a ABNT
        default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONTE, size: 20 })] })] }),
      },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new ImageRun({ type: "png", data: Buffer.from(LOGO_PNG_BASE64, "base64"), transformation: { width: largLogo, height: Math.round(largLogo * LOGO_PROPORCAO) } })],
        }),
        centralizado(INSTITUICAO, true),
        centralizado(SETOR),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 240, after: 120, line: ENTRELINHA_15 }, children: [texto(r.titulo, { bold: true })] }),
        ...r.detalhes.map((d) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: ENTRELINHA_15 }, children: [texto(d)] })),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
        new Table({
          width: { size: larguraUtil, type: WidthType.DXA },
          columnWidths: larguras,
          rows: [
            new TableRow({ tableHeader: true, children: r.colunas.map((c, i) => celula(c.titulo, i, true)) }),
            ...(r.linhas.length
              ? r.linhas.map((l) => new TableRow({ cantSplit: true, children: l.map((t, i) => celula(t, i)) }))
              : [new TableRow({ children: [new TableCell({ columnSpan: r.colunas.length, children: [new Paragraph({ children: [texto("Nenhum documento com esses filtros.", { size: 10 })] })] })] })]),
          ],
        }),
        new Paragraph({ spacing: { before: 80 }, children: [texto(r.fonte, { size: 10 })] }),
      ],
    }],
  });
  return new Uint8Array(await Packer.toBuffer(doc));
}
