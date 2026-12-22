import "server-only";
import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, ImageRun, LineRuleType, Packer, PageNumber, PageOrientation, Paragraph,
  ShadingType, Tab, Table, TableCell, TableLayoutType, TableRow, TabStopType, TextRun, VerticalAlignTable, WidthType, type ISectionOptions,
} from "docx";
import type { EnvioComAnexos } from "./anexos";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { TAM_TABELA, fontesDeMedida, grupos, largurasDaTabela } from "./medidas";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, pedeAtencao, tituloDoAnexo, type Relatorio } from "./relatorio";

const CM = 567; // twips por centímetro
const FONTE = "Times New Roman";
const BORDA = { style: BorderStyle.SINGLE, size: 4, color: "D6E0EB" };
const SEM_BORDA = { style: BorderStyle.NONE, size: 0, color: "auto" };
const SUAVE = "5B6B80";
const ALERTA = "A8231B";

const texto = (t: string, extra: { bold?: boolean; size?: number; color?: string; break?: number } = {}) =>
  new TextRun({ text: t, break: extra.break, font: FONTE, size: (extra.size ?? 12) * 2, bold: extra.bold, color: extra.color ?? "1B2A3D" });

// Margens ABNT: 3 cm em cima e à esquerda, 2 cm embaixo e à direita
const MARGENS = { top: 3 * CM, left: 3 * CM, bottom: 2 * CM, right: 2 * CM, header: Math.round(1.6 * CM), footer: Math.round(0.9 * CM) };
const topoDaPagina = (identificacao?: string) => new Header({
  // Número da página no canto superior direito, como manda a ABNT; nas folhas seguintes, também de que relatório é
  children: [new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: Math.round((29.7 - 3 - 2) * CM) }],
    alignment: identificacao ? AlignmentType.LEFT : AlignmentType.RIGHT,
    children: [
      ...(identificacao ? [texto(identificacao, { size: 10, color: SUAVE }), new TextRun({ children: [new Tab()] })] : []),
      new TextRun({ children: ["Página ", PageNumber.CURRENT, " de ", PageNumber.TOTAL_PAGES], font: FONTE, size: 20 }),
    ],
  })],
});
const rodape = (r: Relatorio) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [texto(r.rodape, { size: 8, color: SUAVE })] })] });

const novoDocumento = (r: Relatorio, sections: ISectionOptions[]) => new Document({
  creator: "Sistema de Atestados",
  title: `${r.titulo}: ${r.lista}`,
  description: "Relatório emitido pela secretaria do Programa Jovem Aprendiz.",
  styles: { default: { document: { run: { font: FONTE, size: 24 } } } },
  sections,
});

export async function relatorioDocx(r: Relatorio): Promise<Uint8Array> {
  return new Uint8Array(await Packer.toBuffer(novoDocumento(r, [await secaoRelacao(r)])));
}

