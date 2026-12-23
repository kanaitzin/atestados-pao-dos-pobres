import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SCRIPT_DO_TEMA, TEMAS, TEMA_PADRAO } from "./temas";

const css = fs.readFileSync("src/app/temas.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** Variáveis de cada tema, lidas do próprio CSS. */
const cores = Object.fromEntries(
  [...css.matchAll(/\[data-tema="([\w-]+)"\]\s*\{([^}]*)\}/g)].map(([, id, corpo]) => [
    id, Object.fromEntries([...corpo.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()])),
  ]),
) as Record<string, Record<string, string>>;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luz = (h: string) => {
  const [r, g, b] = rgb(h).map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
/** t de `a` por cima de `b` */
const misturar = (a: string, b: string, t: number) => { const [x, y] = [rgb(a), rgb(b)]; return "#" + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, "0")).join(""); };
/** Cores de um degradê, com o meio do caminho. */
const degrade = (g: string) => {
  const c = g.match(/#[0-9a-f]{6}/gi)!;
  return c.flatMap((x, i) => (i + 1 < c.length ? Array.from({ length: 9 }, (_, k) => misturar(c[i + 1], x, k / 8)) : [x]));
};

describe("temas de Aparência", () => {
  it("todo tema da lista tem as mesmas variáveis no CSS, e vice-versa", () => {
    expect(Object.keys(cores).sort()).toEqual(TEMAS.map((t) => t.id).sort());
    const base = Object.keys(cores[TEMA_PADRAO]);
    for (const t of TEMAS) for (const v of base) expect(cores[t.id], `${t.id} sem --${v}`).toHaveProperty(v);
  });

  it.each(TEMAS.map((t) => t.id))("%s: todo texto continua legível (contraste AA)", (id) => {
    const c = cores[id];
    const cor = (n: string) => c[`cor-${n}`];
    const ruins: string[] = [];
    const conferir = (nome: string, texto: string, fundos: string[], minimo = 4.5) => {
      const pior = Math.min(...fundos.map((f) => contraste(texto, f)));
      if (pior < minimo) ruins.push(`${nome}: ${pior.toFixed(2)}`);
    };
    const pagina = [cor("superficie"), cor("superficie2"), cor("azul-claro"), ...degrade(c.tela)];
    for (const n of ["marinho", "azul", "suave", "tinta"]) conferir(n, cor(n), pagina);
    for (const n of ["neutro", "ok", "aviso", "erro"]) conferir(n, cor(n), [cor("superficie"), cor(`${n}-fundo`)]);
    conferir("tinta nos avisos", cor("tinta"), ["ok", "aviso", "erro"].map((n) => cor(`${n}-fundo`)));
    conferir("enviado à empresa", cor("suave"), [misturar(cor("linha"), cor("superficie"), 0.6)]);
    conferir("botão cheio", cor("sobre"), [...degrade(`${cor("principal")}, ${cor("principal2")}`), cor("principal-forte")]);
    conferir("botão de aceitar", cor("sobre-ok"), [cor("ok")]);
    conferir("faixa escura", "#ffffff", [cor("noite")]);
    for (const n of ["marinho", "suave"]) conferir(`${n} no alto da tela`, cor(n), degrade(c.banner));
    const menu = degrade(c["lat-fundo"]);
    const [r, g, b, a] = c["lat-passar"].match(/\d+/g)!.map(Number);
    const passar = "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("");
    conferir("menu", c["lat-texto"], [...menu, ...menu.map((x) => misturar(passar, x, a / 100))]);
    conferir("menu suave", c["lat-suave"], menu);
    conferir("menu ativo", c["lat-ativo-texto"], [c["lat-ativo"]]);
    conferir("contagem da Triagem", c["lat-selo-texto"], [c["lat-selo"]]);
    conferir("logo", cor("azul"), pagina, 3);
    conferir("borda dos campos", cor("linha-forte"), [cor("superficie")], 3);
    expect(ruins).toEqual([]);
  });

  it("a cor de cada situação não muda com o tema: aguardando nunca parece aceito, correção ou recusado", () => {
    const situacoes = ["neutro", "ok", "aviso", "erro"].flatMap((n) => [`cor-${n}`, `cor-${n}-fundo`]);
    const claros = TEMAS.filter((t) => t.id !== "neon"); // no escuro, os mesmos sentidos em tons claros
    for (const v of situacoes) expect(new Set(claros.map((t) => cores[t.id][v])).size, v).toBe(1);
    for (const t of TEMAS) expect(new Set(situacoes.map((v) => cores[t.id][v])).size, t.id).toBe(situacoes.length);
  });

  it("nenhuma tela usa cor fixa: só nomes de cor, para o tema valer em todo lugar", () => {
    // Cores que não mudam: o Google, o QR code e a barra do navegador; global-error não carrega o CSS
    const livres = ["global-error.tsx", "layout.tsx:themeColor", "divulgacao/page.tsx:QRCode", "equipe/entrar/page.tsx:<path"];
    const telas = (fs.readdirSync("src", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => path.join("src", f));
    const fixas = telas.flatMap((f) => fs.readFileSync(f, "utf8").split("\n").map((l, i) => [`${f}:${i + 1}`, f, l] as const))
      .filter(([, f, l]) => /#[0-9a-f]{6}\b|rgba?\(\d/i.test(l) && !livres.some((x) => { const [a, t] = x.split(":"); return f.endsWith(a) && (!t || l.includes(t)); }))
      .map(([onde]) => onde);
    // Sombra do item ativo do menu: preta em qualquer tema
    expect(fixas.filter((x) => !x.includes("MenuLateral.tsx"))).toEqual([]);
  });

  it("a cor padrão é o azul vivo da logo, também na barra do navegador e no aplicativo instalado", () => {
    expect(new Set(degrade(cores[TEMA_PADRAO]["lat-fundo"]))).toEqual(new Set(["#005993"]));
    expect(fs.readFileSync("src/app/layout.tsx", "utf8")).toContain('themeColor: "#005993"');
    expect(fs.readFileSync("src/app/manifest.ts", "utf8")).toContain('theme_color: "#005993"');
  });

  it("o script do <head> só aceita tema da lista", () => {
    const rodar = (guardado: string | null) => {
      const documento = { documentElement: { dataset: {} as Record<string, string> } };
      new Function("localStorage", "document", SCRIPT_DO_TEMA)({ getItem: () => guardado }, documento);
      return documento.documentElement.dataset.tema;
    };
    expect(rodar("rs")).toBe("rs");
    expect(rodar("nao-existe")).toBeUndefined();
    expect(rodar(null)).toBeUndefined();
  });
});
