import "server-only";
import JSZip from "jszip";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { fontesDeMedida, grupos, quebrar } from "./medidas";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, pedeAtencao, tituloDoAnexo, type Relatorio } from "./relatorio";
import type { EnvioComAnexos } from "./anexos";

/**
 * Planilha .xlsx escrita à mão (o formato é um ZIP de XML), sem biblioteca a mais:
 * logo e números em destaque no topo, datas e números de verdade (para ordenar, filtrar e somar), cabeçalho congelado e com filtro, A4 paisagem com margens ABNT,
 * título da tabela repetido em cada página impressa e número da página no canto superior direito.
 *
 * No Excel completo há uma segunda aba, "Documentos", com a ficha de cada aprendiz e a folha
 * do documento logo abaixo. Na aba da relação, cada linha tem "Ver folha" (vai para a aba
 * Documentos) e "Abrir arquivo" (abre o original da pasta de anexos que vem junto no ZIP).
 */
const esc = (t: string) =>
  t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const coluna = (n: number) => {
  let s = "";
  for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

// Fontes, fundos e estilos: cada estilo novo entra na lista e devolve o número dele
const fonte = (tam: number, cor: string, extra = "") => `<font>${extra}<sz val="${tam}"/><color rgb="FF${cor}"/><name val="Times New Roman"/></font>`;
const FONTES = {
  normal: fonte(10, "1B2A3D"), negrito: fonte(10, "003262", "<b/>"), titulo: fonte(16, "003262", "<b/>"), info: fonte(12, "1B2A3D"), tituloDocs: fonte(12, "003262", "<b/>"), suave: fonte(9, "5B6B80"),
  link: fonte(10, "0A5FB4", "<u/>"), numero: fonte(18, "003262", "<b/>"), alerta: fonte(10, "A8231B", "<b/>"), numeroAlerta: fonte(18, "A8231B", "<b/>"),
};
const fundo = (cor: string) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${cor}"/><bgColor indexed="64"/></patternFill></fill>`;
const FUNDOS = {
  nenhum: '<fill><patternFill patternType="none"/></fill>', reservado: '<fill><patternFill patternType="gray125"/></fill>', // o Excel exige estes dois primeiro
  topo: fundo("E3EEF7"), bloco: fundo("CCDDEF"), zebra: fundo("F6FAFD"), alerta: fundo("FBE6E4"),
};
const FORMATOS = { geral: 0, inteiro: 1, data: 164, datahora: 165 };
type Estilo = { fonte?: keyof typeof FONTES; fundo?: keyof typeof FUNDOS; borda?: boolean; formato?: keyof typeof FORMATOS; centro?: boolean; /** Texto comprido que passa por cima das células vazias ao lado */ solto?: boolean; /** Borda branca dos lados, que separa os quadros */ vao?: boolean };
const estilos: string[] = [];
function estilo({ fonte: f = "normal", fundo: p = "nenhum", borda = false, formato = "geral", centro = false, solto = false, vao = false }: Estilo) {
  const xf = `<xf numFmtId="${FORMATOS[formato]}" fontId="${Object.keys(FONTES).indexOf(f)}" fillId="${Object.keys(FUNDOS).indexOf(p)}" borderId="${vao ? 2 : Number(borda)}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment${centro ? ' horizontal="center"' : ""} vertical="center"${solto ? "" : ' wrapText="1"'}/></xf>`;
  const k = estilos.indexOf(xf);
  return k >= 0 ? k : estilos.push(xf) - 1;
}
const S = {
  texto: estilo({}), topo: estilo({ fonte: "negrito", fundo: "topo", borda: true, centro: true }), celula: estilo({ borda: true }),
  titulo: estilo({ fonte: "titulo", centro: true }), info: estilo({ fonte: "info", centro: true }), sobre: estilo({ fonte: "suave", centro: true }), nota: estilo({ fonte: "suave" }), fonte: estilo({}),
  link: estilo({ fonte: "link", borda: true, centro: true }), linkDoc: estilo({ fonte: "link", borda: true }), bloco: estilo({ fonte: "negrito", fundo: "bloco", borda: true }), total: estilo({ fonte: "negrito", fundo: "bloco", borda: true, centro: true }),
  rotulo: estilo({ fonte: "negrito", fundo: "topo", borda: true }), numero: estilo({ fonte: "numero", fundo: "topo", centro: true, vao: true }), numeroAlerta: estilo({ fonte: "numeroAlerta", fundo: "alerta", centro: true, vao: true }),
  tituloDocs: estilo({ fonte: "tituloDocs", solto: true }), solto: estilo({ solto: true }),
  legenda: estilo({ fundo: "topo", centro: true, vao: true }), legendaAlerta: estilo({ fundo: "alerta", centro: true, vao: true }), vazio: estilo({ fonte: "info", centro: true, borda: true }),
};

/** Montado só na hora de salvar, quando todos os estilos usados já estão na lista. */
const folhaDeEstilos = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/></numFmts>
<fonts count="${Object.keys(FONTES).length}">${Object.values(FONTES).join("")}</fonts>
<fills count="${Object.keys(FUNDOS).length}">${Object.values(FUNDOS).join("")}</fills>
<borders count="3"><border/><border><left style="thin"><color rgb="FFD6E0EB"/></left><right style="thin"><color rgb="FFD6E0EB"/></right><top style="thin"><color rgb="FFD6E0EB"/></top><bottom style="thin"><color rgb="FFD6E0EB"/></bottom></border><border><left style="thick"><color rgb="FFFFFFFF"/></left><right style="thick"><color rgb="FFFFFFFF"/></right><top/><bottom/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${estilos.length}">${estilos.join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const EMU_POR_PX = 9525;
const PX_POR_LINHA = 20; // linha padrão de 15 pontos

type Imagem = { col: number; linha: number; largura: number; altura: number; alvo: string; nome: string };

/** Monta uma aba: linhas, células mescladas, links e imagens. */
class Aba {
  linhas: string[] = [];
  n = 0;
  mescladas: string[] = [];
  links: { ref: string; local?: string; externo?: string }[] = [];
  imagens: Imagem[] = [];
  quebras: number[] = [];
  linha(celulas: string, altura?: number) {
    this.n += 1;
    this.linhas.push(`<row r="${this.n}"${altura ? ` ht="${altura}" customHeight="1"` : ""}>${celulas}</row>`);
    return this.n;
  }
  txt(c: number, v: string, s: number) {
    return `<c r="${coluna(c)}${this.n + 1}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  }
  num(c: number, v: number, s: number, formula?: string) {
    return `<c r="${coluna(c)}${this.n + 1}" s="${s}">${formula ? `<f>${formula}</f>` : ""}<v>${v}</v></c>`;
  }
  /** Célula com link; a referência vale para a próxima linha criada. */
  link(c: number, rotulo: string, destino: { local?: string; externo?: string }, s = S.link) {
    this.links.push({ ref: `${coluna(c)}${this.n + 1}`, ...destino });
    return this.txt(c, rotulo, s);
  }
  mesclar(c1: number, c2: number) {
    this.mescladas.push(`${coluna(c1)}${this.n + 1}:${coluna(c2)}${this.n + 1}`);
  }
  /** Links externos viram relações do arquivo da aba. */
  relacoesDeLinks(primeiroId: number) {
    let id = primeiroId;
    const rels: string[] = [];
    const xml = this.links.map((l) => {
      if (l.local) return `<hyperlink ref="${l.ref}" location="${esc(l.local)}"/>`;
      const rid = `rId${id++}`;
      rels.push(`<Relationship Id="${rid}" Type="${NS_R}/hyperlink" Target="${esc(encodeURI(l.externo!))}" TargetMode="External"/>`);
      return `<hyperlink ref="${l.ref}" r:id="${rid}"/>`;
    });
    return { xml: xml.length ? `<hyperlinks>${xml.join("")}</hyperlinks>` : "", rels };
  }
}

function desenho(imagens: Imagem[]) {
  const ancoras = imagens.map((im, i) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${im.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${im.linha}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${im.largura}" cy="${im.altura}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="${esc(im.nome)}" descr="${esc(im.nome)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${im.largura}" cy="${im.altura}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`);
  return `${XML}
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NS_R}">
${ancoras.join("\n")}
</xdr:wsDr>`;
}

const relacoes = (itens: string[]) => `${XML}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${itens.join("")}</Relationships>`;
const relacoesDeImagens = (imagens: Imagem[]) => relacoes(imagens.map((im, i) => `<Relationship Id="rId${i + 1}" Type="${NS_R}/image" Target="${im.alvo}"/>`));

/** Só a relação. */
export const relatorioXlsx = (r: Relatorio) => montarXlsx(r, null);

/** A relação e a aba Documentos, com a folha de cada documento e os links para a pasta de anexos. */
export const dossieXlsx = (r: Relatorio, itens: EnvioComAnexos[]) => montarXlsx(r, itens);

async function montarXlsx(r: Relatorio, itens: EnvioComAnexos[] | null): Promise<Uint8Array> {
  const comDocs = !!itens;
  const { colunas, linhas } = r.planilha;
  const extras = comDocs ? ["Folha", "Arquivo original"] : [];
  const titulos = [...colunas.map((c) => c.titulo), ...extras, ...r.porMes.meses.map((m) => `Dias em ${m.slice(5)}/${m.slice(0, 4)}`)];
  const larguras = [...colunas.map((c) => c.largura), ...extras.map(() => 17), ...r.porMes.meses.map(() => 11)];
  const ultima = coluna(titulos.length - 1);
  const midias: { caminho: string; bytes: Uint8Array }[] = [{ caminho: "xl/media/image1.png", bytes: Buffer.from(LOGO_PNG_BASE64, "base64") }];

  // ---------- Aba 2: Documentos (montada antes, para saber em que linha fica a ficha de cada um) ----------
  const docs = new Aba();
  const fichaEm: number[] = [];
  if (itens) {
    docs.linha(docs.txt(0, "Documentos enviados pelos aprendizes", S.tituloDocs), 24);
    docs.linha(docs.txt(0, "Cada documento tem a ficha do envio e, logo abaixo, a folha. O link abre o arquivo original da pasta de anexos.", S.solto));
    docs.linha("");
    const LARGURA_MAX = 620, ALTURA_MAX = 630; // pixels: cabe numa folha A4 em pé, embaixo da ficha
    for (const [i, { envio, anexos }] of itens.entries()) {
      if (i) docs.quebras.push(docs.n);
      docs.mesclar(0, 1);
      fichaEm.push(docs.linha(docs.txt(0, tituloDoAnexo(envio, i), S.tituloDocs), 22));
      for (const [t, v] of fichaDoEnvio(envio, i)) docs.linha(docs.txt(0, t, S.rotulo) + docs.txt(1, v, S.celula));
      if (!anexos.length) docs.linha(docs.txt(0, "Arquivo apagado pela política de retenção.", S.solto));
      for (const [k, a] of anexos.entries()) {
        const rotulo = anexos.length > 1 ? `Abrir o arquivo ${k + 1} de ${anexos.length}` : "Abrir o arquivo original";
        docs.linha(docs.txt(0, a.mime === "application/pdf" ? "Documento em PDF" : "Documento", S.rotulo) + docs.link(1, `${rotulo} (${a.caminho})`, { externo: a.caminho }, S.linkDoc), 28);
        for (const img of a.imagens) {
          const escala = Math.min(LARGURA_MAX / img.largura, ALTURA_MAX / img.altura, 1);
          const w = Math.round(img.largura * escala), h = Math.round(img.altura * escala);
          midias.push({ caminho: `xl/media/doc${midias.length}.jpg`, bytes: img.bytes });
          docs.imagens.push({ col: 0, linha: docs.n, largura: w * EMU_POR_PX, altura: h * EMU_POR_PX, alvo: `../media/doc${midias.length - 1}.jpg`, nome: `Documento de ${envio.nome}` });
          for (let l = 0; l <= Math.ceil(h / PX_POR_LINHA); l++) docs.linha("");
        }
        if (!a.imagens.length) docs.linha(docs.txt(1, "Este formato não pode ser mostrado no Excel: abra pelo link acima.", S.solto));
      }
      docs.linha("");
    }
  }

  // ---------- Aba 1: a relação ----------
  const rel = new Aba();
  const n = titulos.length;
  /** Linha de ponta a ponta da tabela; a altura acompanha o tamanho do texto, porque célula mesclada não cresce sozinha. */
  const deFora = (v: string, s: number, altura?: number) => {
    rel.mesclar(0, n - 1);
    const cabem = larguras.reduce((a, b) => a + b, 0) * 1.25;
    return rel.linha(rel.txt(0, v, s), altura ?? 14 * Math.ceil(v.length / cabem));
  };
  // Logo à esquerda e o título no centro. O que fica acima da tabela é curto: essa parte não rola com a lista
  deFora(`${INSTITUICAO} · ${SETOR}`, S.sobre, 16);
  deFora(r.titulo, S.titulo, 24);
  deFora(r.lista, S.info, 20);
  rel.linha("", 8);

  // Os números em destaque: as colunas da tabela são repartidas em quadros de largura parecida
  const inteira = larguras.reduce((a, b) => a + b, 0);
  const limites = [0];
  let soma = 0;
  larguras.forEach((l, i) => {
    soma += l;
    const faltam = r.numeros.length - limites.length;
    if (faltam > 0 && (soma >= (inteira * limites.length) / r.numeros.length - l / 2 || n - i - 1 === faltam)) limites.push(i + 1);
  });
  const quadros = (valor: (q: Relatorio["numeros"][number], c: number, s: [number, number]) => string, altura: number) => {
    const celulas = r.numeros.map((q, i) => {
      const de = limites[i], ate = (limites[i + 1] ?? n) - 1;
      const s: [number, number] = q.alerta && q.valor > 0 ? [S.numeroAlerta, S.legendaAlerta] : [S.numero, S.legenda];
      if (ate > de) rel.mesclar(de, ate);
      return valor(q, de, s) + Array.from({ length: ate - de }, (_, k) => rel.txt(de + k + 1, "", s[1])).join("");
    });
    rel.linha(celulas.join(""), altura);
  };
  quadros((q, c, s) => rel.num(c, q.valor, s[0]), 26);
  quadros((q, c, s) => rel.txt(c, q.rotulo, s[1]), 16);
  if (comDocs) deFora("Para os links \"Abrir arquivo\" funcionarem, descompacte (extraia) o ZIP antes de abrir esta planilha.", S.sobre, 18);
  else rel.linha("", 8);

  const linhaTopo = rel.linha(titulos.map((t, i) => rel.txt(i, t, S.topo)).join(""), 30);
  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));
  const grupo = grupos(linhas);
  const primeira = rel.n + 1;
  const { normal } = await fontesDeMedida();
  linhas.forEach((l, k) => {
    if (blocoEm.has(k)) {
      rel.mesclar(0, n - 1);
      rel.linha(rel.txt(0, blocoEm.get(k)!, S.bloco), 18);
    }
    const listra: Estilo = { borda: true, fundo: grupo[k] % 2 ? "zebra" : "nenhum" };
    const anexos = itens?.[k]?.anexos ?? [];
    // O Excel não aumenta a linha sozinho ao abrir: a altura sai do texto mais comprido
    const linhasDeTexto = Math.max(...l.map((v, i) => (typeof v === "string" ? quebrar(v, normal, 10, colunas[i].largura * 4.6).length : 1)));
    rel.linha([
      ...l.map((v, i) => {
        const c = colunas[i];
        const s = estilo({ ...listra, centro: c.centro || c.barra, formato: typeof v === "number" ? c.tipo ?? "inteiro" : "geral", fonte: c.alerta && pedeAtencao(v) ? "alerta" : "normal" });
        return typeof v === "number" ? rel.num(i, v, s) : rel.txt(i, v, s);
      }),
      ...(comDocs ? [
        rel.link(colunas.length, "Ver folha", { local: `'Documentos'!A${fichaEm[k]}` }),
        anexos[0]
          ? rel.link(colunas.length + 1, anexos.length > 1 ? `Abrir arquivo (1 de ${anexos.length})` : "Abrir arquivo", { externo: anexos[0].caminho })
          : rel.txt(colunas.length + 1, "Sem arquivo", estilo({ ...listra, centro: true })),
      ] : []),
      ...r.porMes.valores[k].map((v, j) => rel.num(colunas.length + extras.length + j, v, estilo({ ...listra, centro: true, formato: "inteiro" }))),
    ].join(""), Math.max(18, linhasDeTexto * 13.5 + 4));
  });
  if (!linhas.length) deFora(r.vazio ?? SEM_LINHAS, S.vazio, 30);
  const fim = rel.n;
  if (linhas.length) {
    // Somas por fórmula: ao filtrar a lista, o total acompanha
    const somar = (c: number, v: number) => rel.num(c, v, S.total, `SUBTOTAL(109,${coluna(c)}${primeira}:${coluna(c)}${fim})`);
    const dias = colunas.findIndex((c) => c.titulo === "Dias");
    const total = r.planilha.total ?? colunas.map((_, i) => (i === dias ? linhas.reduce((s, l) => s + Number(l[i]), 0) : i === 0 ? "Total" : ""));
    rel.linha([
      ...total.map((v, i) => (typeof v === "number" ? somar(i, v) : rel.txt(i, v, i < 2 ? S.bloco : S.total))),
      ...extras.map((_, i) => rel.txt(colunas.length + i, "", S.total)),
      ...r.porMes.meses.map((_, j) => somar(colunas.length + extras.length + j, r.porMes.valores.reduce((s, v) => s + v[j], 0))),
    ].join(""), 20);
  }
  deFora(r.fonte, S.fonte, 18);
  rel.linha("", 6);
  for (const d of r.detalhes) deFora(`${d.rotulo}: ${d.texto}.`, S.nota);
  for (const nota of [...r.notas, r.rodape]) deFora(nota, S.nota);
  // Barras dentro das células, do tamanho do número
  const barras = linhas.length ? colunas.flatMap((c, i) => (c.barra ? [`<conditionalFormatting sqref="${coluna(i)}${primeira}:${coluna(i)}${fim}"><cfRule type="dataBar" priority="1"><dataBar><cfvo type="num" val="0"/><cfvo type="max"/><color rgb="FF8DB8DA"/></dataBar></cfRule></conditionalFormatting>`] : [])).join("") : "";

  const altLogo = 762000; // 60 pontos: as três linhas do título
  rel.imagens.push({ col: 0, linha: 0, largura: Math.round(altLogo / LOGO_PROPORCAO), altura: altLogo, alvo: "../media/image1.png", nome: "Logo Fundação Pão dos Pobres" });

  // Com blocos por empresa o filtro automático não faz sentido (as linhas da empresa entrariam no meio)
  const filtro = linhas.length > 0 && !r.blocos.length;
  const mescladas = (a: Aba) => (a.mescladas.length ? `<mergeCells count="${a.mescladas.length}">${a.mescladas.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : "");
  const linksRel = rel.relacoesDeLinks(2);
  const sheet1 = `${XML}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0" tabSelected="1"><pane ySplit="${linhaTopo}" topLeftCell="A${linhaTopo + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${rel.linhas.join("")}</sheetData>
${filtro ? `<autoFilter ref="A${linhaTopo}:${ultima}${fim}"/>` : ""}
${mescladas(rel)}
${barras}
${linksRel.xml}
<pageMargins left="1.18" right="0.79" top="1.18" bottom="0.79" header="0.79" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>&amp;R&amp;"Times New Roman"&amp;10Página &amp;P de &amp;N</oddHeader><oddFooter>&amp;C&amp;"Times New Roman"&amp;8${esc(r.rodape)}</oddFooter></headerFooter>
<drawing r:id="rId1"/>
</worksheet>`;

  const linksDocs = docs.relacoesDeLinks(2);
  const sheet2 = `${XML}
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="72" customWidth="1"/></cols>
<sheetData>${docs.linhas.join("")}</sheetData>
${mescladas(docs)}
${linksDocs.xml}
<pageMargins left="1.18" right="0.79" top="1.18" bottom="0.79" header="0.79" footer="0.3"/>
<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>&amp;R&amp;"Times New Roman"&amp;10Página &amp;P de &amp;N</oddHeader><oddFooter>&amp;C&amp;"Times New Roman"&amp;8${esc(r.rodape)}</oddFooter></headerFooter>
${docs.quebras.length ? `<rowBreaks count="${docs.quebras.length}" manualBreakCount="${docs.quebras.length}">${docs.quebras.map((q) => `<brk id="${q}" max="16383" man="1"/>`).join("")}</rowBreaks>` : ""}
${docs.imagens.length ? '<drawing r:id="rId1"/>' : ""}
</worksheet>`;

  const zip = new JSZip();
  zip.file("[Content_Types].xml", `${XML}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
${comDocs ? '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' : ""}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
${docs.imagens.length ? '<Override PartName="/xl/drawings/drawing2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`);
  zip.file("_rels/.rels", relacoes([
    `<Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/>`,
    `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`,
  ]));
  zip.file("docProps/core.xml", `${XML}
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${esc(`${r.titulo}: ${r.lista}`)}</dc:title><dc:creator>Sistema de Atestados</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created>
</cp:coreProperties>`);
  zip.file("xl/workbook.xml", `${XML}
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}">
<sheets><sheet name="Atestados" sheetId="1" r:id="rId1"/>${comDocs ? '<sheet name="Documentos" sheetId="2" r:id="rId3"/>' : ""}</sheets>
<definedNames>
<definedName name="_xlnm.Print_Titles" localSheetId="0">Atestados!$${linhaTopo}:$${linhaTopo}</definedName>
${filtro ? `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Atestados!$A$${linhaTopo}:$${ultima}$${fim}</definedName>` : ""}
</definedNames>
</workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", relacoes([
    `<Relationship Id="rId1" Type="${NS_R}/worksheet" Target="worksheets/sheet1.xml"/>`,
    `<Relationship Id="rId2" Type="${NS_R}/styles" Target="styles.xml"/>`,
    ...(comDocs ? [`<Relationship Id="rId3" Type="${NS_R}/worksheet" Target="worksheets/sheet2.xml"/>`] : []),
  ]));
  zip.file("xl/styles.xml", folhaDeEstilos());
  zip.file("xl/worksheets/sheet1.xml", sheet1);
  zip.file("xl/worksheets/_rels/sheet1.xml.rels", relacoes([`<Relationship Id="rId1" Type="${NS_R}/drawing" Target="../drawings/drawing1.xml"/>`, ...linksRel.rels]));
  zip.file("xl/drawings/drawing1.xml", desenho(rel.imagens));
  zip.file("xl/drawings/_rels/drawing1.xml.rels", relacoesDeImagens(rel.imagens));
  if (comDocs) {
    zip.file("xl/worksheets/sheet2.xml", sheet2);
    zip.file("xl/worksheets/_rels/sheet2.xml.rels", relacoes([
      ...(docs.imagens.length ? [`<Relationship Id="rId1" Type="${NS_R}/drawing" Target="../drawings/drawing2.xml"/>`] : []),
      ...linksDocs.rels,
    ]));
    if (docs.imagens.length) {
      zip.file("xl/drawings/drawing2.xml", desenho(docs.imagens));
      zip.file("xl/drawings/_rels/drawing2.xml.rels", relacoesDeImagens(docs.imagens));
    }
  }
  for (const m of midias) zip.file(m.caminho, m.bytes);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