/** A relação, em folha deitada. */
async function secaoRelacao(r: Relatorio): Promise<ISectionOptions> {
  const larguraUtil = Math.round((29.7 - 3 - 2) * CM);
  const larguras = largurasDaTabela(r, await fontesDeMedida(), larguraUtil / 20, 10).map((l) => Math.round(l * 20));

  /** Célula da tabela. `junto`: não deixa a linha se separar da seguinte na virada da página. */
  const celula = (t: string, i: number, o: { negrito?: boolean; fundo?: string; junto?: boolean; dados?: boolean; semTopo?: boolean; semBase?: boolean } = {}) => {
    const c = r.colunas[i];
    const atencao = o.dados && c.alerta && pedeAtencao(t);
    return new TableCell({
      width: { size: larguras[i], type: WidthType.DXA },
      shading: o.fundo ? { type: ShadingType.CLEAR, fill: o.fundo, color: "auto" } : undefined,
      margins: { top: 60, bottom: 60, left: 80, right: 80 },
      verticalAlign: VerticalAlignTable.CENTER,
      borders: { top: o.semTopo ? SEM_BORDA : BORDA, bottom: o.semBase ? SEM_BORDA : BORDA, left: SEM_BORDA, right: SEM_BORDA },
      children: [new Paragraph({
        keepNext: o.junto,
        alignment: c.centro || c.barra ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [texto(t, { size: TAM_TABELA, bold: o.negrito || atencao, color: atencao ? ALERTA : undefined })],
      })],
    });
  };

  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));
  const linhaBloco = (t: string) => new TableRow({
    cantSplit: true,
    children: [new TableCell({
      columnSpan: r.colunas.length,
      shading: { type: ShadingType.CLEAR, fill: "CCDDEF", color: "auto" },
      margins: { top: 60, bottom: 60, left: 80, right: 80 },
      borders: { top: BORDA, bottom: BORDA, left: SEM_BORDA, right: SEM_BORDA },
      children: [new Paragraph({ keepNext: true, children: [texto(t, { size: 10, bold: true, color: "003262" })] })],
    })],
  });

  const SEM_BORDAS = { top: SEM_BORDA, bottom: SEM_BORDA, left: SEM_BORDA, right: SEM_BORDA };
  const larguraLogo = Math.round(3.8 * CM);
  const pxLogo = 120; // 3,2 cm
  const cabecalho = new Table({
    width: { size: larguraUtil, type: WidthType.DXA },
    columnWidths: [larguraLogo, larguraUtil - larguraLogo],
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({
      children: [
        new TableCell({
          width: { size: larguraLogo, type: WidthType.DXA }, borders: SEM_BORDAS, verticalAlign: VerticalAlignTable.CENTER, margins: { left: 0, right: 0 },
          children: [new Paragraph({ children: [new ImageRun({ type: "png", data: Buffer.from(LOGO_PNG_BASE64, "base64"), transformation: { width: pxLogo, height: Math.round(pxLogo * LOGO_PROPORCAO) }, altText: { name: "Logo", title: "Logo", description: "Fundação Pão dos Pobres" } })] })],
        }),
        new TableCell({
          width: { size: larguraUtil - larguraLogo, type: WidthType.DXA }, borders: SEM_BORDAS, verticalAlign: VerticalAlignTable.CENTER, margins: { left: 60, right: 0 },
          children: [
            new Paragraph({ children: [texto(`${INSTITUICAO} · ${SETOR}`, { size: 9, color: SUAVE })] }),
            new Paragraph({ spacing: { before: 40, after: 20 }, children: [texto(r.titulo, { bold: true, size: 16, color: "003262" })] }),
            new Paragraph({ children: [texto(r.lista)] }),
          ],
        }),
      ],
    })],
  });
  // Os números em quadros coloridos, separados por uma borda branca
  const VAO = { style: BorderStyle.SINGLE, size: 36, color: "FFFFFF" };
  const larguraQuadro = Math.floor(larguraUtil / r.numeros.length);
  const quadros = new Table({
    width: { size: larguraQuadro * r.numeros.length, type: WidthType.DXA },
    columnWidths: r.numeros.map(() => larguraQuadro),
    layout: TableLayoutType.FIXED,
    rows: [new TableRow({
      children: r.numeros.map((n, i) => {
        const atencao = n.alerta && n.valor > 0;
        return new TableCell({
          width: { size: larguraQuadro, type: WidthType.DXA },
          shading: { type: ShadingType.CLEAR, fill: atencao ? "FBE6E4" : "E3EEF7", color: "auto" },
          margins: { top: 60, bottom: 60 },
          borders: { top: SEM_BORDA, bottom: SEM_BORDA, left: i ? VAO : SEM_BORDA, right: i < r.numeros.length - 1 ? VAO : SEM_BORDA },
          children: [
            new Paragraph({ alignment: AlignmentType.CENTER, children: [texto(String(n.valor), { bold: true, size: 18, color: atencao ? ALERTA : "003262" })] }),
            new Paragraph({ alignment: AlignmentType.CENTER, children: [texto(n.rotulo, { size: 9 })] }),
          ],
        });
      }),
    })],
  });
  const respiro = (pontos: number) => new Paragraph({ spacing: { line: pontos * 20, lineRule: LineRuleType.EXACT }, children: [] });

  const grupo = grupos(r.linhas);
  const ultima = r.linhas.length - 1;
  return {
    properties: {
      titlePage: true,
      page: {
        size: { orientation: PageOrientation.LANDSCAPE, width: 21 * CM, height: 29.7 * CM }, // em paisagem a biblioteca troca largura e altura
        margin: MARGENS,
      },
    },
    headers: { first: topoDaPagina(), default: topoDaPagina(`${r.titulo} · ${r.lista}`) },
    footers: { first: rodape(r), default: rodape(r) },
    children: [
      cabecalho,
      respiro(8),
      quadros,
      new Paragraph({
        spacing: { before: 120, after: 100 },
        children: r.detalhes.flatMap((d, i) => [texto(`${i ? "  " : ""}${d.rotulo}: `, { size: 10, bold: true }), texto(`${d.texto}.`, { size: 10 })]),
      }),
      new Table({
        width: { size: larguraUtil, type: WidthType.DXA },
        columnWidths: larguras,
        layout: TableLayoutType.FIXED,
        rows: [
          new TableRow({ tableHeader: true, cantSplit: true, children: r.colunas.map((c, i) => celula(c.titulo, i, { negrito: true, fundo: "E3EEF7", junto: true })) }),
          ...(r.linhas.length
            ? r.linhas.flatMap((l, k) => [
              ...(blocoEm.has(k) ? [linhaBloco(blocoEm.get(k)!)] : []),
              // A última linha fica junto do total e da fonte
              new TableRow({ cantSplit: true, children: l.map((t, i) => celula(t, i, { dados: true, fundo: grupo[k] % 2 ? "F6FAFD" : undefined, junto: k === ultima, semTopo: r.agrupado && !l[0] && i < 3, semBase: r.agrupado && r.linhas[k + 1]?.[0] === "" && i < 3 })) }),
            ])
            : [new TableRow({ children: [new TableCell({ columnSpan: r.colunas.length, margins: { top: 160, bottom: 160 }, borders: { top: BORDA, bottom: BORDA, left: SEM_BORDA, right: SEM_BORDA }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [texto(r.vazio ?? SEM_LINHAS, { size: 11 })] })] })] })]),
          ...(r.total && r.linhas.length ? [new TableRow({ cantSplit: true, children: r.total.map((t, i) => celula(t, i, { negrito: true, fundo: "CCDDEF", junto: true })) })] : []),
        ],
      }),
      new Paragraph({ keepNext: r.notas.length > 0, spacing: { before: 80, after: 40 }, children: [texto(r.fonte, { size: 10 })] }),
      ...r.notas.map((n, i) => new Paragraph({ keepNext: i < r.notas.length - 1, children: [texto(n, { size: 9, color: SUAVE })] })),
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
    const alturaMax = (anexos.length > 1 ? 14 : 15.5) * PX_POR_CM;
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
      headers: { default: topoDaPagina() },
      footers: { default: rodape(r) },
      children: filhos,
    };
  });
  return new Uint8Array(await Packer.toBuffer(novoDocumento(r, [await secaoRelacao(r), ...folhas])));
}
