import "server-only";
import type { LinhaEnvio } from "@/lib/consultas";
import { ENVIADO_A_EMPRESA, STATUS, TURNOS, diasEntre, diasPorMes, formatarData, plural } from "@/lib/regras";

/**
 * O mesmo relatório sai em Excel, Word e PDF. Formatação ABNT (NBR 14724):
 * A4, margens de 3 cm (superior e esquerda) e 2 cm (inferior e direita), Times New Roman,
 * tabela com a fonte citada embaixo, páginas numeradas no canto superior direito.
 * Paisagem, porque a tabela tem muitas colunas.
 */
export type Coluna = {
  titulo: string;
  peso: number;
  /** Colunas curtas (número, datas, prazo) ficam no centro. */
  centro?: boolean;
  /** Nunca quebra no meio: a coluna fica do tamanho do maior texto. */
  fixa?: boolean;
  /** Destaca o que pede atenção: "Fora do prazo" ou um número maior que zero. */
  alerta?: boolean;
  /** Desenha uma barra proporcional ao lado do número (PDF e Excel). */
  barra?: boolean;
};

/** Na planilha os números e as datas vão como valores, para ordenar, filtrar e somar. */
export type ColunaPlanilha = Pick<Coluna, "titulo" | "centro" | "alerta" | "barra"> & { largura: number; tipo?: "data" | "datahora" };
export type Celula = string | number;
export type Planilha = { colunas: ColunaPlanilha[]; linhas: Celula[][]; total?: Celula[] };

export type Relatorio = {
  titulo: string;
  /** Do que é o relatório, embaixo do título: a lista, a empresa, o mês. */
  lista: string;
  /** Os totais, em destaque no alto. */
  numeros: { rotulo: string; valor: number; alerta?: boolean }[];
  detalhes: { rotulo: string; texto: string }[];
  /** Explicações, depois da tabela. */
  notas: string[];
  colunas: Coluna[];
  linhas: string[][];
  /** Várias linhas da mesma pessoa: as linhas com a primeira célula vazia continuam a de cima. */
  agrupado?: boolean;
  /** Última linha, em destaque, com as somas. */
  total?: string[];
  /** O que escrever quando não há nenhuma linha. */
  vazio?: string;
  /** Blocos por empresa: cada um começa na linha `inicio`. Vazio quando a lista não é separada. */
  blocos: { titulo: string; inicio: number }[];
  fonte: string;
  /** Aviso no rodapé de cada página: os relatórios com nomes têm dados de saúde. */
  rodape: string;
  nomeArquivo: string;
  planilha: Planilha;
  /** Só no Excel: dias de cada documento divididos por mês, para o fechamento mensal. */
  porMes: { meses: string[]; valores: number[][] };
};

export const INSTITUICAO = "FUNDAÇÃO PÃO DOS POBRES";
export const SETOR = "Programa Jovem Aprendiz · Secretaria";
export const COM_NOMES = "Contém dados pessoais de saúde. Compartilhe só com quem precisa.";
export const SEM_NOMES = "Totais por empresa, sem nomes de aprendizes.";

const COLUNAS: Coluna[] = [
  { titulo: "Nº", peso: 3, centro: true, fixa: true },
  { titulo: "Aprendiz", peso: 17 },
  { titulo: "Turma", peso: 15 },
  { titulo: "Empresa", peso: 11 },
  { titulo: "Documento", peso: 13 },
  { titulo: "Período", peso: 9, centro: true, fixa: true },
  { titulo: "Dias", peso: 4, centro: true, fixa: true },
  { titulo: "Recebido em", peso: 9, centro: true, fixa: true },
  { titulo: "Prazo", peso: 6, centro: true, fixa: true, alerta: true },
  { titulo: "Situação", peso: 9, centro: true },
  { titulo: "Protocolo", peso: 9, centro: true, fixa: true },
];

