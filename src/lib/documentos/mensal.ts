import "server-only";
import JSZip from "jszip";
import { montarNome } from "@/lib/nome-arquivo";
import { formatarData, hojeEmPortoAlegre, plural } from "@/lib/regras";
import { limitesDoMes, nomeDoMes, totais, type DocumentoDoMes, type EmpresaDoMes } from "@/lib/relatorio-mensal";
import { gerarSimples, type ArquivoGerado, type FormatoSimples } from "./pacote";
import { emitidoEm, fonteDoSistema, semTravessao, type Relatorio } from "./relatorio";

const COMO_CONTA = "Entram os documentos aceitos pela secretaria. São contados os dias corridos dentro do mês, e um dia com dois documentos conta uma vez só.";
/** Quem mandou muitos documentos continua na linha seguinte, para a linha caber na folha. */
const DOCS_POR_LINHA = 10;

const somaEmTexto = (t: { aprendizes: number; documentos: number; dias: number; foraDoPrazo: number }) =>
  `${plural(t.aprendizes, "aprendiz", "aprendizes")}, ${plural(t.documentos, "documento", "documentos")}, ${plural(t.dias, "dia", "dias")} de afastamento no mês e ${plural(t.foraDoPrazo, "envio", "envios")} fora do prazo de 48 horas`;

const referencia = (mes: string) =>
  `Mês de referência: ${nomeDoMes(mes)}${hojeEmPortoAlegre() <= limitesDoMes(mes).ate ? ", ainda em andamento: os totais podem mudar" : ""}.`;

const documentoEmTexto = (d: DocumentoDoMes) =>
  `${d.tipo}, ${d.data_inicio === d.data_fim ? formatarData(d.data_inicio) : `${formatarData(d.data_inicio)} a ${formatarData(d.data_fim)}`}, ${plural(d.dias, "dia", "dias")}${d.parcial ? " neste mês" : ""}${d.no_prazo ? "" : ", fora do prazo"} (${d.protocolo})`;

const base = (geradoPor: string) => ({ blocos: [], fonte: fonteDoSistema(), emitido: emitidoEm(geradoPor) });

/** Um relatório por empresa, para mandar ao RH dela: uma linha por aprendiz. */
export function relatorioDaEmpresa(empresa: EmpresaDoMes, mes: string, geradoPor: string): Relatorio {
  const { emitido, ...resto } = base(geradoPor);
  const linhas = empresa.aprendizes.flatMap((a, i) => {
    const partes = Array.from({ length: Math.ceil(a.documentos.length / DOCS_POR_LINHA) }, (_, k) => a.documentos.slice(k * DOCS_POR_LINHA, (k + 1) * DOCS_POR_LINHA));
    return partes.map((docs, k) => {
      const texto = docs.map((d) => semTravessao(documentoEmTexto(d))).join("\n");
      return k
        ? ["", `${semTravessao(a.nome)} (continuação)`, "", texto, "", ""]
        : [String(i + 1), semTravessao(a.nome), semTravessao(a.turma ?? "Sem turma"), texto, String(a.dias), String(a.foraDoPrazo)];
    });
  });
  const t = totais([empresa]);
  return {
    ...resto,
    titulo: "RELATÓRIO MENSAL DE AFASTAMENTOS",
    lista: `${empresa.nome}, ${nomeDoMes(mes)}`,
    detalhes: [`Empresa: ${empresa.nome}. ${referencia(mes)}`, `Total: ${somaEmTexto(t)}.`, COMO_CONTA, emitido].map(semTravessao),
    colunas: [
      { titulo: "Nº", peso: 4, direita: true },
      { titulo: "Aprendiz", peso: 20 },
      { titulo: "Turma", peso: 18 },
      { titulo: "Documentos do mês", peso: 46 },
      { titulo: "Dias no mês", peso: 7, direita: true },
      { titulo: "Fora do prazo", peso: 7, direita: true },
    ],
    linhas,
    total: ["", "Total", "", plural(t.documentos, "documento", "documentos"), String(t.dias), String(t.foraDoPrazo)],
    vazio: "Nenhum documento aceito neste mês.",
    nomeArquivo: montarNome(["Relatório mensal", empresa.nome], nomeDoMes(mes)),
    porMes: { meses: [], valores: linhas.map(() => []) },
  };
}

/** Uma linha por empresa, só com os totais (sem nomes de aprendizes), para uso interno da Fundação. */
export function resumoDoMes(empresas: EmpresaDoMes[], mes: string, geradoPor: string, pendentes: { triagem: number; correcao: number }): Relatorio {
  const { emitido, ...resto } = base(geradoPor);
  const t = totais(empresas);
  const faltam = pendentes.triagem + pendentes.correcao;
  const linhas = empresas.map((e, i) => [i + 1, semTravessao(e.nome), e.aprendizes.length, e.documentos, e.dias, e.foraDoPrazo].map(String));
  return {
    ...resto,
    titulo: "RESUMO MENSAL DE AFASTAMENTOS POR EMPRESA",
    lista: nomeDoMes(mes),
    detalhes: [
      referencia(mes),
      `Total: ${plural(empresas.filter((e) => e.chave !== "sem").length, "empresa", "empresas")}, ${somaEmTexto(t)}.`,
      COMO_CONTA,
      ...(faltam ? [`Fora desta conta: ${plural(faltam, "documento do mês que ainda não foi aceito", "documentos do mês que ainda não foram aceitos")}.`] : []),
      emitido,
    ].map(semTravessao),
    colunas: [
      { titulo: "Nº", peso: 5, direita: true },
      { titulo: "Empresa", peso: 40 },
      { titulo: "Aprendizes", peso: 13, direita: true },
      { titulo: "Documentos", peso: 13, direita: true },
      { titulo: "Dias no mês", peso: 13, direita: true },
      { titulo: "Fora do prazo", peso: 13, direita: true },
    ],
    linhas,
    total: ["", "Total", String(t.aprendizes), String(t.documentos), String(t.dias), String(t.foraDoPrazo)],
    vazio: "Nenhum documento aceito neste mês.",
    nomeArquivo: montarNome(["Relatório mensal", "Resumo por empresa"], nomeDoMes(mes)),
    porMes: { meses: [], valores: linhas.map(() => []) },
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
