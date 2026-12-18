import { formatarData, somarDias } from "./regras";

/** Nomes dos arquivos baixados: dizem o que tem dentro sem precisar abrir. */

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const data = (iso: string) => formatarData(iso).replaceAll("/", "-");

/** Palavras que não fazem sentido no fim de um nome cortado ("Declaração de"). */
const SOLTAS = /(\s+(de|da|do|das|dos|e|em|a|o|para))+$/i;

/** Tira o que o Windows não aceita em nome de arquivo e corta textos longos, de preferência entre palavras. */
export function limparParte(texto: string, max = 40): string {
  const limpo = texto.replace(/[\\/:*?"<>|·\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim();
  const letras = [...limpo];
  let cortado = letras.slice(0, max).join("");
  if (letras.length > max && letras[max] !== " ") {
    const espaco = cortado.lastIndexOf(" ");
    if (espaco >= max / 3) cortado = cortado.slice(0, espaco); // palavra única muito longa: corta no limite mesmo
  }
  if (letras.length > max) cortado = cortado.trimEnd().replace(SOLTAS, "");
  return cortado.replace(/[. ]+$/, "").replace(/^[. ]+/, "");
}

/** Mês inteiro vira "novembro de 2026"; o resto, "03-11-2026 a 15-11-2026". Sem datas válidas, null. */
export function periodoNoNome(de?: string, ate?: string): string | null {
  const a = de && DATA.test(de) ? de : undefined;
  const b = ate && DATA.test(ate) ? ate : undefined;
  if (a && b) {
    if (a === b) return data(a);
    const mesInteiro = a.endsWith("-01") && a.slice(0, 7) === b.slice(0, 7) && somarDias(b, 1).endsWith("-01");
    return mesInteiro ? `${MESES[Number(a.slice(5, 7)) - 1]} de ${a.slice(0, 4)}` : `${data(a)} a ${data(b)}`;
  }
  if (a) return `a partir de ${data(a)}`;
  if (b) return `até ${data(b)}`;
  return null;
}

/** Junta as partes com " - ". O final (período) nunca é cortado, mesmo com muitos filtros. */
export function montarNome(partes: (string | null | undefined | false)[], final: string, max = 120): string {
  let nome = "Atestados";
  for (const p of partes) {
    const limpa = p ? limparParte(p) : "";
    if (limpa && nome.length + limpa.length + 3 <= max) nome += ` - ${limpa}`;
  }
  return `${nome} - ${final}`;
}

type Documento = { nome: string; empresa: string | null; turma: string | null; curso: string | null; data_inicio: string; data_fim: string };

/** Nome do ZIP ou PDF com documentos marcados: usa o que todos eles têm em comum. */
export function nomeDaSelecao(docs: Documento[], de?: string, ate?: string): string {
  const comum = (campo: "nome" | "empresa" | "turma" | "curso") => (docs.every((d) => d[campo] === docs[0][campo]) ? docs[0][campo] : null);
  const inicio = docs.map((d) => d.data_inicio).sort()[0];
  const fim = docs.map((d) => d.data_fim).sort().at(-1);
  return montarNome(
    [comum("nome"), comum("empresa"), comum("turma") ?? comum("curso"), `${docs.length} ${docs.length === 1 ? "documento" : "documentos"}`],
    periodoNoNome(de, ate) ?? periodoNoNome(inicio, fim) ?? "",
    80, // curto: ao extrair, o Windows cria uma pasta com este nome e o caminho todo tem limite de 260
  );
}

/** Cabeçalho de download com acentos (filename*) e uma versão sem acentos para programas antigos. */
export function anexo(nome: string): string {
  const simples = nome.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^ -~]|["\\]/g, "_");
  const completo = encodeURIComponent(nome).replace(/['()*!]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${simples}"; filename*=UTF-8''${completo}`;
}
