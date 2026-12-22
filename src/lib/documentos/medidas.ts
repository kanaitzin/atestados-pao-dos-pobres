import "server-only";
import { PDFDocument, StandardFonts, type PDFFont } from "pdf-lib";
import { semTravessao, type Relatorio } from "./relatorio";

/** Tamanho do texto das tabelas (a ABNT pede menor que 12 e igual em toda a tabela). */
export const TAM_TABELA = 9;
export type Fontes = { normal: PDFFont; negrito: PDFFont };

/** As fontes padrão do PDF usam WinAnsi: troca o que não existe nela, para nunca quebrar a geração. */
export const winAnsi = (t: string) =>
  semTravessao(t).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");

/** A Times do PDF tem as medidas da Times New Roman: serve para medir texto do Word e do Excel também. */
export async function fontesDeMedida(): Promise<Fontes> {
  const doc = await PDFDocument.create();
  return { normal: await doc.embedFont(StandardFonts.TimesRoman), negrito: await doc.embedFont(StandardFonts.TimesRomanBold) };
}

/** Quebra o texto em linhas que cabem na largura (em pontos). */
export function quebrar(texto: string, fonte: PDFFont, tamanho: number, largura: number): string[] {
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

/**
 * Largura de cada coluna, igual no PDF e no Word: protocolo, datas e prazo ficam do tamanho do texto,
 * para não quebrar no meio; o resto da folha é dividido pelo peso, sem cortar nenhuma palavra.
 */
export function largurasDaTabela(r: Relatorio, f: Fontes, largura: number, folga: number): number[] {
  const medir = (t: string, fonte: PDFFont) => fonte.widthOfTextAtSize(winAnsi(t), TAM_TABELA);
  const maior = (i: number, inteiro: boolean) => {
    const partes = (t: string) => (inteiro ? [t] : t.split(" "));
    return Math.max(
      ...partes(r.colunas[i].titulo).map((t) => medir(t, f.negrito)),
      ...partes(r.total?.[i] ?? "").map((t) => medir(t, f.negrito)),
      // "Fora do prazo" sai em negrito
      ...r.linhas.flatMap((l) => partes(l[i])).map((t) => medir(t, r.colunas[i].alerta ? f.negrito : f.normal)),
    ) + folga;
  };
  const minimos = r.colunas.map((c, i) => maior(i, !!c.fixa));
  const larguras: (number | null)[] = r.colunas.map((c, i) => (c.fixa ? minimos[i] : null));
  for (;;) {
    const sobra = largura - larguras.reduce<number>((s, l) => s + (l ?? 0), 0);
    const soltas = larguras.flatMap((l, i) => (l === null ? [i] : []));
    const pesos = soltas.reduce((s, i) => s + r.colunas[i].peso, 0);
    const apertada = soltas.find((i) => (sobra * r.colunas[i].peso) / pesos < minimos[i]);
    if (apertada !== undefined && soltas.length > 1) { larguras[apertada] = minimos[apertada]; continue; }
    for (const i of soltas) larguras[i] = Math.max(20, (sobra * r.colunas[i].peso) / pesos);
    break;
  }
  // Uma palavra enorme (nome sem espaços) não pode empurrar a tabela para fora da folha
  const soma = (larguras as number[]).reduce((s, l) => s + l, 0);
  return (larguras as number[]).map((l) => (l * largura) / soma);
}

/** Em que grupo cada linha está: linhas da mesma pessoa ficam com o mesmo fundo. */
export function grupos(linhas: (string | number)[][]) {
  let g = -1, antes: string | number | undefined;
  return linhas.map(([primeira]) => {
    if (primeira !== "" && primeira !== antes) { g += 1; antes = primeira; }
    return g;
  });
}
