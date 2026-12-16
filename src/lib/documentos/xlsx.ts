import "server-only";
import JSZip from "jszip";
import { LOGO_PNG_BASE64, LOGO_PROPORCAO } from "./logo";
import { INSTITUICAO, SETOR, type Relatorio } from "./relatorio";

/**
 * Planilha .xlsx escrita à mão (o formato é um ZIP de XML), sem biblioteca a mais:
 * logo no topo, cabeçalho congelado e com filtro, A4 paisagem com margens ABNT,
 * título da tabela repetido em cada página impressa e número da página no canto superior direito.
 */
const esc = (t: string) =>
  t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const coluna = (n: number) => {
  let s = "";
  for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};

// Estilos (índices de cellXfs abaixo)
const S = { texto: 0, topo: 1, celula: 2, numero: 3, titulo: 4, info: 5, fonte: 6 };

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="4">
<font><sz val="10"/><color rgb="FF1B2A3D"/><name val="Times New Roman"/></font>
<font><b/><sz val="10"/><color rgb="FF003262"/><name val="Times New Roman"/></font>
<font><b/><sz val="12"/><color rgb="FF003262"/><name val="Times New Roman"/></font>
<font><sz val="12"/><color rgb="FF1B2A3D"/><name val="Times New Roman"/></font>
</fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3EEF7"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFD6E0EB"/></left><right style="thin"><color rgb="FFD6E0EB"/></right><top style="thin"><color rgb="FFD6E0EB"/></top><bottom style="thin"><color rgb="FFD6E0EB"/></bottom></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="top"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export async function relatorioXlsx(r: Relatorio): Promise<Uint8Array> {
  const titulos = [...r.colunas.map((c) => c.titulo), ...r.porMes.meses.map((m) => `Dias em ${m.slice(5)}/${m.slice(0, 4)}`)];
  const ultima = coluna(titulos.length - 1);
  const linhas: string[] = [];
  let n = 0;
  const linha = (celulas: string, altura?: number) => {
    n += 1;
    linhas.push(`<row r="${n}"${altura ? ` ht="${altura}" customHeight="1"` : ""}>${celulas}</row>`);
    return n;
  };
  const txt = (c: number, v: string, s: number) => `<c r="${coluna(c)}${n + 1}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  const num = (c: number, v: number) => `<c r="${coluna(c)}${n + 1}" s="${S.numero}"><v>${v}</v></c>`;

  // Cabeçalho ao lado do logo (o logo ocupa as colunas A e B das três primeiras linhas)
  linha(txt(2, INSTITUICAO, S.titulo), 20);
  linha(txt(2, SETOR, S.info), 20);
  linha(txt(2, r.titulo, S.titulo), 20);
  linha("");
  for (const d of r.detalhes) linha(txt(0, d, S.info));
  linha("");
  const linhaTopo = linha(titulos.map((t, i) => txt(i, t, S.topo)).join(""), 28);
  r.linhas.forEach((l, k) => {
    linha([
      ...l.map((v, i) => (r.colunas[i].direita && /^\d+$/.test(v) ? num(i, Number(v)) : txt(i, v, S.celula))),
      ...r.porMes.valores[k].map((v, j) => num(r.colunas.length + j, v)),
    ].join(""));
  });
  if (!r.linhas.length) linha(txt(0, "Nenhum documento com esses filtros.", S.celula));
  linha("");
  linha(txt(0, r.fonte, S.fonte));

  const larguras = [...r.colunas.map((c) => Math.max(6, Math.round(c.peso * 1.7))), ...r.porMes.meses.map(() => 11)];
  const fim = linhaTopo + Math.max(r.linhas.length, 1);
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${linhaTopo}" topLeftCell="A${linhaTopo + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>
<sheetData>${linhas.join("")}</sheetData>
${r.linhas.length ? `<autoFilter ref="A${linhaTopo}:${ultima}${fim}"/>` : ""}
<pageMargins left="1.18" right="0.79" top="1.18" bottom="0.79" header="0.79" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddHeader>&amp;R&amp;"Times New Roman"&amp;10&amp;P</oddHeader></headerFooter>
<drawing r:id="rId1"/>
</worksheet>`;

  const altLogo = 762000; // 0,8 polegada em EMU (≈ 3 linhas)
  const largLogo = Math.round(altLogo / LOGO_PROPORCAO);
  const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${largLogo}" cy="${altLogo}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo Fundação Pão dos Pobres" descr="Fundação Pão dos Pobres"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${largLogo}" cy="${altLogo}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>
</xdr:wsDr>`;

  const zip = new JSZip();
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`);
  zip.file("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${esc(`${r.titulo}: ${r.lista}`)}</dc:title><dc:creator>Sistema de Atestados</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created>
</cp:coreProperties>`);
  zip.file("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Atestados" sheetId="1" r:id="rId1"/></sheets>
<definedNames>
<definedName name="_xlnm.Print_Titles" localSheetId="0">Atestados!$${linhaTopo}:$${linhaTopo}</definedName>
${r.linhas.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Atestados!$A$${linhaTopo}:$${ultima}$${fim}</definedName>` : ""}
</definedNames>
</workbook>`);
  zip.file("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`);
  zip.file("xl/styles.xml", STYLES);
  zip.file("xl/worksheets/sheet1.xml", sheet);
  zip.file("xl/worksheets/_rels/sheet1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`);
  zip.file("xl/drawings/drawing1.xml", drawing);
  zip.file("xl/drawings/_rels/drawing1.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/>
</Relationships>`);
  zip.file("xl/media/image1.png", Buffer.from(LOGO_PNG_BASE64, "base64"));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