const COLUNAS_PLANILHA: ColunaPlanilha[] = [
  { titulo: "Nº", largura: 6, centro: true },
  { titulo: "Protocolo", largura: 17, centro: true },
  { titulo: "Aprendiz", largura: 28 },
  { titulo: "Turma", largura: 28 },
  { titulo: "Empresa", largura: 22 },
  { titulo: "Documento", largura: 27 },
  { titulo: "Início", largura: 12, centro: true, tipo: "data" },
  { titulo: "Fim", largura: 12, centro: true, tipo: "data" },
  { titulo: "Dias", largura: 8, centro: true },
  { titulo: "Recebido em", largura: 18, centro: true, tipo: "datahora" },
  { titulo: "Prazo", largura: 15, centro: true, alerta: true },
  { titulo: "Situação", largura: 20, centro: true },
];

const quando = (d: Date) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })
    .format(d).replace(",", " às");

const DIA_MS = 86_400_000;
const ZERO_DO_EXCEL = Date.UTC(1899, 11, 30);
/** Data do Excel: dias desde 30/12/1899. */
export const dataDoExcel = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - ZERO_DO_EXCEL) / DIA_MS;
const dataHoraDoExcel = (d: Date) => {
  const local = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(d); // 2026-11-01 07:20:00
  return (Date.parse(`${local.replace(" ", "T")}Z`) - ZERO_DO_EXCEL) / DIA_MS;
};

export const SEM_LINHAS = "Nenhum documento com esses filtros.";
export const emitidoEm = (geradoPor: string, agora = new Date()) => ({ rotulo: "Emitido em", texto: semTravessao(`${quando(agora)} por ${geradoPor}`) });
export const fonteDoSistema = (agora = new Date()) => `Fonte: Sistema de Atestados da Fundação Pão dos Pobres, ${agora.getFullYear()}.`;

/** Tira travessões e traços usados como pontuação: os documentos não usam nenhum. */
export const semTravessao = (t: string) => t.replace(/\s*[—–]\s*/g, ", ").replace(/\s+-\s+/g, ", ");

/** 24/11/2026, ou 24/11 a 26/11/2026; o ano só se repete quando muda. */
export function periodoEmTexto(inicio: string, fim: string) {
  if (inicio === fim) return formatarData(inicio);
  const de = formatarData(inicio);
  return `${inicio.slice(0, 4) === fim.slice(0, 4) ? de.slice(0, 5) : de} a ${formatarData(fim)}`;
}

export const prazoEmTexto = (noPrazo: boolean) => (noPrazo ? "No prazo" : "Fora do prazo");
const situacao = (l: LinhaEnvio) => (l.retirado_em ? ENVIADO_A_EMPRESA : STATUS[l.status]?.rotulo ?? l.status);
const documento = (l: LinhaEnvio) => (l.descricao_outros ? `Outros: ${l.descricao_outros}` : l.tipo);
const turmaDe = (l: LinhaEnvio) =>
  l.turma ? `${l.turma}${l.turno && !l.turma.toLowerCase().includes(TURNOS[l.turno]?.toLowerCase() ?? "?") ? ` (${TURNOS[l.turno]})` : ""}` : "Sem turma";

function linhaDoRelatorio(l: LinhaEnvio, i: number): string[] {
  return [
    String(i + 1), l.nome, turmaDe(l), l.empresa ?? "Sem empresa", documento(l), periodoEmTexto(l.data_inicio, l.data_fim),
    String(diasEntre(l.data_inicio, l.data_fim)), quando(l.criado_em), prazoEmTexto(l.no_prazo), situacao(l), l.protocolo,
  ].map(semTravessao);
}

const linhaDaPlanilha = (l: LinhaEnvio, i: number): Celula[] => [
  i + 1, l.protocolo, semTravessao(l.nome), semTravessao(turmaDe(l)), semTravessao(l.empresa ?? "Sem empresa"), semTravessao(documento(l)),
  dataDoExcel(l.data_inicio), dataDoExcel(l.data_fim), diasEntre(l.data_inicio, l.data_fim), dataHoraDoExcel(l.criado_em), prazoEmTexto(l.no_prazo), situacao(l),
];

