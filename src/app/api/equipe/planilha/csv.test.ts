import { describe, expect, it } from "vitest";
import { linhaCsv } from "./csv";

describe("CSV para o Excel", () => {
  it("separa com ponto e vírgula e escapa aspas", () => {
    expect(linhaCsv(["Ana", 'disse "oi"', "a;b"])).toBe('Ana;"disse ""oi""";"a;b"');
  });
  it("neutraliza fórmulas, inclusive quando o campo também precisa de aspas", () => {
    expect(linhaCsv(["=1+1"])).toBe("'=1+1");
    expect(linhaCsv(['=HYPERLINK("http://x";"clique")'])).toBe(`"'=HYPERLINK(""http://x"";""clique"")"`);
    expect(linhaCsv(["@SOMA(A1)", "+5", "-2", "\t=1"])).toBe("'@SOMA(A1);'+5;'-2;'\t=1");
  });
});
