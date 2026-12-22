import "server-only";
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Header, ImageRun, Packer, PageNumber, PageOrientation, Paragraph,
  ShadingType, Table, TableCell, TableRow, TextRun, WidthType, type ISectionOptions,
} from "docx";
import type { EnvioComAnexos } from "./anexos";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, tituloDoAnexo, type Relatorio } from "./relatorio";

const CM = 567; // twips por centímetro
const FONTE = "Times New Roman";
const ENTRELINHA_15 = 360; // 1,5 linha
const BORDA = { style: BorderStyle.SINGLE, size: 4, color: "D6E0EB" };

const texto = (t: string, extra: { bold?: boolean; size?: number; color?: string; break?: number } = {}) =>
  new TextRun({ text: t, break: extra.break, font: FONTE, size: (extra.size ?? 12) * 2, bold: extra.bold, color: extra.color ?? "1B2A3D" });

// Margens ABNT: 3 cm em cima e à esquerda, 2 cm embaixo e à direita
const MARGENS = { top: 3 * CM, left: 3 * CM, bottom: 2 * CM, right: 2 * CM, header: 2 * CM };
const numeracao = () => ({
  // Numeração no canto superior direito, como manda a ABNT
  default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONTE, size: 20 })] })] }),
});

const novoDocumento = (r: Relatorio, sections: ISectionOptions[]) => new Document({
  creator: "Sistema de Atestados",
  title: `${r.titulo}: ${r.lista}`,
  description: "Relação de atestados emitida pela secretaria do Programa Jovem Aprendiz.",
  styles: { default: { document: { run: { font: FONTE, size: 24 } } } },
  sections,
});

export async function relatorioDocx(r: Relatorio): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(novoDocumento(r, [secaoRelacao(r)])));
}

/** A relação, em folha deitada. */
function secaoRelacao(r: Relatorio): ISectionOptions {
  const larguraUtil = (29.7 - 3 - 2) * CM;
  const somaPesos = r.colunas.reduce((s, c) => s + c.peso, 0);
  const larguras = r.colunas.map((c) => Math.round((c.peso / somaPesos) * larguraUtil));

  const celula = (t: string, i: number, topo = false, fundo = topo ? "E3EEF7" : undefined) =>
    new TableCell({
      width: { size: larguras[i], type: WidthType.DXA },
      shading: fundo ? { type: ShadingType.CLEAR, fill: fundo, color: "auto" } : undefined,
      margins: { top: 40, bottom: 40, left: 60, right: 60 },
      borders: { top: BORDA, bottom: BORDA, left: BORDA, right: BORDA },
      children: [new Paragraph({
        alignment: r.colunas[i].direita ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: t.split("\n").map((parte, k) => texto(parte, { size: 10, bold: topo, break: k ? 1 : undefined })),
      })],
    });

  const centralizado = (t: string, bold = false) =>
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { line: ENTRELINHA_15 }, children: [texto(t, { bold })] });

  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));
  const linhaBloco = (t: string) => new TableRow({
    cantSplit: true,
    children: [new TableCell({
      columnSpan: r.colunas.length,
      shading: { type: ShadingType.CLEAR, fill: "CCDDEF", color: "auto" },
      margins: { top: 60, bottom: 60, left: 60, right: 60 },
      borders: { top: BORDA, bottom: BORDA, left: BORDA, right: BORDA },
      children: [new Paragraph({ children: [texto(t, { size: 10, bold: true, color: "003262" })] })],
    })],
  });

  const largLogo = 120; // pixels (≈ 3,2 cm)
  return {
      properties: {
        page: {
          size: { orientation: PageOrientation.LANDSCAPE, width: 21 * CM, height: 29.7 * CM }, // em paisagem a biblioteca troca largura e altura
          margin: MARGENS,
        },
      },
      headers: numeracao(),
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
              ? r.linhas.flatMap((l, k) => [
                ...(blocoEm.has(k) ? [linhaBloco(blocoEm.get(k)!)] : []),
                new TableRow({ cantSplit: true, children: l.map((t, i) => celula(t, i)) }),
              ])
              : [new TableRow({ children: [new TableCell({ columnSpan: r.colunas.length, children: [new Paragraph({ children: [texto(r.vazio ?? SEM_LINHAS, { size: 10 })] })] })] })]),
            ...(r.total ? [new TableRow({ cantSplit: true, children: r.total.map((t, i) => celula(t, i, true, "CCDDEF")) })] : []),
          ],
        }),
        new Paragraph({ spacing: { before: 80 }, children: [texto(r.fonte, { size: 10 })] }),
      ],
  };
}