export function montarRelatorio(opcoes: {
  lista: string;
  linhas: LinhaEnvio[];
  filtros: string[];
  ordem: string;
  geradoPor: string;
  nomeArquivo: string;
  /** Separa a tabela em blocos, um por empresa (a lista já deve vir ordenada por empresa). */
  porEmpresa?: boolean;
  notas?: string[];
}): Relatorio {
  const { linhas } = opcoes;
  const agora = new Date();
  const completas = linhas.map(linhaDoRelatorio);
  const unico = (titulo: string) => {
    const k = COLUNAS.findIndex((c) => c.titulo === titulo);
    return completas.length > 1 && completas.every((l) => l[k] === completas[0][k]) ? completas[0][k] : null;
  };
  // O que é igual em todas as linhas sai da tabela e vai para o alto; a empresa, também quando é o título do bloco
  const empresaUnica = unico("Empresa"), situacaoUnica = unico("Situação");
  const fora = new Set([...(opcoes.porEmpresa || empresaUnica ? ["Empresa"] : []), ...(situacaoUnica ? ["Situação"] : [])]);
  const ficam = COLUNAS.map((c, k) => [c, k] as const).filter(([c]) => !fora.has(c.titulo));
  const empresas = new Set(linhas.map((l) => l.empresa ?? "Sem empresa")).size;

  return {
    titulo: "Relação de atestados e documentos",
    lista: semTravessao(opcoes.lista),
    numeros: [
      { rotulo: linhas.length === 1 ? "Documento" : "Documentos", valor: linhas.length },
      { rotulo: "Dias de afastamento", valor: linhas.reduce((s, l) => s + diasEntre(l.data_inicio, l.data_fim), 0) },
      ...(empresas > 1 ? [{ rotulo: "Empresas", valor: empresas }] : []),
      { rotulo: "Fora do prazo de 48 horas", valor: linhas.filter((l) => !l.no_prazo).length, alerta: true },
    ],
    detalhes: [
      ...(empresaUnica ? [{ rotulo: "Empresa", texto: empresaUnica }] : []),
      ...(situacaoUnica && situacaoUnica !== opcoes.lista && !opcoes.lista.startsWith(situacaoUnica) ? [{ rotulo: "Situação de todos", texto: situacaoUnica }] : []),
      { rotulo: "Filtros", texto: semTravessao(opcoes.filtros.join("; ")) || "nenhum, a lista inteira" },
      { rotulo: "Ordem", texto: semTravessao(opcoes.ordem) },
      emitidoEm(opcoes.geradoPor, agora),
    ],
    notas: (opcoes.notas ?? []).map(semTravessao),
    // Com todas as colunas falta espaço: a data e a hora de recebimento ficam uma embaixo da outra
    colunas: ficam.map(([c]) => (c.titulo === "Recebido em" && !fora.size ? { ...c, fixa: false } : c)),
    linhas: completas.map((l) => ficam.map(([, k]) => l[k])),
    blocos: opcoes.porEmpresa ? blocosPorEmpresa(linhas) : [],
    fonte: fonteDoSistema(agora),
    rodape: COM_NOMES,
    nomeArquivo: opcoes.nomeArquivo,
    planilha: { colunas: COLUNAS_PLANILHA, linhas: linhas.map(linhaDaPlanilha) },
    porMes: (() => {
      const pm = linhas.map((l) => diasPorMes(l.data_inicio, l.data_fim));
      const meses = [...new Set(pm.flatMap((m) => Object.keys(m)))].sort();
      // Com um mês só, a coluna repetiria a de dias
      if (meses.length < 2) return { meses: [], valores: linhas.map(() => []) };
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
    blocos.push({ titulo: semTravessao(`${empresa} · ${plural(doBloco.length, "documento", "documentos")}, ${plural(dias, "dia", "dias")}`), inicio: i });
  });
  return blocos;
}

/** Os dados de um envio em pares rótulo e valor, para a ficha que vai antes da folha do documento. */
export function fichaDoEnvio(l: LinhaEnvio, i: number): [string, string][] {
  const valores = linhaDoRelatorio(l, i);
  return COLUNAS.map((c, k) => [c.titulo, valores[k]] as [string, string]).filter(([t]) => t !== "Nº");
}

/** Título de cada documento anexado: número, nome, tipo e período. */
export const tituloDoAnexo = (l: LinhaEnvio, i: number) => semTravessao(`${i + 1}. ${l.nome}, ${documento(l)}, ${periodoEmTexto(l.data_inicio, l.data_fim)}`);

/** Vale a pena destacar? "Fora do prazo", ou um número maior que zero. */
export const pedeAtencao = (v: Celula) => /^(Fora do prazo|[1-9]\d*)$/.test(String(v));
