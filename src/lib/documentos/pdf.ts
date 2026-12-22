import "server-only";
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, semTravessao, tituloDoAnexo, type Relatorio } from "./relatorio";
import type { EnvioComAnexos } from "./anexos";

const CM = 72 / 2.54;
const MARINHO = rgb(0, 0.196, 0.384);
const TINTA = rgb(0.106, 0.165, 0.239);
const LINHA = rgb(0.84, 0.88, 0.92);
const CABECALHO = rgb(0.89, 0.933, 0.969);
const BLOCO = rgb(0.80, 0.87, 0.94);

// Margens ABNT: 3 cm em cima e à esquerda, 2 cm embaixo e à direita
const PAISAGEM: [number, number] = [29.7 * CM, 21 * CM];
const RETRATO: [number, number] = [21 * CM, 29.7 * CM];
const M = { cima: 3 * CM, esquerda: 3 * CM, baixo: 2 * CM, direita: 2 * CM };

type Fontes = { normal: PDFFont; negrito: PDFFont };

/** As fontes padrão do PDF usam WinAnsi: troca o que não existe nela, para nunca quebrar a geração. */
const winAnsi = (t: string) =>
  semTravessao(t).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E -ÿ]/g, "?");

function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split("\n").map(winAnsi)) {
    let atual = "";
    for (const palavra of paragrafo.split(" ")) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (fonte.widthOfTextAtSize(tentativa, tamanho) <= largura || !atual) atual = tentativa;
      else { linhas.push(atual); atual = palavra; }
      // Palavra maior que a coluna: corta em pedaços
      while (fonte.widthOfTextAtSize(atual, tamanho) > largura && atual.length > 1) {
        let n = atual.length - 1;
        while (n > 1 && fonte.widthOfTextAtSize(atual.slice(0, n), tamanho) > largura) n--;
        linhas.push(atual.slice(0, n));
        atual = atual.slice(n);
      }
    }
    linhas.push(atual);
  }
  return linhas;
}

function numerar(doc: PDFDocument, f: Fontes) {
  // Numeração no canto superior direito, a 2 cm das bordas (a capa também conta, como manda a ABNT)
  doc.getPages().forEach((p, i) => {
    const { width, height } = p.getSize();
    const t = String(i + 1);
    p.drawText(t, { x: width - 2 * CM - f.normal.widthOfTextAtSize(t, 10), y: height - 2 * CM, size: 10, font: f.normal, color: TINTA });
  });
}

async function cabecalho(doc: PDFDocument, p: PDFPage, f: Fontes, r: Relatorio): Promise<number> {
  const { width, height } = p.getSize();
  const logo = await doc.embedPng(Buffer.from(LOGO_PNG_BASE64, "base64"));
  const larguraLogo = 3.2 * CM;
  let y = height - M.cima;
  p.drawImage(logo, { x: (width - larguraLogo) / 2, y: y - larguraLogo * LOGO_PROPORCAO, width: larguraLogo, height: larguraLogo * LOGO_PROPORCAO });
  y -= larguraLogo * LOGO_PROPORCAO + 14;
  const centro = (t: string, fonte: PDFFont, tam: number) => {
    const s = winAnsi(t);
    p.drawText(s, { x: (width - fonte.widthOfTextAtSize(s, tam)) / 2, y, size: tam, font: fonte, color: MARINHO });
    y -= tam * 1.5;
  };
  centro(INSTITUICAO, f.negrito, 12);
  centro(SETOR, f.normal, 12);
  y -= 6;
  centro(r.titulo, f.negrito, 12);
  y -= 4;
  const largura = width - M.esquerda - M.direita;
  for (const d of r.detalhes) {
    for (const l of quebrar(d, f.normal, 12, largura)) {
      p.drawText(l, { x: M.esquerda, y, size: 12, font: f.normal, color: TINTA });
      y -= 18; // entrelinha 1,5
    }
  }
  return y - 6;
}

