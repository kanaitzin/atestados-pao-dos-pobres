import "server-only";
import { PDFDocument, type PDFFont, type PDFPage, StandardFonts, rgb } from "pdf-lib";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { TAM_TABELA, grupos, largurasDaTabela, quebrar, winAnsi, type Fontes } from "./medidas";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, pedeAtencao, tituloDoAnexo, type Relatorio } from "./relatorio";
import type { EnvioComAnexos } from "./anexos";

const CM = 72 / 2.54;
const MARINHO = rgb(0, 0.196, 0.384);
const TINTA = rgb(0.106, 0.165, 0.239);
const LINHA = rgb(0.84, 0.88, 0.92);
const CABECALHO = rgb(0.89, 0.933, 0.969);
const BLOCO = rgb(0.80, 0.87, 0.94);
const ZEBRA = rgb(0.965, 0.98, 0.992);
const AZUL = rgb(0, 0.349, 0.576);
const SUAVE = rgb(0.357, 0.42, 0.502);
const ALERTA = rgb(0.659, 0.137, 0.106);
const ALERTA_FUNDO = rgb(0.984, 0.902, 0.894);

// Margens ABNT: 3 cm em cima e à esquerda, 2 cm embaixo e à direita
const PAISAGEM: [number, number] = [29.7 * CM, 21 * CM];
const RETRATO: [number, number] = [21 * CM, 29.7 * CM];
const M = { cima: 3 * CM, esquerda: 3 * CM, baixo: 2 * CM, direita: 2 * CM };

/** Número da página no canto superior direito, a 2 cm da borda (a primeira também conta), e o aviso embaixo. */
function numerar(doc: PDFDocument, f: Fontes, r: Relatorio, nossas: Set<PDFPage>) {
  const paginas = doc.getPages();
  paginas.forEach((p, i) => {
    const { width, height } = p.getSize();
    const t = `Página ${i + 1} de ${paginas.length}`;
    p.drawText(t, { x: width - M.direita - f.normal.widthOfTextAtSize(t, 10), y: height - 2 * CM, size: 10, font: f.normal, color: TINTA });
    if (!nossas.has(p)) return; // folha do próprio documento enviado
    const aviso = winAnsi(r.rodape);
    p.drawText(aviso, { x: (width - f.normal.widthOfTextAtSize(aviso, 8)) / 2, y: 1.1 * CM, size: 8, font: f.normal, color: SUAVE });
  });
}

/** Logo ao lado do título, os números em destaque e, embaixo, filtros, ordem e quem emitiu. */
async function cabecalho(doc: PDFDocument, p: PDFPage, f: Fontes, r: Relatorio): Promise<number> {
  const { width, height } = p.getSize();
  const largura = width - M.esquerda - M.direita;
  const logo = await doc.embedPng(Buffer.from(LOGO_PNG_BASE64, "base64"));
  const larguraLogo = 3.2 * CM, alturaLogo = larguraLogo * LOGO_PROPORCAO;
  const topo = height - M.cima + 8;
  p.drawImage(logo, { x: M.esquerda, y: topo - alturaLogo, width: larguraLogo, height: alturaLogo });

  const x = M.esquerda + larguraLogo + 16;
  let y = topo - 9;
  p.drawText(winAnsi(`${INSTITUICAO} · ${SETOR}`), { x, y, size: 9, font: f.normal, color: SUAVE });
  y -= 20;
  p.drawText(winAnsi(r.titulo), { x, y, size: 16, font: f.negrito, color: MARINHO });
  for (const l of quebrar(r.lista, f.normal, 12, largura - larguraLogo - 16)) {
    y -= 16;
    p.drawText(l, { x, y, size: 12, font: f.normal, color: TINTA });
  }
  y = Math.min(y - 14, topo - alturaLogo - 10);

  const vao = 8, larg = (largura - vao * (r.numeros.length - 1)) / r.numeros.length, alt = 40;
  r.numeros.forEach((n, i) => {
    const atencao = n.alerta && n.valor > 0;
    const x0 = M.esquerda + i * (larg + vao);
    const centro = (t: string, fonte: PDFFont, tam: number, yy: number, color: typeof TINTA) =>
      p.drawText(t, { x: x0 + (larg - fonte.widthOfTextAtSize(t, tam)) / 2, y: yy, size: tam, font: fonte, color });
    p.drawRectangle({ x: x0, y: y - alt, width: larg, height: alt, color: atencao ? ALERTA_FUNDO : CABECALHO });
    centro(String(n.valor), f.negrito, 18, y - 20, atencao ? ALERTA : MARINHO);
    centro(winAnsi(n.rotulo), f.normal, 9, y - 33, TINTA);
  });
  y -= alt + 15;

  // Um ao lado do outro enquanto cabem; o que não cabe desce inteiro
  let xd = M.esquerda;
  for (const d of r.detalhes) {
    const rotulo = winAnsi(`${d.rotulo}: `), largRotulo = f.negrito.widthOfTextAtSize(rotulo, 10);
    const [inicio, ...resto] = quebrar(`${d.texto}.`, f.normal, 10, largura - largRotulo);
    const larg = largRotulo + f.normal.widthOfTextAtSize(inicio, 10);
    if (xd > M.esquerda && (resto.length || xd + larg > M.esquerda + largura)) { xd = M.esquerda; y -= 13; }
    p.drawText(rotulo, { x: xd, y, size: 10, font: f.negrito, color: TINTA });
    p.drawText(inicio, { x: xd + largRotulo, y, size: 10, font: f.normal, color: TINTA });
    xd += larg + 14;
    for (const l of resto) { y -= 13; p.drawText(l, { x: M.esquerda + largRotulo, y, size: 10, font: f.normal, color: TINTA }); xd = M.esquerda + largura; }
  }
  y -= 13;
  return y + 3;
}

