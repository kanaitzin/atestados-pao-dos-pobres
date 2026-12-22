import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import { dataPorExtenso, linhasDaDeclaracao, type DadosDeclaracao } from "@/lib/declaracao";
import { formatarCpf } from "@/lib/regras";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { quebrar, winAnsi } from "./medidas";

const CM = 72 / 2.54;
const MARINHO = rgb(0, 0.196, 0.384), TINTA = rgb(0.106, 0.165, 0.239), SUAVE = rgb(0.357, 0.42, 0.502);
const LINHA = rgb(0.84, 0.88, 0.92), FUNDO = rgb(0.965, 0.98, 0.992);

/** Uma folha A4 em pé, margens ABNT (3 cm em cima e à esquerda, 2 cm embaixo e à direita), sempre nas cores da Fundação. */
export async function declaracaoPdf(d: DadosDeclaracao, { codigo, emitidaEm, site }: { codigo: string; emitidaEm: string; site: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Declaração de matrícula: ${d.nome}`);
  doc.setAuthor("Fundação Pão dos Pobres");
  doc.setCreator("Sistema de Atestados");
  const normal = await doc.embedFont(StandardFonts.TimesRoman), negrito = await doc.embedFont(StandardFonts.TimesRomanBold);
  const L = 21 * CM, A = 29.7 * CM, x0 = 3 * CM, x1 = L - 2 * CM, larg = x1 - x0;
  const p = doc.addPage([L, A]);
  const centro = (t: string, y: number, size: number, font: PDFFont, color = TINTA) => p.drawText(winAnsi(t), { x: x0 + (larg - font.widthOfTextAtSize(winAnsi(t), size)) / 2, y, size, font, color });

  const logo = await doc.embedPng(Buffer.from(LOGO_PNG_BASE64, "base64"));
  const lw = 4.6 * CM, lh = lw * LOGO_PROPORCAO;
  let y = A - 2.2 * CM - lh;
  p.drawImage(logo, { x: x0 + (larg - lw) / 2, y, width: lw, height: lh });
  centro("Programa Jovem Aprendiz · Secretaria", (y -= 20), 11, normal, SUAVE);
  centro("DECLARAÇÃO DE MATRÍCULA", (y -= 58), 16, negrito, MARINHO);

  y -= 46;
  for (const l of quebrar(`Declaramos, para os devidos fins, que ${d.nome}, CPF ${formatarCpf(d.cpf)}, tem matrícula ativa no Programa Jovem Aprendiz da Fundação Pão dos Pobres, conforme os dados abaixo.`, normal, 12, larg)) {
    p.drawText(l, { x: x0, y, size: 12, font: normal, color: TINTA });
    y -= 18;
  }

  y -= 8;
  const linhas = linhasDaDeclaracao(d).map(([rotulo, texto]) => ({ rotulo, textos: quebrar(texto, negrito, 12, larg - 140) }));
  const alturas = linhas.map((l) => l.textos.length * 16 + 12);
  const altura = alturas.reduce((s, a) => s + a, 0);
  p.drawRectangle({ x: x0, y: y - altura, width: larg, height: altura, color: FUNDO, borderColor: LINHA, borderWidth: 0.8 });
  linhas.forEach((l, i) => {
    if (i) p.drawLine({ start: { x: x0, y }, end: { x: x1, y }, thickness: 0.6, color: LINHA });
    p.drawText(winAnsi(l.rotulo), { x: x0 + 14, y: y - 18, size: 12, font: normal, color: SUAVE });
    l.textos.forEach((t, k) => p.drawText(t, { x: x0 + 126, y: y - 18 - k * 16, size: 12, font: negrito, color: TINTA }));
    y -= alturas[i];
  });

  p.drawText(winAnsi(`Porto Alegre, ${dataPorExtenso(emitidaEm)}.`), { x: x0, y: (y -= 36), size: 12, font: normal, color: TINTA });
  y -= 78;
  p.drawLine({ start: { x: x0 + larg / 2 - 115, y }, end: { x: x0 + larg / 2 + 115, y }, thickness: 0.8, color: TINTA });
  centro("Secretaria do Programa Jovem Aprendiz", y - 16, 11, normal);

  // Conferência: o QR leva à página que mostra os mesmos dados
  const pagina = `${site}/conferir?codigo=${codigo}`;
  const { modules } = QRCode.create(pagina, { errorCorrectionLevel: "M" });
  const lado = 2.7 * CM, m = lado / modules.size, base = 2 * CM;
  p.drawLine({ start: { x: x0, y: base + lado + 14 }, end: { x: x1, y: base + lado + 14 }, thickness: 0.6, color: LINHA });
  for (let i = 0; i < modules.size; i++) for (let j = 0; j < modules.size; j++) {
    // Um fio a mais em cada quadrado, para não aparecer risco branco entre eles
    if (modules.get(i, j)) p.drawRectangle({ x: x0 + j * m, y: base + lado - (i + 1) * m, width: m + 0.15, height: m + 0.15, color: MARINHO });
  }
  const xt = x0 + lado + 16;
  let yt = base + lado - 14;
  p.drawText(winAnsi("Confira se esta declaração é verdadeira"), { x: xt, y: yt, size: 11, font: negrito, color: MARINHO });
  for (const t of quebrar(`Aponte a câmera do celular para o código ao lado ou abra ${site.replace(/^https?:\/\//, "")}/conferir e digite:`, normal, 10, x1 - xt)) p.drawText(t, { x: xt, y: (yt -= 14), size: 10, font: normal, color: TINTA });
  p.drawText(codigo, { x: xt, y: yt - 21, size: 14, font: negrito, color: TINTA });
  return doc.save();
}
