import "server-only";
import type { LinhaEnvio } from "@/lib/consultas";
import { ENVIADO_A_EMPRESA, STATUS, TURNOS, diasEntre, diasPorMes, formatarData } from "@/lib/regras";

/**
 * O mesmo relatório sai em Excel, Word e PDF. Formatação ABNT (NBR 14724):
 * A4, margens de 3 cm (superior e esquerda) e 2 cm (inferior e direita), Times New Roman 12,
 * entrelinha 1,5, tabela em fonte 10 com a fonte citada embaixo, páginas numeradas no canto superior direito.
 * Paisagem, porque a tabela tem muitas colunas.
 */
export type Coluna = { titulo: string; peso: number; direita?: boolean };

export type Relatorio = {
  titulo: string;
  lista: string;
  detalhes: string[];
  colunas: Coluna[];
  linhas: string[][];
  /** Última linha, em destaque, com as somas. */
  total?: string[];
  /** O que escrever quando não há nenhuma linha. */
  vazio?: string;
  /** Blocos por empresa: cada um começa na linha `inicio`. Vazio quando a lista não é separada. */
  blocos: { titulo: string; inicio: number }[];
  fonte: string;
  nomeArquivo: string;
  /** Só no Excel: dias de cada documento divididos por mês, para o fechamento mensal. */
  porMes: { meses: string[]; valores: number[][] };
};

export const INSTITUICAO = "FUNDAÇÃO PÃO DOS POBRES";
export const SETOR = "Programa Jovem Aprendiz · Secretaria";

const COLUNAS: Coluna[] = [
  { titulo: "Nº", peso: 3, direita: true },
  { titulo: "Protocolo", peso: 10 },
  { titulo: "Aprendiz", peso: 17 },
  { titulo: "Turma", peso: 14 },
  { titulo: "Empresa", peso: 11 },
  { titulo: "Documento", peso: 11 },
  { titulo: "Período", peso: 11 },
  { titulo: "Dias", peso: 4, direita: true },
  { titulo: "Recebido em", peso: 9 },
  { titulo: "Prazo", peso: 6 },
  { titulo: "Situação", peso: 8 },
];

const quando = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })
    .format(d).replace(",", " às");

export const SEM_LINHAS = "Nenhum documento com esses filtros.";
export const emitidoEm = (geradoPor: string, agora = new Date()) => `Emitido em ${quando(agora)} por ${geradoPor}.`;
export const fonteDoSistema = (agora = new Date()) => `Fonte: Sistema de Atestados da Fundação Pão dos Pobres, ${agora.getFullYear()}.`;

/** Tira travessões e traços usados como pontuação: os documentos não usam nenhum. */
export const semTravessao = (t: string) => t.replace(/\s*[—–]\s*/g, ", ").replace(/\s+-\s+/g, ", ");

export function linhaDoRelatorio(l: LinhaEnvio, i: number): string[] {
  const periodo = l.data_inicio === l.data_fim ? formatarData(l.data_inicio) : `${formatarData(l.data_inicio)} a ${formatarData(l.data_fim)}`;
  const turma = l.turma ? `${l.turma}${l.turno && !l.turma.toLowerCase().includes(TURNOS[l.turno]?.toLowerCase() ?? "?") ? ` (${TURNOS[l.turno]})` : ""}` : "Sem turma";
  return [
    String(i + 1),
    l.protocolo,
    l.nome,
    turma,
    l.empresa ?? "Sem empresa",
    l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo,
    periodo,
    String(diasEntre(l.data_inicio, l.data_fim)),
    quando(l.criado_em),
    l.no_prazo ? "No prazo" : "Fora do prazo",
    l.retirado_em ? ENVIADO_A_EMPRESA : STATUS[l.status]?.rotulo ?? l.status,
  ].map(semTravessao);
}

export function montarRelatorio(opcoes: {
  lista: string;
  linhas: LinhaEnvio[];
  filtros: string[];
  ordem: string;
  geradoPor: string;
  nomeArquivo: string;
  /** Separa a tabela em blocos, um por empresa (a lista já deve vir ordenada por empresa). */
  porEmpresa?: boolean;
}): Relatorio {
  const agora = new Date();
  const total = opcoes.linhas.length;
  const dias = opcoes.linhas.reduce((s, l) => s + diasEntre(l.data_inicio, l.data_fim), 0);
  return {
    titulo: "RELAÇÃO DE ATESTADOS E DOCUMENTOS",
    lista: opcoes.lista,
    detalhes: [
      `Lista: ${opcoes.lista}. Total: ${total} ${total === 1 ? "documento" : "documentos"}, somando ${dias} ${dias === 1 ? "dia" : "dias"} de afastamento.`,
      opcoes.filtros.length ? `Filtros aplicados: ${opcoes.filtros.join("; ")}.` : "Sem filtros: todos os documentos da lista.",
      `Organizado em ${opcoes.ordem}.`,
      emitidoEm(opcoes.geradoPor, agora),
    ].map(semTravessao),
    colunas: COLUNAS,
    linhas: opcoes.linhas.map(linhaDoRelatorio),
    blocos: opcoes.porEmpresa ? blocosPorEmpresa(opcoes.linhas) : [],
    fonte: fonteDoSistema(agora),
    nomeArquivo: opcoes.nomeArquivo,
    porMes: (() => {
      const pm = opcoes.linhas.map((l) => diasPorMes(l.data_inicio, l.data_fim));
      const meses = [...new Set(pm.flatMap((m) => Object.keys(m)))].sort();
      return { meses, valores: pm.map((m) => meses.map((mes) => m[mes] ?? 0)) };
    })(),
  };
}

function blocosPorEmpresa(linhas: LinhaEnvio[]) {
  const blocos: { titulo: string; inicio: number }[] = [];
  linhas.forEach((l, i) => {
    const empresa = l.empresa ?? "Sem empresa";
    if (i && (linhas[i - 1].empresa ?? "Sem empresa") === empresa) return;
    let fim = i;
    while (fim < linhas.length && (linhas[fim].empresa ?? "Sem empresa") === empresa) fim++;
    const doBloco = linhas.slice(i, fim);
    const dias = doBloco.reduce((s, x) => s + diasEntre(x.data_inicio, x.data_fim), 0);
    blocos.push({ titulo: semTravessao(`Empresa: ${empresa}. ${doBloco.length} ${doBloco.length === 1 ? "documento" : "documentos"}, ${dias} ${dias === 1 ? "dia" : "dias"}.`), inicio: i });
  });
  return blocos;
}

/** Os dados de um envio em pares rótulo e valor, para a ficha que vai antes da folha do documento. */
export function fichaDoEnvio(l: LinhaEnvio, i: number): [string, string][] {
  const valores = linhaDoRelatorio(l, i);
  return COLUNAS.map((c, k) => [c.titulo, valores[k]] as [string, string]).filter(([t]) => t !== "Nº");
}

/** Título de cada documento anexado: número, nome, tipo e período. */
export function tituloDoAnexo(l: LinhaEnvio, i: number) {
  const periodo = l.data_inicio === l.data_fim ? formatarData(l.data_inicio) : `${formatarData(l.data_inicio)} a ${formatarData(l.data_fim)}`;
  return semTravessao(`${i + 1}. ${l.nome}, ${l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo}, ${periodo}`);
}
