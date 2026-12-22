import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Arquivos com esse nome dentro da pasta, em qualquer nível. */
function achar(pasta: string, nome: string): string[] {
  return fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? achar(path.join(pasta, e.name), nome) : e.name === nome ? [path.join(pasta, e.name)] : []);
}
const app = path.join(process.cwd(), "src/app");

// O layout não basta: o Next não o executa de novo na navegação interna, e a página responderia a quem não entrou.
describe("toda página confere o login ela mesma", () => {
  const equipe = achar(path.join(app, "equipe/(painel)"), "page.tsx");
  const aprendiz = achar(path.join(app, "aprendiz"), "page.tsx");
  it("encontra as páginas", () => {
    expect(equipe.length).toBeGreaterThan(15);
    expect(aprendiz.length).toBeGreaterThanOrEqual(3);
  });
  const conferir = (arquivo: string, funcao: RegExp) => {
    const texto = fs.readFileSync(arquivo, "utf8");
    // Páginas que só redirecionam não têm o que proteger
    if (!/@\/lib\/(db|consultas|cadastros|retencao|auditoria)/.test(texto) && /^export default function \w+\(\) \{ redirect\(/m.test(texto)) return;
    const corpo = texto.slice(texto.indexOf("export default async function"));
    const confere = corpo.search(funcao);
    expect(confere, "não chama a conferência de login").toBeGreaterThan(-1);
    const consulta = corpo.search(/await (query|listar|contar|detalhe|opcoes|Promise\.all)/);
    if (consulta > -1) expect(confere, "consulta o banco antes de conferir o login").toBeLessThan(consulta);
  };
  it.each(equipe.map((a) => [path.relative(app, a), a]))("%s", (_, a) => conferir(a, /await exigir(Equipe|Admin)\(\)/));
  it.each(aprendiz.map((a) => [path.relative(app, a), a]))("%s", (_, a) => conferir(a, /await exigirAprendiz\(\)/));
});