const PX_POR_CM = 96 / 2.54;

/**
 * Word completo: a relação e, depois, uma folha em pé para cada documento, com os dados do
 * aprendiz e a imagem do documento. O link de cada folha abre o arquivo original da pasta de anexos.
 */
export async function dossieDocx(r: Relatorio, itens: EnvioComAnexos[]): Promise<Uint8Array> {
  const larguraUtil = (21 - 3 - 2) * CM;
  const rotulo = Math.round(4 * CM);
  const ficha = (pares: [string, string][]) => new Table({
    width: { size: larguraUtil, type: WidthType.DXA },
    columnWidths: [rotulo, larguraUtil - rotulo],
    rows: pares.map(([t, v]) => new TableRow({
      cantSplit: true,
      children: [
        new TableCell({ width: { size: rotulo, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, fill: "E3EEF7", color: "auto" }, margins: { top: 30, bottom: 30, left: 60, right: 60 }, borders: { top: BORDA, bottom: BORDA, left: BORDA, right: BORDA }, children: [new Paragraph({ children: [texto(t, { size: 10, bold: true })] })] }),
        new TableCell({ width: { size: larguraUtil - rotulo, type: WidthType.DXA }, margins: { top: 30, bottom: 30, left: 60, right: 60 }, borders: { top: BORDA, bottom: BORDA, left: BORDA, right: BORDA }, children: [new Paragraph({ children: [texto(v, { size: 10 })] })] }),
      ],
    })),
  });
  const link = (caminho: string, rotuloLink: string) => new Paragraph({
    spacing: { before: 80, after: 80 },
    children: [new ExternalHyperlink({ link: caminho, children: [new TextRun({ text: rotuloLink, font: FONTE, size: 20, color: "0A5FB4", underline: {} })] })],
  });

  const folhas: ISectionOptions[] = itens.map(({ envio, anexos }, i) => {
    const filhos: (Paragraph | Table)[] = [
      new Paragraph({ spacing: { after: 120 }, children: [texto(tituloDoAnexo(envio, i), { bold: true, size: 13, color: "003262" })] }),
      ficha(fichaDoEnvio(envio, i)),
    ];
    if (!anexos.length) filhos.push(new Paragraph({ spacing: { before: 160 }, children: [texto("Arquivo apagado pela política de retenção.")] }));
    // Altura que sobra na folha para a imagem, depois do título e da ficha
    const alturaMax = (anexos.length > 1 ? 15 : 17) * PX_POR_CM;
    const larguraMax = 16 * PX_POR_CM;
    for (const [k, a] of anexos.entries()) {
      if (anexos.length > 1) filhos.push(new Paragraph({ spacing: { before: 160 }, children: [texto(`Arquivo ${k + 1} de ${anexos.length}`, { size: 10, bold: true })] }));
      filhos.push(link(a.caminho, `Abrir o arquivo original (${a.caminho})`));
      for (const [p, img] of a.imagens.entries()) {
        const escala = Math.min(larguraMax / img.largura, alturaMax / img.altura);
        filhos.push(new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 120 },
          // Página de PDF depois da primeira começa numa folha nova
          pageBreakBefore: p > 0,
          children: [new ImageRun({ type: "jpg", data: img.bytes, transformation: { width: Math.round(img.largura * escala), height: Math.round(img.altura * escala) }, altText: { name: "Documento", title: "Documento", description: `Documento enviado por ${envio.nome}${a.imagens.length > 1 ? `, página ${p + 1}` : ""}` } })],
        }));
      }
      if (!a.imagens.length) {
        filhos.push(new Paragraph({
          spacing: { before: 160 },
          children: [texto("Este formato não pode ser mostrado no Word. Abra pelo link acima.", { size: 11 })],
        }));
      }
    }
    return {
      properties: { page: { size: { width: 21 * CM, height: 29.7 * CM }, margin: MARGENS } },
      headers: numeracao(),
      children: filhos,
    };
  });
  return new Uint8Array(await Packer.toBuffer(novoDocumento(r, [secaoRelacao(r), ...folhas])));
}