/**
 * Tabela com quebra de linha nas células e o cabeçalho repetido em cada página.
 * A última linha, o total, a fonte e as notas ficam sempre juntos: nunca sobra um total sozinho numa folha.
 */
function tabela(doc: PDFDocument, f: Fontes, r: Relatorio, primeira: PDFPage, yInicial: number) {
  const [w, h] = PAISAGEM;
  const largura = w - M.esquerda - M.direita;
  const TAM = TAM_TABELA, ALT = TAM * 1.25, PAD = 4;
  const larguras = largurasDaTabela(r, f, largura, 2 * PAD);
  const xs = larguras.map((_, i) => M.esquerda + larguras.slice(0, i).reduce((s, l) => s + l, 0));
  const maximos = r.colunas.map((c, i) => (c.barra ? Math.max(1, ...r.linhas.map((l) => Number(l[i]))) : 0));
  const grupo = grupos(r.linhas);
  let p = primeira, y = yInicial;

  type Linha = { quebras: string[][]; altura: number; negrito?: boolean; fundo?: typeof CABECALHO; valores: string[]; dados?: boolean };
  const montar = (valores: string[], opcoes: Partial<Linha> = {}): Linha => {
    const quebras = valores.map((c, i) => quebrar(c, opcoes.negrito || r.colunas[i].alerta ? f.negrito : f.normal, TAM, larguras[i] - 2 * PAD + 0.5));
    return { quebras, altura: Math.max(...quebras.map((q) => q.length)) * ALT + 2 * PAD, valores, ...opcoes };
  };
  const desenhar = (l: Linha, riscoDe = 0) => {
    if (l.fundo) p.drawRectangle({ x: M.esquerda, y: y - l.altura, width: largura, height: l.altura, color: l.fundo });
    l.quebras.forEach((textos, i) => {
      const c = r.colunas[i];
      const atencao = l.dados && c.alerta && pedeAtencao(l.valores[i]);
      const fonte = l.negrito || atencao ? f.negrito : f.normal;
      const alto = (l.altura - textos.length * ALT) / 2; // no meio da linha
      // Com barra: o número fica à esquerda, e a barra ao lado dele
      const faixa = c.barra ? 26 : larguras[i];
      textos.forEach((t, k) => {
        const x = c.centro || (c.barra && l.dados) || (c.barra && l.valores === r.total) ? xs[i] + (faixa - fonte.widthOfTextAtSize(t, TAM)) / 2 : xs[i] + PAD;
        p.drawText(t, { x, y: y - alto - TAM - k * ALT + 1.5, size: TAM, font: fonte, color: atencao ? ALERTA : TINTA });
      });
      if (c.barra && l.dados && Number(l.valores[i]) > 0) {
        p.drawRectangle({ x: xs[i] + faixa + 2, y: y - l.altura / 2 - 3.5, width: ((larguras[i] - faixa - 2 - PAD) * Number(l.valores[i])) / maximos[i], height: 7, color: AZUL });
      }
    });
    p.drawLine({ start: { x: xs[riscoDe], y: y - l.altura }, end: { x: M.esquerda + largura, y: y - l.altura }, thickness: 0.6, color: LINHA });
    y -= l.altura;
  };
  const topo = montar(r.colunas.map((c) => c.titulo), { negrito: true, fundo: CABECALHO });
  const virar = () => {
    p = doc.addPage(PAISAGEM);
    // De que relatório é esta folha, na mesma linha do número da página
    const [dizer] = quebrar(`${r.titulo} · ${r.lista}`, f.normal, 10, largura - 90);
    p.drawText(dizer, { x: M.esquerda, y: h - 2 * CM, size: 10, font: f.normal, color: SUAVE });
    y = h - M.cima + 8;
  };

  const notas = r.notas.flatMap((n) => quebrar(n, f.normal, 9, largura));
  const total = r.total && r.linhas.length ? montar(r.total, { negrito: true, fundo: BLOCO }) : null;
  const alturaFinal = (total?.altura ?? 0) + 18 + (notas.length ? notas.length * 11.5 + 6 : 0);
  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));

  desenhar(topo);
  let nomeDoGrupo: string[] = [];
  r.linhas.forEach((celulas, i) => {
    if (celulas[0]) nomeDoGrupo = celulas;
    const opcoes = { dados: true, fundo: grupo[i] % 2 ? ZEBRA : undefined };
    let l = montar(celulas, opcoes);
    const titulo = blocoEm.get(i);
    const alturaBloco = titulo ? TAM * 1.25 + 2 * PAD + 2 : 0;
    if (y - l.altura - alturaBloco - (i === r.linhas.length - 1 ? alturaFinal : 0) < M.baixo) {
      virar();
      desenhar(topo);
      // A pessoa que continua de uma folha para a outra aparece de novo com o nome
      if (r.agrupado && !celulas[0]) l = montar(celulas.map((c, k) => (k === 1 ? `${nomeDoGrupo[1]} (continuação)` : k < 3 ? nomeDoGrupo[k] : c)), opcoes);
    }
    if (titulo) {
      // Linha da empresa, de ponta a ponta da tabela
      p.drawRectangle({ x: M.esquerda, y: y - alturaBloco, width: largura, height: alturaBloco, color: BLOCO });
      p.drawText(winAnsi(titulo), { x: M.esquerda + PAD, y: y - alturaBloco + PAD + 2.5, size: TAM + 1, font: f.negrito, color: MARINHO });
      y -= alturaBloco;
    }
    // Entre documentos da mesma pessoa, o risco começa na coluna do documento
    desenhar(l, r.agrupado && r.linhas[i + 1]?.[0] === "" ? 3 : 0);
  });
  if (!r.linhas.length) {
    const t = winAnsi(r.vazio ?? SEM_LINHAS);
    p.drawText(t, { x: M.esquerda + (largura - f.normal.widthOfTextAtSize(t, 11)) / 2, y: y - 26, size: 11, font: f.normal, color: TINTA });
    y -= 44;
    p.drawLine({ start: { x: M.esquerda, y }, end: { x: M.esquerda + largura, y }, thickness: 0.6, color: LINHA });
  }
  if (total) desenhar(total);
  y -= 13;
  p.drawText(winAnsi(r.fonte), { x: M.esquerda, y, size: 10, font: f.normal, color: TINTA });
  y -= 6;
  for (const n of notas) {
    y -= 11.5;
    p.drawText(n, { x: M.esquerda, y, size: 9, font: f.normal, color: SUAVE });
  }
}