/** Tabela com quebra de linha nas células e o cabeçalho repetido em cada página. */
async function tabela(doc: PDFDocument, f: Fontes, r: Relatorio, primeira: PDFPage, yInicial: number) {
  const [w, h] = PAISAGEM;
  const largura = w - M.esquerda - M.direita;
  const somaPesos = r.colunas.reduce((s, c) => s + c.peso, 0);
  const larguras = r.colunas.map((c) => (c.peso / somaPesos) * largura);
  const TAM = 9, ALT = TAM * 1.25, PAD = 3;
  let p = primeira, y = yInicial;

  const linhaTabela = (celulas: string[], fonte: PDFFont, fundo?: typeof CABECALHO) => {
    const quebras = celulas.map((c, i) => quebrar(c, fonte, TAM, larguras[i] - 2 * PAD));
    const altura = Math.max(...quebras.map((q) => q.length)) * ALT + 2 * PAD;
    return { quebras, altura, fonte, fundo };
  };
  const desenhar = (l: ReturnType<typeof linhaTabela>) => {
    let x = M.esquerda;
    if (l.fundo) p.drawRectangle({ x, y: y - l.altura, width: largura, height: l.altura, color: l.fundo });
    l.quebras.forEach((linhas, i) => {
      linhas.forEach((t, k) => {
        const tx = r.colunas[i].direita ? x + larguras[i] - PAD - l.fonte.widthOfTextAtSize(t, TAM) : x + PAD;
        p.drawText(t, { x: tx, y: y - PAD - TAM - k * ALT + 2, size: TAM, font: l.fonte, color: TINTA });
      });
      x += larguras[i];
    });
    p.drawLine({ start: { x: M.esquerda, y: y - l.altura }, end: { x: M.esquerda + largura, y: y - l.altura }, thickness: 0.6, color: LINHA });
    y -= l.altura;
  };
  const topo = linhaTabela(r.colunas.map((c) => c.titulo), f.negrito, CABECALHO);
  desenhar(topo);
  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));
  for (const [i, celulas] of r.linhas.entries()) {
    const l = linhaTabela(celulas, f.normal);
    const titulo = blocoEm.get(i);
    const alturaBloco = titulo ? TAM * 1.25 + 2 * PAD + 4 : 0;
    if (y - l.altura - alturaBloco < M.baixo + 30) {
      p = doc.addPage(PAISAGEM);
      y = h - M.cima;
      desenhar(topo);
    }
    if (titulo) {
      // Linha da empresa, de ponta a ponta da tabela
      p.drawRectangle({ x: M.esquerda, y: y - alturaBloco, width: largura, height: alturaBloco, color: BLOCO });
      p.drawText(winAnsi(titulo), { x: M.esquerda + PAD, y: y - alturaBloco + PAD + 3, size: TAM + 1, font: f.negrito, color: MARINHO });
      y -= alturaBloco;
    }
    desenhar(l);
  }
  if (!r.linhas.length) {
    p.drawText(winAnsi(r.vazio ?? SEM_LINHAS), { x: M.esquerda + PAD, y: y - 14, size: 10, font: f.normal, color: TINTA });
    y -= 20;
  }
  if (r.total) {
    const l = linhaTabela(r.total, f.negrito, BLOCO);
    if (y - l.altura < M.baixo + 30) { p = doc.addPage(PAISAGEM); y = h - M.cima; desenhar(topo); }
    desenhar(l);
  }
  if (y < M.baixo + 20) { p = doc.addPage(PAISAGEM); y = h - M.cima; }
  p.drawText(winAnsi(r.fonte), { x: M.esquerda, y: y - 14, size: 10, font: f.normal, color: TINTA });
}

