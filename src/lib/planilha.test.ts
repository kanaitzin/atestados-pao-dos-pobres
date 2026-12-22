import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { interpretarAprendizes, lerCsv, lerData, lerPlanilha, normalizar, xmlTexto } from "./planilha";

describe("csv", () => {
  it("detecta ponto e vírgula, aspas e BOM", () => {
    const t = '﻿Nome;CPF\r\n"Silva; Ana";123\n';
    expect(lerCsv(t)).toEqual([["Nome", "CPF"], ["Silva; Ana", "123"]]);
  });
  it("aceita vírgula como separador", () => {
    expect(lerCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("datas", () => {
  it("formatos brasileiros, ISO e série do Excel", () => {
    expect(lerData("10/05/2008")).toBe("2008-05-10");
    expect(lerData("2008-05-10")).toBe("2008-05-10");
    expect(lerData("10/05/08")).toBe("2008-05-10");
    expect(lerData("39578")).toBe("2008-05-10");
    expect(lerData("31/02/2008")).toBeNull();
    expect(lerData("ontem")).toBeNull();
  });
});

describe("normalizar", () => {
  it("ignora acento, caixa e pontuação", () => {
    expect(normalizar("ADM Hospital · Manhã")).toBe(normalizar("adm hospital manha"));
  });
});

describe("linhas de aprendizes", () => {
  const cab = ["Nome completo", "CPF", "Data de nascimento", "E-mail", "Turma", "Empresa"];
  it("valida cada linha e aponta erros", () => {
    const { linhas } = interpretarAprendizes([
      cab,
      ["Ana Souza", "123.456.789-09", "10/05/2008", "ana@exemplo.com", "ADM Hospital · manhã", ""],
      ["Bia", "111.111.111-11", "40/01/2008", "sem-arroba", "", ""],
      ["Carla Dias", "12345678909", "2008-05-10", "", "NUT · tarde", ""],
    ]);
    expect(linhas[0].erros).toEqual([]);
    expect(linhas[0].cpf).toBe("12345678909");
    expect(linhas[1].erros).toEqual(["Nome completo incompleto", "CPF inválido", "Data de nascimento inválida", "E-mail inválido", "Turma vazia"]);
    expect(linhas[2].erros).toEqual(["CPF repetido (linha 2)"]);
  });
  it("recupera zeros à esquerda que o Excel remove do CPF", () => {
    const { linhas } = interpretarAprendizes([cab, ["Ana Souza", "1234567890", "10/05/2008", "", "T", ""]]);
    expect(linhas[0].cpf).toBe("01234567890");
  });
  it("avisa colunas obrigatórias faltando", () => {
    const anos = interpretarAprendizes([cab, ["Ana Souza", "12345678909", "10/05/2090", "", "T", ""], ["Bia Souza", "11144477735", "10/05/60", "", "T", ""]]).linhas;
    expect(anos.map((l) => l.erros)).toEqual([["Confira o ano de nascimento: essa data não é possível."], []]);
    expect(anos[1].nascimento).toBe("1960-05-10");
    expect(interpretarAprendizes([["Nome", "Turma"], ["a", "b"]]).erroGeral).toMatch(/cpf, nascimento/);
  });
});

describe("xlsx", () => {
  it("lê a primeira aba com textos compartilhados, texto inline e números", async () => {
    const zip = new JSZip();
    zip.file("xl/workbook.xml", '<workbook><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>');
    zip.file("xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>');
    zip.file("xl/sharedStrings.xml", "<sst><si><t>Nome</t></si><si><t>Ana &amp; Souza</t></si></sst>");
    zip.file("xl/worksheets/sheet1.xml",
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Nasc</t></is></c></row>' +
      '<row r="2"><c r="A2" t="s"><v>1</v></c><c r="C2"><v>39578</v></c></row></sheetData></worksheet>');
    const bytes = await zip.generateAsync({ type: "uint8array" });
    expect(await lerPlanilha(bytes, "turma.xlsx")).toEqual([["Nome", "", "Nasc"], ["Ana & Souza", "", "39578"]]);
  });
});

describe("texto do xml", () => {
  it("decodifica entidades numéricas e escapes do Excel", () => {
    expect(xmlTexto("<t>Manh&#227; &#x00E7; A&amp;B</t>")).toBe("Manhã ç A&B");
    expect(xmlTexto("<t>linha_x000D_</t>")).toBe("linha\r");
  });
});
