import "server-only";
import JSZip from "jszip";
import { montarNome } from "@/lib/nome-arquivo";
import { hojeEmPortoAlegre, plural } from "@/lib/regras";
import { SEM_EMPRESA, limitesDoMes, mesAnterior, nomeDoMes, totais, type EmpresaDoMes } from "@/lib/relatorio-mensal";
import { gerarSimples, type ArquivoGerado, type FormatoSimples } from "./pacote";
import { COM_NOMES, SEM_NOMES, dataDoExcel, emitidoEm, fonteDoSistema, periodoEmTexto, prazoEmTexto, semTravessao, type Relatorio } from "./relatorio";

const COMO_CONTA = "Entram os documentos aceitos pela secretaria. São contados os dias corridos dentro do mês, e um dia com dois documentos conta uma vez só.";
const FORA_DO_PRAZO = "Fora do prazo: documento enviado depois de 48 horas da data dele.";

const numeros = (t: { aprendizes: number; documentos: number; dias: number; foraDoPrazo: number }) => [
  { rotulo: t.aprendizes === 1 ? "Aprendiz" : "Aprendizes", valor: t.aprendizes },
  { rotulo: t.documentos === 1 ? "Documento" : "Documentos", valor: t.documentos },
  { rotulo: "Dias de afastamento no mês", valor: t.dias },
  { rotulo: "Fora do prazo de 48 horas", valor: t.foraDoPrazo, alerta: true },
];

const andamento = (mes: string) => (hojeEmPortoAlegre() <= limitesDoMes(mes).ate ? ["O mês ainda está em andamento: os totais podem mudar."] : []);
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Um relatório por empresa, para mandar ao RH dela: uma linha por documento, juntas por aprendiz. */
export function relatorioDaEmpresa(empresa: EmpresaDoMes, mes: string, geradoPor: string): Relatorio {
  const t = totais([empresa]);
  const parcial = empresa.aprendizes.some((a) => a.documentos.some((d) => d.parcial));
  const linhas = empresa.aprendizes.flatMap((a, i) => a.documentos.map((d, k) => [
    ...(k ? ["", "", ""] : [String(i + 1), a.nome, a.turma ?? "Sem turma"]),
    d.tipo, `${periodoEmTexto(d.data_inicio, d.data_fim)}${d.parcial ? " *" : ""}`, String(d.dias), prazoEmTexto(d.no_prazo), d.protocolo, k ? "" : String(a.dias),
  ].map(semTravessao)));
  return {
    titulo: "Relatório mensal de afastamentos",
    lista: semTravessao(`${empresa.nome} · ${maiuscula(nomeDoMes(mes))}`),
    numeros: numeros(t),
    detalhes: [emitidoEm(geradoPor)],
    notas: [...andamento(mes), ...(parcial ? ["* O período passa do mês: aqui contam só os dias deste mês."] : []), COMO_CONTA, FORA_DO_PRAZO],
    colunas: [
      { titulo: "Nº", peso: 4, centro: true, fixa: true },
      { titulo: "Aprendiz", peso: 20 },
      { titulo: "Turma", peso: 20 },
      { titulo: "Documento", peso: 18 },
      { titulo: "Período", peso: 12, centro: true, fixa: true },
      { titulo: "Dias", peso: 5, centro: true, fixa: true },
      { titulo: "Prazo", peso: 8, centro: true, fixa: true, alerta: true },
      { titulo: "Protocolo", peso: 10, centro: true, fixa: true },
      { titulo: "Total no mês", peso: 7, centro: true },
    ],
    linhas,
    agrupado: true,
    total: ["", "Total", "", plural(t.documentos, "documento", "documentos"), "", "", t.foraDoPrazo ? `${t.foraDoPrazo} fora` : "", "", plural(t.dias, "dia", "dias")],
    vazio: "Nenhum documento aceito neste mês.",
    blocos: [],
    fonte: fonteDoSistema(),
    rodape: COM_NOMES,
    nomeArquivo: montarNome(["Relatório mensal", empresa.nome], nomeDoMes(mes)),
    // Na planilha o nome se repete em cada linha, para filtrar e ordenar; o total fica só na primeira, para a soma bater
    planilha: {
      colunas: [
        { titulo: "Nº", largura: 6, centro: true },
        { titulo: "Aprendiz", largura: 32 },
        { titulo: "Turma", largura: 34 },
        { titulo: "Documento", largura: 30 },
        { titulo: "Início", largura: 13, centro: true, tipo: "data" },
        { titulo: "Fim", largura: 13, centro: true, tipo: "data" },
        { titulo: "Dias no mês", largura: 10, centro: true },
        { titulo: "Prazo", largura: 15, centro: true, alerta: true },
        { titulo: "Protocolo", largura: 18, centro: true },
        { titulo: "Total do aprendiz no mês", largura: 15, centro: true },
      ],
      linhas: empresa.aprendizes.flatMap((a, i) => a.documentos.map((d, k) => [
        i + 1, semTravessao(a.nome), semTravessao(a.turma ?? "Sem turma"), semTravessao(d.tipo), dataDoExcel(d.data_inicio), dataDoExcel(d.data_fim), d.dias, prazoEmTexto(d.no_prazo), d.protocolo, k ? "" : a.dias,
      ])),
      total: ["", "Total", "", plural(t.documentos, "documento", "documentos"), "", "", "", t.foraDoPrazo ? `${t.foraDoPrazo} fora` : "", "", t.dias],
    },
    porMes: { meses: [], valores: linhas.map(() => []) },
  };
}