async function novoDocumento(r: Relatorio) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${r.titulo}: ${r.lista}`);
  doc.setAuthor("Fundação Pão dos Pobres");
  doc.setCreator("Sistema de Atestados");
  const f = { normal: await doc.embedFont(StandardFonts.TimesRoman), negrito: await doc.embedFont(StandardFonts.TimesRomanBold) };
  const p = doc.addPage(PAISAGEM);
  tabela(doc, f, r, p, await cabecalho(doc, p, f, r));
  return { doc, f, nossas: new Set(doc.getPages()) };
}

export async function relatorioPdf(r: Relatorio): Promise<Uint8Array> {
  const { doc, f, nossas } = await novoDocumento(r);
  numerar(doc, f, r, nossas);
  return doc.save();
}

/**
 * Relatório + os próprios documentos, um depois do outro, para mandar à empresa num arquivo só.
 * Cada documento começa numa página com o número da lista, o nome e os dados do envio.
 * Fotos ocupam uma página A4 em pé; PDFs entram com as próprias páginas.
 */
export async function dossiePdf(r: Relatorio, itens: EnvioComAnexos[]): Promise<Uint8Array> {
  const { doc, f, nossas } = await novoDocumento(r);
  const [w, h] = RETRATO;
  const larguraUtil = w - M.esquerda - M.direita;

  /** Página em pé com o título e a ficha do envio; devolve onde o conteúdo pode começar. */
  const paginaComFicha = (titulo: string, ficha: string) => {
    const p = doc.addPage(RETRATO);
    nossas.add(p);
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
  numerar(doc, f, r, nossas);
  return doc.save();
}
