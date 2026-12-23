import { describe, expect, it } from "vitest";
import { calcularPrazo, cpfValido, detectarMime, diasEntre, diasPorMes, slugArquivo, subtrairMeses, validarPeriodo, dataValida, idadeParaConferir, mascaraCpf, mascaraData, mascaraTelefone, nascimentoPossivel, plural } from "./regras";

describe("cpf", () => {
  it("aceita CPF válido com ou sem máscara", () => {
    expect(cpfValido("123.456.789-09")).toBe(true);
    expect(cpfValido("12345678909")).toBe(true);
  });
  it("recusa dígito errado e sequência repetida", () => {
    expect(cpfValido("123.456.789-00")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
    expect(cpfValido("123")).toBe(false);
  });
});

describe("prazo de 48h", () => {
  // 12:00 em Porto Alegre = 15:00 UTC
  const em = (iso: string, hora = "15:00") => new Date(`${iso}T${hora}:00Z`);
  it("no mesmo dia e até 2 dias depois está no prazo", () => {
    expect(calcularPrazo("2026-11-10", em("2026-11-10"))).toEqual({ prazoLimite: "2026-11-12", noPrazo: true });
    expect(calcularPrazo("2026-11-10", em("2026-11-12")).noPrazo).toBe(true);
  });
  it("no terceiro dia está fora do prazo", () => {
    expect(calcularPrazo("2026-11-10", em("2026-11-13")).noPrazo).toBe(false);
  });
  it("usa o fuso de Porto Alegre: 23h do dia 12 (02h UTC do dia 13) ainda está no prazo", () => {
    expect(calcularPrazo("2026-11-10", new Date("2026-11-13T02:00:00Z")).noPrazo).toBe(true);
  });
});

describe("período", () => {
  it("conta dias incluindo início e fim", () => {
    expect(diasEntre("2026-11-04", "2026-11-04")).toBe(1);
    expect(diasEntre("2026-10-30", "2026-11-01")).toBe(3);
  });
  it("divide atestado que cruza meses", () => {
    expect(diasPorMes("2026-10-30", "2026-11-01")).toEqual({ "2026-10": 2, "2026-11": 1 });
  });
  it("valida datas", () => {
    expect(validarPeriodo("2026-11-05", "2026-11-04", "2026-11-10")).toMatch(/antes/);
    expect(validarPeriodo("2026-11-04", "2026-11-05", "2026-11-10")).toBeNull();
    expect(validarPeriodo("2025-01-04", "2025-01-05", "2026-11-10")).toMatch(/ano/);
  });
});

describe("arquivos", () => {
  it("detecta tipo pelo conteúdo", () => {
    expect(detectarMime(new TextEncoder().encode("%PDF-1.4"))).toBe("application/pdf");
    expect(detectarMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectarMime(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
  it("gera nome de arquivo sem acento", () => {
    expect(slugArquivo("Vivian Luane Xavier Rodrígues")).toBe("VIVIAN_LUANE_XAVIER_RODRIGUES");
    expect(slugArquivo("Atestado médico")).toBe("ATESTADO_MEDICO");
  });
});

describe("subtrairMeses (retenção)", () => {
  it("volta meses e anos", () => {
    expect(subtrairMeses("2026-12-15", 12)).toBe("2025-12-15");
    expect(subtrairMeses("2026-02-10", 3)).toBe("2025-11-10");
    expect(subtrairMeses("2026-01-31", 60)).toBe("2021-01-31");
  });
  it("ajusta para o último dia do mês quando preciso", () => {
    expect(subtrairMeses("2026-03-31", 1)).toBe("2026-02-28");
    expect(subtrairMeses("2028-03-31", 1)).toBe("2028-02-29");
  });
});

describe("datas digitadas", () => {
  it("só aceita datas que existem", () => {
    expect(dataValida("2026-02-28")).toBe(true);
    expect(dataValida("2028-02-29")).toBe(true);
    expect(dataValida("2026-02-31")).toBe(false);
    expect(dataValida("2026-13-01")).toBe(false);
    expect(dataValida(["2026-01-01"])).toBe(false);
    expect(validarPeriodo("2026-02-31", "2026-03-01", "2026-03-01")).toBeTruthy();
  });
  it("máscara do nascimento", () => {
    expect(mascaraData("10052008")).toBe("10/05/2008");
    expect(mascaraData("1005")).toBe("10/05");
    expect(mascaraData("1/5/2008")).toBe("01/05/2008");
    expect(mascaraData("10-05-2008")).toBe("10/05/2008");
    expect(mascaraData("2008-05-10")).toBe("10/05/2008");
    expect(mascaraData("10/0")).toBe("10/0");
  });
  it("máscara do CPF", () => {
    expect(["123", "1234", "12345678909", "123.456.789-09", "123456789091"].map(mascaraCpf)).toEqual(["123", "123.4", "123.456.789-09", "123.456.789-09", "123.456.789-09"]);
  });
  it("máscara do telefone: celular, fixo e com 55; recado e número estranho ficam como estão", () => {
    expect(["51999998888", "5133334444", "+55 51 99999-8888", "51 9", "55999998888"].map(mascaraTelefone))
      .toEqual(["(51) 99999-8888", "(51) 3333-4444", "(51) 99999-8888", "(51) 9", "(55) 99999-8888"]);
    for (const v of ["3333-4444 ramal 2", "+1 202 555 0101 99", "51", ""]) expect(mascaraTelefone(v)).toBe(v);
  });
  it("plural", () => {
    expect(plural(1, "documento", "documentos")).toBe("1 documento");
    expect(plural(0, "documento", "documentos")).toBe("0 documentos");
    expect(plural(1200, "documento", "documentos")).toBe("1.200 documentos");
  });
});

describe("idade no cadastro", () => {
  const h = "2026-12-22";
  it("de 14 a 24 anos não pergunta nada, contando o dia do aniversário", () => {
    expect(["2012-12-22", "2009-03-15", "2001-12-23"].map((d) => idadeParaConferir(d, h))).toEqual([null, null, null]);
  });
  it("fora disso pergunta, sem recusar", () => {
    expect(["2012-12-23", "2001-12-22", "1960-01-01", "2025-12-01", "2026-12-01"].map((d) => idadeParaConferir(d, h)))
      .toEqual(["13 anos", "25 anos", "66 anos", "1 ano", "menos de 1 ano"]);
    expect(["1960-01-01", "2026-12-22"].every((d) => nascimentoPossivel(d, h))).toBe(true);
  });
  it("só recusa a data impossível", () => {
    expect(["2026-12-23", "0009-03-15", "1899-01-01"].map((d) => nascimentoPossivel(d, h))).toEqual([false, false, false]);
  });
});