/** Uma linha por empresa, só com os totais (sem nomes de aprendizes), para uso interno da Fundação. */
export function resumoDoMes(empresas: EmpresaDoMes[], mes: string, geradoPor: string, pendentes: { triagem: number; correcao: number }, anteriores: EmpresaDoMes[] = []): Relatorio {
  const t = totais(empresas);
  const faltam = pendentes.triagem + pendentes.correcao;
  const mesPassado = nomeDoMes(mesAnterior(mes));
  const antes = new Map(anteriores.map((e) => [e.chave, e.dias]));
  // Quem teve afastamento só no mês anterior também aparece: a queda para zero é notícia
  const sumiram = anteriores.filter((e) => !empresas.some((x) => x.chave === e.chave)).map((e) => ({ ...e, aprendizes: [], documentos: 0, dias: 0, foraDoPrazo: 0 }));
  const lista = [...empresas, ...sumiram];
  const valores = lista.map((e, i) => [i + 1, semTravessao(e.nome), e.aprendizes.length, e.documentos, e.dias, antes.get(e.chave) ?? 0, e.foraDoPrazo]);
  const total = ["", "Total", t.aprendizes, t.documentos, t.dias, totais(anteriores).dias, t.foraDoPrazo];
  const colunas = [
    { titulo: "Nº", peso: 5, largura: 6, centro: true },
    { titulo: "Empresa", peso: 32, largura: 40 },
    { titulo: "Aprendizes", peso: 11, largura: 14, centro: true },
    { titulo: "Documentos", peso: 11, largura: 14, centro: true },
    { titulo: "Dias no mês", peso: 21, largura: 26, barra: true },
    { titulo: "Dias no mês anterior", peso: 11, largura: 16, centro: true },
    { titulo: "Fora do prazo", peso: 11, largura: 14, centro: true, alerta: true },
  ];
  return {
    titulo: "Resumo mensal de afastamentos por empresa",
    lista: maiuscula(nomeDoMes(mes)),
    numeros: [{ rotulo: "Empresas", valor: empresas.filter((e) => e.chave !== SEM_EMPRESA).length }, ...numeros(t)],
    detalhes: [emitidoEm(geradoPor)],
    notas: [
      ...andamento(mes),
      ...(faltam ? [`Fora desta conta: ${plural(faltam, "documento do mês que ainda não foi aceito", "documentos do mês que ainda não foram aceitos")}.`] : []),
      `Mês anterior: ${mesPassado}.`, COMO_CONTA, FORA_DO_PRAZO,
    ],
    colunas,
    linhas: valores.map((l) => l.map(String)),
    total: total.map(String),
    vazio: "Nenhum documento aceito neste mês.",
    blocos: [],
    fonte: fonteDoSistema(),
    rodape: SEM_NOMES,
    nomeArquivo: montarNome(["Relatório mensal", "Resumo por empresa"], nomeDoMes(mes)),
    planilha: { colunas, linhas: valores, total },
    porMes: { meses: [], valores: valores.map(() => []) },
  };
}

/** Um ZIP com um arquivo por empresa: cada empresa recebe só os aprendizes dela. */
export async function umArquivoPorEmpresa(empresas: EmpresaDoMes[], mes: string, geradoPor: string, formato: FormatoSimples): Promise<ArquivoGerado> {
  const zip = new JSZip();
  for (const e of empresas) {
    const a = await gerarSimples(relatorioDaEmpresa(e, mes, geradoPor), formato);
    // Duas empresas de nome longo e parecido podem ficar com o mesmo nome de arquivo
    let nome = a.nome;
    for (let n = 2; zip.file(nome); n++) nome = a.nome.replace(/(\.\w+)$/, ` (${n})$1`);
    zip.file(nome, a.bytes);
  }
  // Os três formatos já saem comprimidos
  const bytes = await zip.generateAsync({ type: "uint8array", compression: "STORE" });
  return { bytes, mime: "application/zip", nome: `${montarNome(["Relatório mensal", "Um arquivo por empresa"], nomeDoMes(mes))}.zip` };
}
