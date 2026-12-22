import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import { RESPONSAVEL, dataPorExtenso, montarFolha, quandoAssinou, type Assinatura, type Declaracao } from "@/lib/declaracao";
import { formatarCpf } from "@/lib/regras";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { quebrar, winAnsi } from "./medidas";

const CM = 72 / 2.54;
const MARINHO = rgb(0, 0.196, 0.384), TINTA = rgb(0.106, 0.165, 0.239), SUAVE = rgb(0.357, 0.42, 0.502);
const LINHA = rgb(0.84, 0.88, 0.92), FUNDO = rgb(0.965, 0.98, 0.992), TOPO = rgb(0.89, 0.933, 0.969);

/**
 * Folha A4 em pé, margens ABNT (3 cm em cima e à esquerda, 2 cm embaixo e à direita), sempre nas cores da Fundação.
 * O quadro de conferência aparece em todas as folhas: uma lista longa de faltas pode passar de uma.
 */
export async function declaracaoPdf(d: Declaracao, { codigo, emitidaEm, assinatura, site }: { codigo: string; emitidaEm: string; assinatura: Assinatura | null; site: string }): Promise<Uint8Array> {
  const folha = montarFolha(d);
  const doc = await PDFDocument.create();
  doc.setTitle(`${folha.titulo}: ${d.dados.nome}`);
  doc.setAuthor("Fundação Pão dos Pobres");
  doc.setCreator("Sistema de Atestados");
  const normal = await doc.embedFont(StandardFonts.TimesRoman), negrito = await doc.embedFont(StandardFonts.TimesRomanBold);
  const L = 21 * CM, A = 29.7 * CM, x0 = 3 * CM, x1 = L - 2 * CM, larg = x1 - x0;
  const lado = 2.7 * CM, base = 2 * CM, chao = base + lado + 14; // o texto fica acima do quadro de conferência
  let p = doc.addPage([L, A]);
  const escrever = (t: string, x: number, yy: number, size = 12, font: PDFFont = normal, color = TINTA) => p.drawText(winAnsi(t), { x, y: yy, size, font, color });
  const centro = (t: string, yy: number, size: number, font: PDFFont, color = TINTA) => escrever(t, x0 + (larg - font.widthOfTextAtSize(winAnsi(t), size)) / 2, yy, size, font, color);
  const risco = (yy: number, de = x0, ate = x1, thickness = 0.6, color = LINHA) => p.drawLine({ start: { x: de, y: yy }, end: { x: ate, y: yy }, thickness, color });

  const logo = await doc.embedPng(Buffer.from(LOGO_PNG_BASE64, "base64"));
  const lw = 4.6 * CM, lh = lw * LOGO_PROPORCAO;
  let y = A - 2.2 * CM - lh;
  p.drawImage(logo, { x: x0 + (larg - lw) / 2, y, width: lw, height: lh });
  centro("Programa Jovem Aprendiz · Secretaria", (y -= 20), 11, normal, SUAVE);
  centro(folha.titulo.toLocaleUpperCase("pt-BR"), (y -= folha.tabela ? 44 : 58), 16, negrito, MARINHO);

  y -= folha.tabela ? 36 : 46;
  for (const l of quebrar(`Declaramos, para os devidos fins, que ${d.dados.nome}, CPF ${formatarCpf(d.dados.cpf)}, ${folha.frase}`, normal, 12, larg)) {
    escrever(l, x0, y);
    y -= 18;
  }

  y -= 8;
  const linhas = folha.linhas.map(([rotulo, texto]) => ({ rotulo, textos: quebrar(texto, negrito, 12, larg - 140) }));
  const alturas = linhas.map((l) => l.textos.length * 16 + 12);
  const altura = alturas.reduce((s, a) => s + a, 0);
  p.drawRectangle({ x: x0, y: y - altura, width: larg, height: altura, color: FUNDO, borderColor: LINHA, borderWidth: 0.8 });
  linhas.forEach((l, i) => {
    if (i) risco(y);
    escrever(l.rotulo, x0 + 14, y - 18, 12, normal, SUAVE);
    l.textos.forEach((t, k) => escrever(t, x0 + 126, y - 18 - k * 16, 12, negrito));
    y -= alturas[i];
  });

  const continuar = () => {
    p = doc.addPage([L, A]);
    y = A - 3 * CM;
    escrever(quebrar(`${folha.titulo} · ${d.dados.nome} (continuação)`, normal, 11, larg)[0], x0, y, 11, normal, SUAVE);
    y -= 22;
  };
  if (folha.tabela) {
    const xs = [x0 + 14, x0 + larg * 0.52, x0 + larg * 0.66], ALT = 20;
    const topo = () => {
      p.drawRectangle({ x: x0, y: y - ALT, width: larg, height: ALT, color: TOPO });
      folha.tabela!.colunas.forEach((t, i) => escrever(t, xs[i], y - 14, 11, negrito, MARINHO));
      y -= ALT;
    };
    y -= 18;
    topo();
    for (const l of folha.tabela.linhas) {
      if (y - ALT < chao + 14) { continuar(); topo(); }
      l.forEach((t, i) => escrever(t, xs[i], y - 14, 11));
      y -= ALT;
      risco(y);
    }
    const nota = quebrar(folha.tabela.nota, normal, 10, larg);
    if (y - nota.length * 13 - 10 < chao + 14) continuar();
    y -= 4;
    for (const t of nota) escrever(t, x0, (y -= 13), 10, normal, SUAVE);
  }

  // Data e assinatura ficam sempre juntas
  if (y - 130 < chao) continuar();
  escrever(`Porto Alegre, ${dataPorExtenso(emitidaEm)}.`, x0, (y -= 36));
  if (assinatura) {
    const alto = 74, w = 300;
    y -= (folha.tabela ? 20 : 36) + alto;
    p.drawRectangle({ x: x0 + (larg - w) / 2, y, width: w, height: alto, color: FUNDO, borderColor: MARINHO, borderWidth: 0.8 });
    centro("Assinado eletronicamente por", y + 57, 10, normal, SUAVE);
    centro(quebrar(assinatura.nome, negrito, 13, w - 24)[0], y + 40, 13, negrito, MARINHO);
    centro(quebrar(assinatura.cargo, normal, 11, w - 24)[0], y + 25, 11, normal);
    centro(`em ${quandoAssinou(assinatura.em)} (horário de Brasília)`, y + 10, 10, normal, SUAVE);
  } else {
    y -= folha.tabela ? 62 : 78;
    risco(y, x0 + larg / 2 - 115, x0 + larg / 2 + 115, 0.8, TINTA);
    centro(RESPONSAVEL.nome, y - 16, 12, negrito);
    centro(RESPONSAVEL.cargo, y - 30, 11, normal);
  }

  // Conferência: o QR leva à página que mostra os mesmos dados
  const { modules } = QRCode.create(`${site}/conferir?codigo=${codigo}`, { errorCorrectionLevel: "M" });
  const m = lado / modules.size, xt = x0 + lado + 16;
  const paginas = doc.getPages();
  for (const [n, pagina] of paginas.entries()) {
    p = pagina;
    if (paginas.length > 1) {
      const t = `Página ${n + 1} de ${paginas.length}`;
      escrever(t, x1 - normal.widthOfTextAtSize(winAnsi(t), 10), A - 2 * CM, 10);
    }
    risco(chao);
    for (let i = 0; i < modules.size; i++) for (let j = 0; j < modules.size; j++) {
      // Um fio a mais em cada quadrado, para não aparecer risco branco entre eles
      if (modules.get(i, j)) p.drawRectangle({ x: x0 + j * m, y: base + lado - (i + 1) * m, width: m + 0.15, height: m + 0.15, color: MARINHO });
    }
    let yt = base + lado - 14;
    escrever("Confira se esta declaração é verdadeira", xt, yt, 11, negrito, MARINHO);
    for (const t of quebrar(`Aponte a câmera do celular para o código ao lado ou abra ${site.replace(/^https?:\/\//, "")}/conferir e digite:`, normal, 10, x1 - xt)) escrever(t, xt, (yt -= 14), 10);
    escrever(codigo, xt, yt - 21, 14, negrito);
  }
  return doc.save();
}