async function novoDocumento(r: Relatorio) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${r.titulo}: ${r.lista}`);
  doc.setAuthor("Fundação Pão dos Pobres");
  doc.setCreator("Sistema de Atestados");
  const f = { normal: await doc.embedFont(StandardFonts.TimesRoman), negrito: await doc.embedFont(StandardFonts.TimesRomanBold) };
  const p = doc.addPage(PAISAGEM);
  await tabela(doc, f, r, p, await cabecalho(doc, p, f, r));
  return { doc, f };
}

export async function relatorioPdf(r: Relatorio): Promise<Uint8Array> {
  const { doc, f } = await novoDocumento(r);
  numerar(doc, f);
  return doc.save();
}

/**
 * Relatório + os próprios documentos, um depois do outro, para mandar à empresa num arquivo só.
 * Cada documento começa numa página com o número da lista, o nome e os dados do envio.
 * Fotos ocupam uma página A4 em pé; PDFs entram com as próprias páginas.
 */
export async function dossiePdf(r: Relatorio, itens: EnvioComAnexos[]): Promise<Uint8Array> {
  const { doc, f } = await novoDocumento(r);
  const [w, h] = RETRATO;
  const larguraUtil = w - M.esquerda - M.direita;

  /** Página em pé com o título e a ficha do envio; devolve onde o conteúdo pode começar. */
  const paginaComFicha = (titulo: string, ficha: string) => {
    const p = doc.addPage(RETRATO);
    let y = h - M.cima;
    for (const t of quebrar(titulo, f.negrito, 12, larguraUtil)) {
      p.drawText(t, { x: M.esquerda, y, size: 12, font: f.negrito, color: MARINHO });
      y -= 16;
    }
    for (const t of quebrar(ficha, f.normal, 9, larguraUtil)) {
      p.drawText(t, { x: M.esquerda, y, size: 9, font: f.normal, color: TINTA });
      y -= 12;
    }
    p.drawLine({ start: { x: M.esquerda, y: y + 4 }, end: { x: w - M.direita, y: y + 4 }, thickness: 0.6, color: LINHA });
    return { p, y: y - 6 };
  };

  for (const [i, { envio, anexos }] of itens.entries()) {
    const titulo = tituloDoAnexo(envio, i);
    const ficha = fichaDoEnvio(envio, i).filter(([t]) => !["Aprendiz", "Documento", "Período"].includes(t)).map(([t, v]) => `${t}: ${v}`).join(". ") + ".";
    if (!anexos.length) {
      const { p, y } = paginaComFicha(titulo, ficha);
      p.drawText("Arquivo apagado pela política de retenção.", { x: M.esquerda, y: y - 12, size: 12, font: f.normal, color: TINTA });
      continue;
    }
    for (const [n, a] of anexos.entries()) {
      const tituloArq = anexos.length > 1 ? `${titulo} (arquivo ${n + 1} de ${anexos.length})` : titulo;
      if (a.mime === "application/pdf") {
        try {
          const origem = await PDFDocument.load(a.original, { ignoreEncryption: true });
          paginaComFicha(tituloArq, `${ficha} O documento enviado em PDF vem a seguir, com ${origem.getPageCount()} ${origem.getPageCount() === 1 ? "página" : "páginas"}.`);
          for (const pg of await doc.copyPages(origem, origem.getPageIndices())) doc.addPage(pg);
          continue;
        } catch {
          /* cai na página de aviso abaixo */
        }
      }
      const { p, y } = paginaComFicha(tituloArq, ficha);
      const imagem = a.imagens[0] ? await doc.embedJpg(a.imagens[0].bytes).catch(() => null) : null;
      if (imagem) {
        const alturaUtil = y - M.baixo;
        const escala = Math.min(larguraUtil / imagem.width, alturaUtil / imagem.height);
        const iw = imagem.width * escala, ih = imagem.height * escala;
        p.drawImage(imagem, { x: M.esquerda + (larguraUtil - iw) / 2, y: y - ih, width: iw, height: ih });
      } else {
        const aviso = `Este formato não pode ser mostrado no PDF. O arquivo original está no pacote do Excel ou do Word completo, em ${a.caminho}.`;
        quebrar(aviso, f.normal, 12, larguraUtil).forEach((t, k) => p.drawText(t, { x: M.esquerda, y: y - 12 - k * 18, size: 12, font: f.normal, color: TINTA }));
      }
    }
  }
  numerar(doc, f);
  return doc.save();
}
