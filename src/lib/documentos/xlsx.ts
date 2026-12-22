import "server-only";
import JSZip from "jszip";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { INSTITUICAO, SEM_LINHAS, SETOR, fichaDoEnvio, tituloDoAnexo, type Relatorio } from "./relatorio";
import type { EnvioComAnexos } from "./anexos";

/**
 * Planilha .xlsx escrita à mão (o formato é um ZIP de XML), sem biblioteca a mais:
 * logo no topo, cabeçalho congelado e com filtro, A4 paisagem com margens ABNT,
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

// Estilos (índices de cellXfs abaixo)
const S = { texto: 0, topo: 1, celula: 2, numero: 3, titulo: 4, info: 5, fonte: 6, link: 7, bloco: 8, rotulo: 9, valor: 10, tituloDoc: 11 };

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5">
<font><sz val="10"/><color rgb="FF1B2A3D"/><name val="Times New Roman"/></font>
<font><b/><sz val="10"/><color rgb="FF003262"/><name val="Times New Roman"/></font>
<font><b/><sz val="12"/><color rgb="FF003262"/><name val="Times New Roman"/></font>
<font><sz val="12"/><color rgb="FF1B2A3D"/><name val="Times New Roman"/></font>
<font><u/><sz val="10"/><color rgb="FF0A5FB4"/><name val="Times New Roman"/></font>
</fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3EEF7"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFCCDDEF"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD6E0EB"/></left><right style="thin"><color rgb="FFD6E0EB"/></right><top style="thin"><color rgb="FFD6E0EB"/></top><bottom style="thin"><color rgb="FFD6E0EB"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
</cellXfs>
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
  num(c: number, v: number, s = S.numero) {
    return `<c r="${coluna(c)}${this.n + 1}" s="${s}"><v>${v}</v></c>`;
  }
  /** Célula com link; a referência vale para a próxima linha criada. */
  link(c: number, rotulo: string, destino: { local?: string; externo?: string }) {
    this.links.push({ ref: `${coluna(c)}${this.n + 1}`, ...destino });
    return this.txt(c, rotulo, S.link);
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
  const extras = comDocs ? ["Folha", "Arquivo original"] : [];
  const titulos = [...r.colunas.map((c) => c.titulo), ...extras, ...r.porMes.meses.map((m) => `Dias em ${m.slice(5)}/${m.slice(0, 4)}`)];
  const ultima = coluna(titulos.length - 1);
  const midias: { caminho: string; bytes: Uint8Array }[] = [{ caminho: "xl/media/image1.png", bytes: Buffer.from(LOGO_PNG_BASE64, "base64") }];

  // ---------- Aba 2: Documentos (montada antes, para saber em que linha fica a ficha de cada um) ----------
  const docs = new Aba();
  const fichaEm: number[] = [];
  if (itens) {
    docs.linha(docs.txt(0, "DOCUMENTOS ENVIADOS PELOS APRENDIZES", S.titulo), 20);
    docs.linha(docs.txt(0, "Cada documento tem a ficha do envio e, logo abaixo, a folha. O link abre o arquivo original da pasta de anexos.", S.info));
    docs.linha("");
    const LARGURA_MAX = 620, ALTURA_MAX = 760; // pixels: cabe numa folha A4 em pé
    for (const [i, { envio, anexos }] of itens.entries()) {
      if (i) docs.quebras.push(docs.n);
      docs.mesclar(0, 1);
      fichaEm.push(docs.linha(docs.txt(0, tituloDoAnexo(envio, i), S.tituloDoc), 22));
      for (const [t, v] of fichaDoEnvio(envio, i)) docs.linha(docs.txt(0, t, S.rotulo) + docs.txt(1, v, S.valor));
      if (!anexos.length) docs.linha(docs.txt(0, "Arquivo apagado pela política de retenção.", S.info));
      for (const [k, a] of anexos.entries()) {
        const rotulo = anexos.length > 1 ? `Abrir o arquivo ${k + 1} de ${anexos.length}` : "Abrir o arquivo original";
        docs.linha(docs.txt(0, a.mime === "application/pdf" ? "Documento em PDF" : "Documento", S.rotulo) + docs.link(1, `${rotulo} (${a.caminho})`, { externo: a.caminho }));
        for (const img of a.imagens) {
          const escala = Math.min(LARGURA_MAX / img.largura, ALTURA_MAX / img.altura, 1);
          const w = Math.round(img.largura * escala), h = Math.round(img.altura * escala);
          midias.push({ caminho: `xl/media/doc${midias.length}.jpg`, bytes: img.bytes });
          docs.imagens.push({ col: 0, linha: docs.n, largura: w * EMU_POR_PX, altura: h * EMU_POR_PX, alvo: `../media/doc${midias.length - 1}.jpg`, nome: `Documento de ${envio.nome}` });
          for (let l = 0; l <= Math.ceil(h / PX_POR_LINHA); l++) docs.linha("");
        }
        if (!a.imagens.length) docs.linha(docs.txt(1, "Este formato não pode ser mostrado no Excel: abra pelo link acima.", S.info));
      }
      docs.linha("");
    }
  }

  // ---------- Aba 1: a relação ----------
  const rel = new Aba();
  // Cabeçalho ao lado do logo (o logo ocupa as colunas A e B das três primeiras linhas)
  rel.linha(rel.txt(2, INSTITUICAO, S.titulo), 20);
  rel.linha(rel.txt(2, SETOR, S.info), 20);
  rel.linha(rel.txt(2, r.titulo, S.titulo), 20);
  rel.linha("");
  for (const d of r.detalhes) rel.linha(rel.txt(0, d, S.info));
  if (comDocs) rel.linha(rel.txt(0, "Para os links \"Abrir arquivo\" funcionarem, descompacte (extraia) o ZIP antes de abrir esta planilha.", S.info));
  rel.linha("");
  const linhaTopo = rel.linha(titulos.map((t, i) => rel.txt(i, t, S.topo)).join(""), 28);
  const blocoEm = new Map(r.blocos.map((b) => [b.inicio, b.titulo]));
  r.linhas.forEach((l, k) => {
    if (blocoEm.has(k)) {
      rel.mesclar(0, titulos.length - 1);
      rel.linha(rel.txt(0, blocoEm.get(k)!, S.bloco), 18);
    }
    const anexos = itens?.[k]?.anexos ?? [];
    rel.linha([
      ...l.map((v, i) => (r.colunas[i].direita && /^\d+$/.test(v) ? rel.num(i, Number(v)) : rel.txt(i, v, S.celula))),
      ...(comDocs ? [
        rel.link(r.colunas.length, "Ver folha", { local: `'Documentos'!A${fichaEm[k]}` }),
        anexos[0]
          ? rel.link(r.colunas.length + 1, anexos.length > 1 ? `Abrir arquivo (1 de ${anexos.length})` : "Abrir arquivo", { externo: anexos[0].caminho })
          : rel.txt(r.colunas.length + 1, "Sem arquivo", S.celula),
      ] : []),
      ...r.porMes.valores[k].map((v, j) => rel.num(r.colunas.length + extras.length + j, v)),
    ].join(""));
  });
  if (!r.linhas.length) rel.linha(rel.txt(0, r.vazio ?? SEM_LINHAS, S.info));
  const fim = rel.n;
  if (r.total) rel.linha(r.total.map((v, i) => (r.colunas[i].direita && /^\d+$/.test(v) ? rel.num(i, Number(v), S.bloco) : rel.txt(i, v, S.bloco))).join(""), 18);
  rel.linha("");
  rel.linha(rel.txt(0, r.fonte, S.fonte));

  const altLogo = 762000; // 0,8 polegada em EMU (≈ 3 linhas)
  rel.imagens.push({ col: 0, linha: 0, largura: Math.round(altLogo / LOGO_PROPORCAO), altura: altLogo, alvo: "../media/image1.png", nome: "Logo Fundação Pão dos Pobres" });

  // Com blocos por empresa o filtro automático não faz sentido (as linhas da empresa entrariam no meio)
  const filtro = r.linhas.length > 0 && !r.blocos.length;
  const larguras = [...r.colunas.map((c) => Math.max(6, Math.round(c.peso * 1.7))), ...extras.map(() => 16), ...r.porMes.meses.map(() => 11)];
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
${linksRel.xml}
<pageMargins left="1.18" right="0.79" top="1.18" bottom="0.79" header="0.79" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>&amp;R&amp;"Times New Roman"&amp;10&amp;P</oddHeader></headerFooter>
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
<headerFooter><oddHeader>&amp;R&amp;"Times New Roman"&amp;10&amp;P</oddHeader></headerFooter>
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
  zip.file("xl/styles.xml", STYLES);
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
